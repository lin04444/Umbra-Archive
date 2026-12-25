/** RFC 4180 reader and writer, enough for spreadsheets. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]];
  let cell = "", quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { rows.at(-1)!.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      rows.at(-1)!.push(cell); cell = ""; rows.push([]);
    } else cell += c;
  }
  if (quoted) throw new Error("a quoted cell is never closed");
  rows.at(-1)!.push(cell);
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!head) throw new Error("the file is empty");
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}
export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  // A leading = + - @ would run as a formula in a spreadsheet.
  const q = (v: unknown) => { let s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); if (/^[=+\-@\t]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => q(r[c])).join(","))].join("\r\n");
}

/** One row per record; `record` is entity, name, state, fact or link. Rows of one entity share its id. */
export function csvToDataset(text: string) {
  const entities = new Map<string, Record<string, unknown> & { names: unknown[]; states: Record<string, unknown[]>; facts: unknown[]; links: unknown[] }>();
  const rows = parseCsv(text);
  const n = (v: string) => (v ? Number(v) : undefined), s = (v: string) => v || undefined;
  for (const r of rows.filter((r) => r.record === "entity"))
    entities.set(r.entity, { id: r.entity, kind: r.key, ch: n(r.chapter), basis: r.basis, src: r.source, loc: s(r.locator), names: [{ name: r.value, type: "primary" }], states: {}, facts: [], links: [] });
  for (const [i, r] of rows.entries()) {
    if (r.record === "entity") continue;
    const e = entities.get(r.entity);
    if (!e) throw new Error(`row ${i + 2} refers to "${r.entity}", which has no entity row`);
    const prov = { ch: n(r.chapter), basis: s(r.basis), src: s(r.source), loc: s(r.locator) }, until = n(r.until);
    if (r.record === "name") e.names.push({ name: r.value, type: r.key || "alias", ...prov });
    else if (r.record === "state") (e.states[r.key] ??= []).push({ v: r.value, until, ...prov });
    else if (r.record === "fact") e.facts.push({ s: r.key, b: r.value, until, ...prov });
    else if (r.record === "link") e.links.push({ type: r.key, to: r.value, until, ...prov });
    else throw new Error(`row ${i + 2} has the unknown record type "${r.record}"`);
  }
  return { version: `csv-${new Date().toISOString().slice(0, 10)}`, entities: [...entities.values()] };
}
