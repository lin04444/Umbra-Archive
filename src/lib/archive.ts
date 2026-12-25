import type { Tx } from "./db";
import type { Kind } from "./kinds";

export interface EntityCard {
  id: string; slug: string; kind: Kind; name: string; summary: string | null; revealed_at: number; info: string;
  featured: boolean; dataset: string; image_id: string | null; aliases: string[]; states: Record<string, string[]>; favorite: boolean; source_id: string;
}
export interface Connection {
  id: string; type: string; label: string; family: string; note: string | null; revealed_at: number; superseded_at: number | null;
  info: string; id2: string; slug: string; name: string; kind: Kind;
}
export interface Fact {
  id: string; section: string; title: string | null; body: string; revealed_at: number; superseded_at: number | null;
  basis: string; info: string; source_id: string; source_locator: string | null;
}
export interface State {
  id: string; key: string; label: string; value: string; revealed_at: number; superseded_at: number | null; basis: string; multi: boolean;
  source_id: string; source_locator: string | null;
}

const cardColumns = (tx: Tx) => tx`
  e.id, e.slug, e.kind, e.name, e.summary, e.revealed_at, e.info, e.featured, e.dataset, e.image_id, e.source_id,
  coalesce((select array_agg(n.name order by n.revealed_at) from reader.names n where n.entity_id = e.id and n.name <> e.name), '{}') as aliases,
  coalesce((select jsonb_object_agg(key, vals) from (select key, jsonb_agg(value order by value) as vals
     from reader.current_states s where s.entity_id = e.id group by key) x), '{}') as states,
  exists (select from favorites f where f.entity_id = e.id) as favorite`;

export const listEntities = (tx: Tx, kinds: Kind[]) =>
  tx<EntityCard[]>`select ${cardColumns(tx)} from reader.entities e where e.kind::text = any(${kinds}) order by e.name`;

export const entitiesByIds = (tx: Tx, ids: string[]) =>
  tx<EntityCard[]>`select ${cardColumns(tx)} from reader.entities e where e.id = any(${ids}) order by e.name`;

export async function entityHead(tx: Tx, slug: string) {
  const [e] = await tx<EntityCard[]>`select ${cardColumns(tx)} from reader.entities e where e.slug = ${slug}`;
  return e ?? null;
}

export async function entityProfile(tx: Tx, e: EntityCard) {
  const facts = await tx<Fact[]>`select id, section, title, body, revealed_at, superseded_at, basis, info, source_id, source_locator
    from reader.facts where entity_id = ${e.id} order by position, revealed_at`;
  const states = await tx<State[]>`select id, key, label, value, revealed_at, superseded_at, basis, multi, source_id, source_locator
    from reader.states where entity_id = ${e.id} order by position, revealed_at`;
  const names = await tx<{ name: string; name_type: string; revealed_at: number }[]>`
    select name, name_type, revealed_at from reader.names where entity_id = ${e.id} order by revealed_at`;
  const connections = await tx<Connection[]>`
    select c.id, c.type, case when c.from_id = ${e.id} then c.label else c.inverse_label end as label, c.family, c.note,
           c.revealed_at, c.superseded_at, c.info, o.id as id2, o.slug, o.name, o.kind
    from reader.connections c join reader.entities o on o.id = case when c.from_id = ${e.id} then c.to_id else c.from_id end
    where ${e.id} in (c.from_id, c.to_id) order by c.revealed_at, o.name`;
  const sources = await tx<{ id: string; title: string; url: string | null; license: string; attribution: string }[]>`
    select id, title, url, license, attribution from reader.sources`;
  const sealed = await tx<{ id: string; record: string; section: string; revealed_at: number }[]>`select * from reader.sealed_records(${e.id})`;
  const notes = await tx<{ id: string; body: string; updated_at: Date }[]>`
    select id, body, updated_at from notes where entity_id = ${e.id} and written_at_chapter <= reader.chapter_limit() order by updated_at desc`;
  const [event] = await tx`select lane, chapter_start, chapter_end, chrono_label, chrono_certainty from reader.events where id = ${e.id}`;
  return { facts, states, names, connections, sources, sealed, notes, event: event ?? null };
}

export interface SearchHit { slug: string; name: string; kind: Kind; matched: string | null; snippet: string | null; score: number }

/** Fuzzy name and alias match plus full text. Reads only reader views. */
export async function searchArchive(tx: Tx, q: string, opts: { kind?: string; limit?: number } = {}) {
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  return tx<SearchHit[]>`
    with by_name as (
      select n.entity_id, max(greatest(similarity(n.name, ${q}), word_similarity(${q}, n.name) * 0.9,
               case when lower(n.name) = lower(${q}) then 2 when n.name ilike ${like} then 1.1 else 0 end)) as s,
             (array_agg(n.name order by similarity(n.name, ${q}) desc))[1] as matched
      from reader.names n where n.name ilike ${like} or similarity(n.name, ${q}) > 0.3 or word_similarity(${q}, n.name) > 0.5
      group by n.entity_id),
    by_text as (
      select distinct on (f.entity_id) f.entity_id, ts_rank(f.tsv, w) as s, ts_headline('english', f.body, w,
             'MaxWords=18,MinWords=8,StartSel=⟦,StopSel=⟧') as snippet
      from reader.facts f, websearch_to_tsquery('english', ${q}) w where f.tsv @@ w order by f.entity_id, ts_rank(f.tsv, w) desc)
    select e.slug, e.name, e.kind, case when n.matched <> e.name then n.matched end as matched,
           coalesce(t.snippet, left(e.summary, 140)) as snippet, coalesce(n.s, 0) + coalesce(t.s, 0) as score
    from reader.entities e left join by_name n on n.entity_id = e.id left join by_text t on t.entity_id = e.id
    where (n.entity_id is not null or t.entity_id is not null) and (${opts.kind ?? ""} = '' or e.kind::text = ${opts.kind ?? ""})
    order by score desc, e.name limit ${opts.limit ?? 24}`;
}

export const listArcs = (tx: Tx) => tx<{ id: string; position: number; title: string; chapter_start: number; chapter_end: number | null; summary: string | null }[]>`
  select id, position, title, chapter_start, chapter_end, summary from reader.arcs order by position`;

export const listEvents = (tx: Tx) => tx<{
  id: string; slug: string; name: string; summary: string | null; revealed_at: number; info: string; lane: string; chapter_start: number | null;
  chapter_end: number | null; chrono_order: string | null; chrono_label: string | null; chrono_certainty: string;
  links: { id: string; slug: string; name: string; kind: Kind; label: string }[];
}[]>`
  select v.*, coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'slug', o.slug, 'name', o.name, 'kind', o.kind,
      'label', case when c.from_id = v.id then c.label else c.inverse_label end) order by o.kind, o.name)
    from reader.connections c join reader.entities o on o.id = case when c.from_id = v.id then c.to_id else c.from_id end
    where v.id in (c.from_id, c.to_id)), '[]') as links
  from reader.events v order by v.revealed_at, v.name`;
