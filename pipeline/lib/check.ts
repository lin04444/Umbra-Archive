import type { DatasetInput, Rec } from "./format";
import { slugify } from "./format";

export interface Issue { level: "error" | "review" | "warning"; code: string; record: string; message: string }
export interface Vocabulary { attributes: { kind: string; key: string; allowed: string[] | null; multi: boolean }[]; types: string[]; sections: string[] }

export const SECTIONS = ["overview", "biography", "appearance", "aspect", "flaw", "attribute", "ability", "soul", "description", "history", "capability",
  "habitat", "origin", "encounter", "leadership", "influence", "mechanic", "significance", "ownership"];

const words = (s: string) => new Set(s.toLowerCase().match(/[a-z]{4,}/g) ?? []);
/** Entry names that are ordinary words. Finding one in a sentence says nothing about a spoiler. */
const ORDINARY = new Set(["Nightmare", "Tyrant", "Shadow", "Twilight", "Blessing", "Curse", "Others", "Worm", "Verge", "Weave", "Winter", "Shell", "Rock", "Ash", "Fool", "Dusk", "Snow", "Government", "Hollow", "Dragon", "Condemnation", "Desolation", "Outsiders", "Seekers", "Awakened", "Memory", "Echo", "Saint", "Shadows", "Second Nightmare", "Domains", "Nobody", "Sorcery", "Gods", "Aspects", "Longing", "Corruption", "Ranks", "Classes", "Shaping", "Citadels"]);
export function overlap(a: string, b: string) {
  const x = words(a), y = words(b);
  if (!x.size || !y.size) return 0;
  let n = 0;
  for (const w of x) if (y.has(w)) n++;
  return n / Math.min(x.size, y.size);
}

/**
 * Errors stop the import. Review issues hold only the affected record back.
 * `later` must hold every name with the chapter that reveals it.
 */
export function check(d: DatasetInput, recs: Rec[], vocab: Vocabulary): Issue[] {
  const issues: Issue[] = [];
  const err = (record: string, code: string, message: string) => issues.push({ level: "error", code, record, message });
  const review = (record: string, code: string, message: string) => issues.push({ level: "review", code, record, message });
  const warn = (record: string, code: string, message: string) => issues.push({ level: "warning", code, record, message });

  const entities = new Map(d.entities.map((e) => [e.id, e]));
  const sources = new Map(d.sources.map((s) => [s.id, s]));
  const seen = new Map<string, Rec>();
  for (const r of recs) {
    if (seen.has(`${r.table}/${r.id}`)) err(r.id, "duplicate-id", "The same record appears twice.");
    seen.set(`${r.table}/${r.id}`, r);
    if (!sources.has(String(r.row.source_id))) err(r.id, "unknown-source", `Source "${r.row.source_id}" is not declared.`);
    const until = r.row.superseded_at as number | null | undefined;
    if (until && until <= r.ch) err(r.id, "validity", `Ends at chapter ${until}, before or when it starts (${r.ch}).`);
    const subject = entities.get(r.owner);
    if (subject && r.ch < subject.ch) err(r.id, "threshold", `Visible at ${r.ch}, before its subject at ${subject.ch}.`);
    if (/\b(I|my)\b.*\b(think|believe|guess)\b|TODO|lorem|placeholder/i.test(r.text)) review(r.id, "wording", "Placeholder or first-person wording.");
  }

  // Structure
  for (const e of d.entities) {
    const primaries = e.names.filter((n) => n.type === "primary").sort((a, b) => (a.ch ?? e.ch) - (b.ch ?? e.ch));
    if (!primaries.length || (primaries[0].ch ?? e.ch) !== e.ch) err(e.id, "name", "Needs a primary name visible from the entity's own chapter.");
    else if (!e.id.startsWith(slugify(primaries[0].name))) err(e.id, "slug-leak", `The address must come from the first name readers learn ("${primaries[0].name}").`);
    for (const [key, values] of Object.entries(e.states)) {
      const def = vocab.attributes.find((a) => a.kind === e.kind && a.key === key);
      if (!def) { err(e.id, "attribute", `"${key}" is not an attribute of ${e.kind}.`); continue; }
      for (const v of values) if (def.allowed && !def.allowed.includes(v.v)) err(e.id, "value", `"${v.v}" is not a valid ${key}.`);
      if (!def.multi) {
        const at = new Map<number, string>();
        for (const v of values) {
          if (v.review) continue; // already waiting for an editor
          const c = v.ch ?? e.ch;
          if (at.has(c) && at.get(c) !== v.v) {
            for (const r of recs) if (r.owner === e.id && r.row.key === key && r.ch === c) review(r.id, "contradiction", `${key} is both "${at.get(c)}" and "${v.v}" at chapter ${c}.`);
          }
          at.set(c, v.v);
        }
      }
    }
    if (e.kind === "event" && !e.event) err(e.id, "event", "Events need timeline details.");
    if (!e.facts.some((f) => f.s === "overview" && (f.ch ?? e.ch) === e.ch)) warn(e.id, "summary", "No overview visible from the entity's first chapter.");
    for (const f of e.facts) if (!vocab.sections.includes(f.s)) err(e.id, "section", `Unknown section "${f.s}".`);
  }
  for (const r of recs.filter((r) => r.table === "connections")) {
    const to = entities.get(String(r.row.to_id));
    if (!to) { err(r.id, "dangling", `Points to "${r.row.to_id}", which does not exist.`); continue; }
    if (r.ch < to.ch) err(r.id, "threshold", `Relationship visible at ${r.ch}, before "${to.id}" at ${to.ch}.`);
    if (!vocab.types.includes(String(r.row.type))) err(r.id, "type", `Unknown relationship "${r.row.type}".`);
    if (r.row.from_id === r.row.to_id) err(r.id, "self", "Relates an entry to itself.");
  }
  for (const r of recs.filter((r) => r.table === "quiz_questions")) {
    const c = r.row.choices as string[];
    if (new Set(c).size !== c.length || !(Number(r.row.answer) < c.length)) err(r.id, "quiz", "Choices must be distinct and the answer must be one of them.");
    if (r.owner && !entities.has(r.owner)) err(r.id, "dangling", `Unknown entity "${r.owner}".`);
  }

  // Volumes must not overlap; a gap only means that coverage is unknown.
  const arcs = [...d.arcs].sort((a, b) => a.chapter_start - b.chapter_start);
  arcs.forEach((a, i) => {
    const next = arcs[i + 1];
    if (next && a.chapter_end !== null && a.chapter_end >= next.chapter_start) err(a.id, "arc-overlap", `Overlaps "${next.id}".`);
    if (next && a.chapter_end !== null && a.chapter_end + 1 < next.chapter_start) warn(a.id, "arc-gap", `Chapters ${a.chapter_end + 1}–${next.chapter_start - 1} belong to no volume.`);
  });

  // Duplicate entries and duplicate prose. A text that takes over from another may repeat it.
  type Span = { ch?: number; until?: number };
  const apart = (a: Span, b: Span, start: number) => (a.until ?? Infinity) <= (b.ch ?? start) || (b.until ?? Infinity) <= (a.ch ?? start);
  const byName = new Map<string, string>();
  for (const e of d.entities)
    for (const n of e.names) {
      if (n.type !== "primary" || n.review) continue;
      const key = `${e.kind}:${slugify(n.name.replace(/^the /i, ""))}`;
      const other = byName.get(key);
      if (other && other !== e.id && !n.allow?.includes(n.name)) review(e.id, "duplicate-entity", `Shares the name "${n.name}" with "${other}".`);
      byName.set(key, e.id);
    }
  for (const e of d.entities)
    for (let i = 0; i < e.facts.length; i++)
      for (let j = i + 1; j < e.facts.length; j++)
        if (!apart(e.facts[i], e.facts[j], e.ch) && overlap(e.facts[i].b, e.facts[j].b) > 0.85) {
          const r = recs.find((r) => r.table === "facts" && r.owner === e.id && r.row.body === e.facts[j].b);
          if (r) review(r.id, "duplicate-fact", "Nearly repeats another fact of the same entry.");
        }

  // Spoiler lint: text may not name anything the reader has not met yet.
  const firstSeen = new Map<string, { ch: number; owner: string }>();
  for (const e of d.entities)
    for (const n of e.names) {
      const c = n.ch ?? e.ch, old = firstSeen.get(n.name);
      if (!old || c < old.ch) firstSeen.set(n.name, { ch: c, owner: e.id });
    }
  const patterns = [...firstSeen].filter(([n]) => n.length > 2 && !ORDINARY.has(n)).map(([name, s]) => ({
    name, ...s, re: new RegExp(`(?<![\\w’'-])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`),
  }));
  for (const r of recs) {
    if (!r.text.trim()) continue;
    // Longer names first, so "Crimson Terror" is not also reported as another "Terror".
    let text = r.text;
    for (const p of [...patterns].sort((a, b) => b.name.length - a.name.length)) {
      if (!text.includes(p.name) || !p.re.test(text)) continue;
      if (p.ch > r.ch && !r.allow.includes(p.name)) review(r.id, "spoiler-mention", `Names "${p.name}" (chapter ${p.ch}) in text visible from chapter ${r.ch}.`);
      text = text.split(p.name).join("▪");
    }
  }
  for (const r of recs) for (const reason of r.review) review(r.id, "editorial", reason);
  return issues;
}
