import type { EntityInput } from "./format";

/**
 * Hand-written entries. One record per line:
 *   @ kind id chapter "First name" [page="Wiki title"] [featured]
 *   ~ type chapter Name                       another name (alias, true_name, title, primary)
 *   = key chapter[-until] Value               attribute; replaces the generated values of that key
 *   > type target chapter[-until] [note]      relationship
 *   section chapter[-until] [Title |] text    original prose
 *   * lane start end order certainty Label    timeline placement
 *   % map x y layer precision                 map placement
 *   - key                                     drops the generated values of a key ("links" drops links, "names" drops names)
 * A "?" after a chapter marks a conservative threshold (end of the volume) instead of a cited one.
 */
export interface Lore extends Omit<EntityInput, "states" | "facts" | "links" | "names"> {
  names: EntityInput["names"]; states: EntityInput["states"]; facts: EntityInput["facts"]; links: EntityInput["links"];
  page?: string; drop: Set<string>; file: string;
}
const span = (s: string) => {
  const m = /^(\d+)(?:-(\d+))?(\?)?$/.exec(s);
  if (!m) throw new Error(`"${s}" is not a chapter`);
  return { ch: Number(m[1]), ...(m[2] ? { until: Number(m[2]) } : {}), ...(m[3] ? { basis: "arc_end" as const } : {}) };
};
const cite = (ch: number, basis?: string) => (basis === "arc_end" ? {} : { loc: `Chapter ${ch}` });

export function parseLore(text: string, file: string): Lore[] {
  const out: Lore[] = []; let e: Lore | undefined;
  text.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("//")) return;
    const fail = (m: string): never => { throw new Error(`${file}:${i + 1}: ${m}\n  ${line}`); };
    try {
      if (line.startsWith("@ ")) {
        const m = /^@ (\w+) ([a-z0-9-]+) (\d+\??) "([^"]+)"(?: page="([^"]+)")?( featured)?$/.exec(line) ?? fail("bad header");
        const { ch, basis } = span(m[3]);
        e = { kind: m[1] as Lore["kind"], id: m[2], ch, basis: basis ?? "cited", src: "umbra", loc: `Chapter ${ch}`, names: [{ name: m[4], type: "primary" }], states: {}, facts: [], links: [], drop: new Set(), file, ...(m[5] ? { page: m[5] } : {}), ...(m[6] ? { featured: true } : {}) };
        out.push(e); return;
      }
      if (!e) return fail("no entry yet");
      const [head, a = "", b = "", ...rest] = line.split(" "), tail = [b, ...rest].join(" ").trim();
      if (head === "~") { const s = span(b); e.names.push({ type: a as "alias", name: rest.join(" "), ...s, ...cite(s.ch, s.basis) }); }
      else if (head === "=") { const s = span(b); (e.states[a] ??= []).push({ v: rest.join(" "), ...s, ...cite(s.ch, s.basis) }); }
      else if (head === ">") { const s = span(rest[0] ?? ""), note = rest.slice(1).join(" "); e.links.push({ type: a, to: b, ...s, ...cite(s.ch, s.basis), ...(note ? { note } : {}) }); }
      else if (head === "*") { e.event = { lane: a as "story", start: Number(b) || undefined, end: Number(rest[0]) || undefined, order: Number(rest[1]), certainty: rest[2] as "certain", ...(rest[3] ? { label: rest.slice(3).join(" ") } : {}) }; }
      else if (head === "%") e.map = { map: a as "dream-realm", x: Number(b), y: Number(rest[0]), layer: rest[1] as "region", precision: rest[2] as "schematic" };
      else if (head === "-") e.drop.add(a);
      else { const s = span(a), cut = tail.indexOf(" | "); e.facts.push({ s: head, b: cut > 0 ? tail.slice(cut + 3) : tail, ...(cut > 0 ? { t: tail.slice(0, cut) } : {}), ...s, ...cite(s.ch, s.basis) }); }
    } catch (x) { if (String(x).includes(file)) throw x; fail(String((x as Error).message)); }
  });
  return out;
}
