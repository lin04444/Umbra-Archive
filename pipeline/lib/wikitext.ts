/** Extracts cited facts from wikitext. Prose is never copied: only names, values, links and chapter numbers leave this file. */
export interface Value { v: string; ch: number | null; link: string | null; notes: string[]; dead: boolean; struck: boolean }
export interface Box { type: string; fields: Record<string, string> }

/** Every {{template}} with balanced braces. */
export function templates(text: string): { name: string; body: string; start: number; end: number }[] {
  const out: { name: string; body: string; start: number; end: number }[] = [], stack: number[] = [];
  for (let i = 0; i < text.length - 1; i++) {
    if (text[i] === "{" && text[i + 1] === "{") { stack.push(i); i++; }
    else if (text[i] === "}" && text[i + 1] === "}" && stack.length) {
      const s = stack.pop()!, body = text.slice(s + 2, i);
      out.push({ name: body.split(/[|\n]/, 1)[0].trim(), body, start: s, end: i + 2 }); i++;
    }
  }
  return out.sort((a, b) => a.start - b.start);
}
/** Splits on | outside of links and nested templates. */
export function params(body: string): Record<string, string> {
  const parts: string[] = []; let depth = 0, cur = "";
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === "{{" || two === "[[") { depth++; cur += two; i++; } else if (two === "}}" || two === "]]") { depth--; cur += two; i++; }
    else if (body[i] === "|" && depth === 0) { parts.push(cur); cur = ""; } else cur += body[i];
  }
  parts.push(cur);
  const out: Record<string, string> = {}; let n = 0;
  for (const p of parts.slice(1)) { const m = /^\s*([\w &'-]+?)\s*=([\s\S]*)$/.exec(p); if (m) out[m[1].toLowerCase()] = m[2].trim(); else out[String(++n)] = p.trim(); }
  return out;
}
export const infoboxes = (text: string): Box[] => templates(text).filter((t) => /infobox/i.test(t.name) && !/^#/.test(t.name)).map((t) => ({ type: t.name.replace(/_/g, " "), fields: params(t.body) }));

/** Named references anywhere on the page, so <ref name="x" /> can be resolved. */
export function references(text: string) {
  const named = new Map<string, string>();
  for (const m of text.matchAll(/<ref\s+name\s*=\s*"?([^">/]+?)"?\s*>([\s\S]*?)<\/ref>/gi)) if (!named.has(m[1])) named.set(m[1], m[2]);
  return named;
}
export const chapterOf = (s: string) => { const l = [...s.matchAll(/(?:Chapters?|Ch\.?)\s*(\d{1,4})\b/gi)].map((m) => Number(m[1])).filter((n) => n >= 1); return l.length ? Math.min(...l) : null; };

export function plain(s: string): string {
  return s.replace(/<ref[^>]*\/>/gi, "").replace(/<ref[\s\S]*?<\/ref>/gi, "").replace(/<gallery[\s\S]*?<\/gallery>/gi, "").replace(/<nowiki\s*\/>/gi, "")
    .replace(/\{\{(?:c|s|small|tooltip|color|tooltipS|tooltiprune)\|([^{}]*)\}\}/gi, (_, x: string) => x.split("|")[0]).replace(/\{\{[^{}]*\}\}/g, "")
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[https?:\S+ ([^\]]*)\]/g, "$1")
    .replace(/<br\s*\/?>/gi, " ").replace(/'{2,}/g, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
/** A list field: one entry per bullet, line or <br>. */
export function values(raw: string | undefined, refs: Map<string, string>): Value[] {
  if (!raw) return [];
  const out: Value[] = [];
  for (const line of raw.replace(/<gallery[\s\S]*?<\/gallery>/gi, "").split(/\n\s*[*#]+|<br\s*\/?>|\n|^[*#]+/i)) {
    if (!line || !line.trim()) continue;
    const cites = [...line.matchAll(/<ref\s+name\s*=\s*"?([^">/]+?)"?\s*\/>/gi)].map((m) => refs.get(m[1]) ?? "").concat([...line.matchAll(/<ref[^>/]*>([\s\S]*?)<\/ref>/gi)].map((m) => m[1]));
    const chs = cites.map(chapterOf).filter((n): n is number => n !== null);
    const notes = [...line.matchAll(/\{\{c\|((?:[^{}]|\{\{[^{}]*\}\})*)\}\}/gi)].map((m) => plain(m[1])).filter(Boolean);
    for (const n of notes) { const c = /^\W*(?:from |since |in |after )?chapter (\d+)/i.exec(n); if (c) chs.push(Number(c[1])); }
    const link = /\[\[([^\]|#]+)/.exec(line.replace(/\{\{c\|(?:[^{}]|\{\{[^{}]*\}\})*\}\}/gi, ""))?.[1]?.trim() ?? null;
    const v = plain(line.replace(/\{\{c\|(?:[^{}]|\{\{[^{}]*\}\})*\}\}/gi, "")).replace(/^[\s:•\-–,]+|[\s,;:]+$/g, "").replace(/^\[(.*)\]$/, "$1").trim();
    if (!v && !link) continue;
    out.push({ v, ch: chs.length ? Math.min(...chs) : null, link, notes, dead: /\{\{dead\}\}/i.test(line), struck: /<s>/i.test(line) });
  }
  return out;
}
