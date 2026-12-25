import { z } from "zod";
import { route } from "@/lib/api";
import { editor } from "@/lib/admin";
import { toCsv } from "@/lib/csv";
import { sql } from "@/lib/db";

/** Exports published production records in the same shape the importer reads. */
export const GET = route(z.object({ format: z.enum(["json", "csv"]).default("json") }), async ({ format }) => {
  await editor();
  const pub = sql`editorial = 'published'`;
  if (format === "csv") {
    const rows = await sql`
      select 'entity' as record, e.id as entity, e.kind::text as key, n.name as value, e.revealed_at as chapter, null::int as until, e.basis::text, e.source_id as source, e.source_locator as locator
        from entities e cross join lateral (select name from entity_names n where n.entity_id = e.id and name_type = 'primary' order by revealed_at limit 1) n where e.editorial = 'published' and e.dataset = 'production'
      union all select 'name', entity_id, name_type, name, revealed_at, null, basis::text, source_id, source_locator from entity_names x where ${pub}
        and not (name_type = 'primary' and revealed_at = (select revealed_at from entities where id = x.entity_id))
      union all select 'state', entity_id, key, value, revealed_at, superseded_at, basis::text, source_id, source_locator from entity_states where ${pub}
      union all select 'fact', entity_id, section, body, revealed_at, superseded_at, basis::text, source_id, source_locator from facts where ${pub}
      union all select 'link', from_id, type, to_id, revealed_at, superseded_at, basis::text, source_id, source_locator from connections where ${pub}`;
    return new Response(toCsv(rows as never), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="umbra-archive.csv"' } });
  }
  const strip = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null));
  const [ents, names, states, facts, links, events, maps, sources, arcs, quiz] = await Promise.all([
    sql`select * from entities where ${pub} and dataset = 'production' order by id`, sql`select * from entity_names where ${pub} order by revealed_at`,
    sql`select * from entity_states where ${pub} order by revealed_at`, sql`select * from facts where ${pub} order by position`, sql`select * from connections where ${pub}`,
    sql`select * from event_details`, sql`select * from map_placements`, sql`select id, title, url, kind, license, permission, availability, attribution from sources`,
    sql`select * from narrative_arcs order by position`, sql`select * from quiz_questions where ${pub}`]);
  const prov = (r: Record<string, unknown>) => ({ ch: r.revealed_at, basis: r.basis, src: r.source_id, loc: r.source_locator });
  const group = (rows: readonly Record<string, unknown>[], k = "entity_id") => Map.groupBy(rows, (r) => r[k] as string);
  const N = group(names), S = group(states), F = group(facts), L = group(links, "from_id"), E = group(events), M = group(maps);
  const out = {
    version: `export-${new Date().toISOString().slice(0, 10)}`, dataset: "production", sources: sources.map(strip),
    arcs: arcs.map((a) => ({ id: a.id, position: a.position, title: a.title, chapter_start: a.chapter_start, chapter_end: a.chapter_end, src: a.source_id })),
    entities: ents.map((e) => strip({
      id: e.id, kind: e.kind, ...prov(e), loc: e.source_locator, info: e.info, featured: e.featured,
      names: (N.get(e.id) ?? []).map((n) => strip({ name: n.name, type: n.name_type, ...prov(n) })),
      states: Object.fromEntries(Object.entries(Object.groupBy(S.get(e.id) ?? [], (s) => s.key as string)).map(([k, v]) => [k, v!.map((s) => strip({ v: s.value, until: s.superseded_at, info: s.info, ...prov(s) }))])),
      facts: (F.get(e.id) ?? []).map((f) => strip({ s: f.section, t: f.title, b: f.body, until: f.superseded_at, info: f.info, ...prov(f) })),
      links: (L.get(e.id) ?? []).map((l) => strip({ to: l.to_id, type: l.type, note: l.note, until: l.superseded_at, info: l.info, ...prov(l) })),
      event: E.has(e.id) ? strip({ lane: E.get(e.id)![0].lane, start: E.get(e.id)![0].chapter_start, end: E.get(e.id)![0].chapter_end, order: E.get(e.id)![0].chrono_order === null ? null : Number(E.get(e.id)![0].chrono_order), label: E.get(e.id)![0].chrono_label, certainty: E.get(e.id)![0].chrono_certainty }) : null,
      map: M.has(e.id) ? strip({ map: M.get(e.id)![0].map, x: M.get(e.id)![0].x, y: M.get(e.id)![0].y, r: M.get(e.id)![0].radius, layer: M.get(e.id)![0].layer, precision: M.get(e.id)![0].precision, note: M.get(e.id)![0].note }) : null,
    })),
    quiz: quiz.map((q) => strip({ id: q.id.replace(/^quiz\./, ""), category: q.category, difficulty: q.difficulty, prompt: q.prompt, choices: q.choices, answer: q.answer, explanation: q.explanation, ch: q.revealed_at, entity: q.entity_id, src: q.source_id, loc: q.source_locator })),
  };
  return new Response(JSON.stringify(out, null, 1), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="umbra-archive.json"' } });
});
