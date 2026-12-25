import type { Sql } from "postgres";

export async function coverage(sql: Sql) {
  const [byKind, records, connections, arcs, thresholds, basis, sources, review, gaps, runs, versions, quiz, chapters] = await Promise.all([
    sql`select e.kind::text, count(distinct e.id)::int as entries, count(distinct e.id) filter (where e.editorial = 'published')::int as published,
          count(f.id) filter (where f.editorial = 'published')::int as facts from entities e left join facts f on f.entity_id = e.id
        where e.dataset = 'production' and e.editorial <> 'rejected' group by e.kind order by e.kind`,
    sql`select t as record, editorial::text, count(*)::int as n from (
          select 'entries' t, editorial from entities where dataset = 'production' union all select 'names', editorial from entity_names union all select 'states', editorial from entity_states
          union all select 'facts', editorial from facts union all select 'relationships', editorial from connections union all select 'quiz questions', editorial from quiz_questions) x
        group by 1, 2 order by 1, 2`,
    sql`select c.type, count(*)::int as n from connections c where editorial = 'published' group by 1 order by 2 desc`,
    sql`select a.title, a.chapter_start, a.chapter_end,
          (select count(*)::int from entities e where e.editorial = 'published' and e.revealed_at between a.chapter_start and coalesce(a.chapter_end, 100000)) as new_entries,
          (select count(*)::int from facts f where f.editorial = 'published' and f.revealed_at between a.chapter_start and coalesce(a.chapter_end, 100000)) as facts
        from narrative_arcs a order by position`,
    sql`select ch::int as chapter, (select count(*)::int from entities where editorial = 'published' and revealed_at <= ch) as entries,
          (select count(*)::int from facts where editorial = 'published' and revealed_at <= ch) as facts,
          (select count(*)::int from connections where editorial = 'published' and revealed_at <= ch) as relationships
        from unnest(array[1, 100, 500, 1000, 1886, 100000]) ch`,
    sql`select basis::text, count(*)::int as n from (select basis from entities where editorial = 'published' union all select basis from facts where editorial = 'published'
          union all select basis from entity_states where editorial = 'published' union all select basis from connections where editorial = 'published') x group by 1 order by 2 desc`,
    sql`select s.id, s.title, s.url, s.availability, s.license, s.notes, (select count(*)::int from facts f where f.source_id = s.id and f.editorial = 'published') as facts from sources s order by facts desc`,
    sql`select reason, count(*)::int as n from review_items where status = 'open' group by 1 order by 2 desc`,
    sql`select * from (
          select 'Entries without an overview' as gap, count(*)::int as n from entities e where editorial = 'published' and not exists (select from facts f where f.entity_id = e.id and f.section = 'overview' and f.editorial = 'published')
          union all select 'Entries without relationships', count(*)::int from entities e where editorial = 'published' and not exists (select from connections c where e.id in (c.from_id, c.to_id) and c.editorial = 'published')
          union all select 'Characters without a rank', count(*)::int from entities e where editorial = 'published' and kind = 'character' and not exists (select from entity_states s where s.entity_id = e.id and s.key = 'rank' and s.editorial = 'published')
          union all select 'Creatures without rank or class', count(*)::int from entities e where editorial = 'published' and kind = 'creature' and (select count(distinct key) from entity_states s where s.entity_id = e.id and s.key in ('rank','class') and s.editorial = 'published') < 2
          union all select 'Memories without rank or tier', count(*)::int from entities e where editorial = 'published' and kind = 'memory' and (select count(distinct key) from entity_states s where s.entity_id = e.id and s.key in ('rank','tier') and s.editorial = 'published') < 2
          union all select 'Locations not on a map', count(*)::int from entities e where editorial = 'published' and kind = 'location' and not exists (select from map_placements m where m.entity_id = e.id)
          union all select 'Entries without an image', count(*)::int from entities e where editorial = 'published' and not exists (select from assets a where a.entity_id = e.id)
          union all select 'Chapters without a title', count(*)::int from chapters where title is null
          union all select 'Chapters without a summary', count(*)::int from chapters where summary is null) g`,
    sql`select id, origin, dataset, status, started_at, inserted, updated, unchanged, withheld from import_runs order by id desc limit 10`,
    sql`select version, checksum, dataset, imported_at from dataset_versions order by id desc limit 5`,
    sql`select category, count(*)::int as n from quiz_questions where editorial = 'published' group by 1 order by 1`,
    sql`select count(*)::int as total, count(title)::int as titled, count(summary)::int as summarised, max(number)::int as last from chapters`,
  ]);
  return { byKind, records, connections, arcs, thresholds, basis, sources, review, gaps, runs, versions, quiz, chapters: chapters[0] };
}
export type Coverage = Awaited<ReturnType<typeof coverage>>;
