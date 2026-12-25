import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { z } from "zod";
import { KINDS } from "../../src/lib/kinds";

const chapter = z.number().int().min(1).max(10_000);
const basis = z.enum(["cited", "arc_start", "arc_end", "editorial"]);
const info = z.enum(["confirmed", "incomplete", "speculative"]);
/** Provenance. Omitted fields are inherited from the entity that holds the record. */
const Prov = {
  ch: chapter.optional(), basis: basis.optional(), src: z.string().optional(), loc: z.string().optional(), info: info.optional(),
  /** Holds the record back from publication and opens a review item with this reason. */
  review: z.string().optional(),
  /** Names the spoiler lint may ignore here because the word is used in its ordinary sense. */
  allow: z.array(z.string()).optional(),
};
const StateValue = z.strictObject({ v: z.string().min(1).max(200), until: chapter.optional(), ...Prov });
export const EntityInput = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/), kind: z.enum(KINDS), ch: chapter, basis, src: z.string(), loc: z.string().optional(),
  info: info.optional(), review: z.string().optional(), featured: z.boolean().optional(),
  names: z.array(z.strictObject({ name: z.string().min(1).max(120), type: z.enum(["primary", "alias", "true_name", "title"]).default("primary"), ...Prov })).min(1),
  states: z.record(z.string(), z.array(StateValue)).default({}),
  facts: z.array(z.strictObject({ s: z.string(), t: z.string().max(120).optional(), b: z.string().min(10).max(1200), until: chapter.optional(), ...Prov })).default([]),
  links: z.array(z.strictObject({ to: z.string(), type: z.string(), until: chapter.optional(), note: z.string().max(300).optional(), ...Prov })).default([]),
  event: z.strictObject({
    lane: z.enum(["story", "world", "nightmare", "faction"]), start: chapter.optional(), end: chapter.optional(),
    order: z.number().optional(), label: z.string().optional(), certainty: z.enum(["certain", "relative", "unknown"]).default("unknown"),
  }).optional(),
  map: z.strictObject({
    map: z.enum(["dream-realm", "waking-world"]), x: z.number(), y: z.number(), r: z.number().optional(),
    layer: z.enum(["region", "settlement", "landmark", "natural", "historical", "territory"]),
    precision: z.enum(["confirmed", "approximate", "schematic", "fan"]).default("schematic"), note: z.string().optional(),
  }).optional(),
});
export type EntityInput = z.infer<typeof EntityInput>;
const SourceInput = z.strictObject({
  id: z.string(), title: z.string(), url: z.string().nullish(), kind: z.enum(["official", "wiki", "retail", "community", "editorial"]),
  license: z.string(), permission: z.string(), availability: z.enum(["available", "partial", "blocked", "retired"]), attribution: z.string(), notes: z.string().optional(), checked_at: z.string().optional(),
});
const ArcInput = z.strictObject({
  id: z.string(), position: z.number().int(), title: z.string(), chapter_start: chapter, chapter_end: chapter.nullable(), src: z.string(), loc: z.string().optional(),
  summary: z.string().optional(), summary_ch: chapter.optional(),
});
const QuizInput = z.strictObject({
  id: z.string(), category: z.enum(["characters", "world", "power", "factions", "memories", "story"]), difficulty: z.number().int().min(1).max(3),
  prompt: z.string(), choices: z.array(z.string()).min(2).max(6), answer: z.number().int(), explanation: z.string(), ch: chapter, entity: z.string().optional(),
  src: z.string(), loc: z.string().optional(), review: z.string().optional(), allow: z.array(z.string()).optional(),
});
const ChapterInput = z.strictObject({ number: chapter, title: z.string().optional(), summary: z.string().optional(), src: z.string().optional() });
export const DatasetInput = z.strictObject({
  version: z.string(), dataset: z.enum(["production", "demo"]).default("production"),
  sources: z.array(SourceInput).default([]), arcs: z.array(ArcInput).default([]), chapters: z.array(ChapterInput).default([]),
  entities: z.array(EntityInput).default([]), quiz: z.array(QuizInput).default([]),
});
export type DatasetInput = z.infer<typeof DatasetInput>;

export function loadDataset(dir: string): DatasetInput {
  const read = (f: string, fallback: unknown) => (existsSync(`${dir}/${f}`) ? JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) : fallback);
  const files = existsSync(`${dir}/entities`) ? readdirSync(`${dir}/entities`).filter((f) => f.endsWith(".json")).sort() : [];
  const parsed = DatasetInput.safeParse({
    ...read("manifest.json", {}), sources: read("sources.json", []), arcs: read("arcs.json", []), chapters: read("chapters.json", []),
    entities: files.flatMap((f) => read(`entities/${f}`, [])), quiz: read("quiz.json", []),
  });
  if (parsed.success) return parsed.data;
  throw new Error("Dataset does not match the format:\n" + parsed.error.issues.slice(0, 30).map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n"));
}

// ── Flat records ────────────────────────────────────────────────────────────
export type Table = "entities" | "entity_names" | "entity_states" | "facts" | "connections" | "quiz_questions";
export interface Rec {
  table: Table; id: string; row: Record<string, unknown>;
  /** Text a reader sees, for the spoiler lint. */
  text: string; ch: number; owner: string; review: string[]; allow: string[];
}
export const hash = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 20);
export const slugify = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function flatten(d: DatasetInput): Rec[] {
  const out: Rec[] = [];
  const add = (table: Table, id: string, owner: string, ch: number, text: string, row: Record<string, unknown>, p: { review?: string; allow?: string[] }) =>
    out.push({ table, id, owner, ch, text, row: { id, ...row }, review: p.review ? [p.review] : [], allow: p.allow ?? [] });
  for (const e of d.entities) {
    const prov = (r: { ch?: number; basis?: string; src?: string; loc?: string }) => ({
      revealed_at: r.ch ?? e.ch, basis: r.basis ?? (r.ch !== undefined && r.ch !== e.ch ? "cited" : e.basis), source_id: r.src ?? e.src, source_locator: r.loc ?? e.loc ?? null,
    });
    add("entities", e.id, e.id, e.ch, "", { slug: e.id, kind: e.kind, revealed_at: e.ch, basis: e.basis, info: e.info ?? "confirmed", featured: e.featured ?? false, dataset: d.dataset, source_id: e.src, source_locator: e.loc ?? null }, e);
    for (const n of e.names)
      add("entity_names", `${e.id}.n.${hash([n.name, n.type]).slice(0, 10)}`, e.id, n.ch ?? e.ch, "", { entity_id: e.id, name: n.name, name_type: n.type, ...prov(n) }, n);
    for (const [key, values] of Object.entries(e.states))
      for (const s of values)
        add("entity_states", `${e.id}.s.${hash([key, s.v, s.ch ?? e.ch]).slice(0, 10)}`, e.id, s.ch ?? e.ch, s.v, { entity_id: e.id, kind: e.kind, key, value: s.v, superseded_at: s.until ?? null, info: s.info ?? "confirmed", ...prov(s) }, s);
    e.facts.forEach((f, i) =>
      add("facts", `${e.id}.f.${hash([f.s, f.b]).slice(0, 10)}`, e.id, f.ch ?? e.ch, `${f.t ?? ""} ${f.b}`, { entity_id: e.id, section: f.s, title: f.t ?? null, body: f.b, position: i, superseded_at: f.until ?? null, info: f.info ?? "confirmed", ...prov(f) }, f));
    for (const l of e.links)
      add("connections", `${e.id}.c.${hash([l.to, l.type, l.ch ?? e.ch]).slice(0, 10)}`, e.id, l.ch ?? e.ch, l.note ?? "", { from_id: e.id, to_id: l.to, type: l.type, note: l.note ?? null, superseded_at: l.until ?? null, info: l.info ?? "confirmed", ...prov(l) }, l);
  }
  for (const q of d.quiz)
    add("quiz_questions", `quiz.${q.id}`, q.entity ?? "", q.ch, [q.prompt, ...q.choices, q.explanation].join(" | "),
      { category: q.category, difficulty: q.difficulty, prompt: q.prompt, choices: q.choices, answer: q.answer, explanation: q.explanation, revealed_at: q.ch, entity_id: q.entity ?? null, source_id: q.src, source_locator: q.loc ?? null }, q);
  return out;
}
