import type { Sql, TransactionSql } from "postgres";
import { check, SECTIONS, type Issue, type Vocabulary } from "./check";
import { flatten, hash, type DatasetInput, type Rec } from "./format";

type Db = Sql | TransactionSql;
export async function vocabulary(sql: Db): Promise<Vocabulary> {
  return {
    attributes: (await sql`select kind::text, key, allowed, multi from attribute_definitions`) as unknown as Vocabulary["attributes"],
    types: (await sql`select key from connection_types`).map((r) => r.key),
    sections: SECTIONS,
  };
}

export interface ImportResult { run: number; status: "succeeded" | "rejected"; inserted: number; updated: number; unchanged: number; withheld: number; protected: number; retired: number; issues: Issue[] }

/** Incremental import: unchanged records are skipped, changed ones are versioned, records edited in the CMS are left alone. */
export async function importDataset(sql: Sql, d: DatasetInput, opts: { origin: string; prune?: boolean }): Promise<ImportResult> {
  const recs = flatten(d);
  const issues = check(d, recs, await vocabulary(sql));
  const [{ id: run }] = await sql`insert into import_runs (origin, dataset) values (${opts.origin}, ${d.dataset}) returning id`;
  const log = async (tx: Db, list: Issue[]) => {
    for (let i = 0; i < list.length; i += 500)
      await tx`insert into import_messages ${tx(list.slice(i, i + 500).map((x) => ({
        run_id: run, level: x.level === "error" ? "error" : "warning", record_type: x.code, record_id: x.record, message: x.message })))}`;
  };
  const result: ImportResult = { run, status: "succeeded", inserted: 0, updated: 0, unchanged: 0, withheld: 0, protected: 0, retired: 0, issues };
  if (issues.some((i) => i.level === "error")) {
    await log(sql, issues);
    await sql`update import_runs set status = 'rejected', finished_at = now() where id = ${run}`;
    return { ...result, status: "rejected" };
  }
  const held = new Map<string, Issue[]>();
  for (const i of issues) if (i.level === "review") held.set(i.record, [...(held.get(i.record) ?? []), i]);

  try {
    await sql.begin(async (tx) => {
      await tx`select set_config('umbra.actor', ${`import:${run}`}, true)`;
      for (const s of d.sources) {
        const row = { ...s, url: s.url ?? null, notes: s.notes ?? null, checked_at: s.checked_at ?? null };
        await tx`insert into sources ${tx(row)} on conflict (id) do update set ${tx(row)}`;
      }
      for (const a of d.arcs) {
        const row = { id: a.id, position: a.position, title: a.title, chapter_start: a.chapter_start, chapter_end: a.chapter_end, summary: a.summary ?? null,
          summary_revealed_at: a.summary ? (a.summary_ch ?? a.chapter_end ?? a.chapter_start) : null, source_id: a.src, source_locator: a.loc ?? null, editorial: "published" };
        await tx`insert into narrative_arcs ${tx(row)} on conflict (id) do update set ${tx(row)}`;
        if (a.chapter_end)
          await tx`insert into chapters (number, arc_id, source_id) select g, ${a.id}, ${a.src} from generate_series(${a.chapter_start}::int, ${a.chapter_end}::int) g
                   on conflict (number) do update set arc_id = excluded.arc_id where chapters.arc_id is distinct from excluded.arc_id`;
      }
      for (const c of d.chapters) {
        const row = { number: c.number, title: c.title ?? null, summary: c.summary ?? null, source_id: c.src ?? null };
        await tx`insert into chapters ${tx(row)} on conflict (number) do update set title = coalesce(excluded.title, chapters.title), summary = coalesce(excluded.summary, chapters.summary)`;
      }
      // Entities first, then what refers to them.
      const order = ["entities", "entity_names", "entity_states", "facts", "connections", "quiz_questions"] as const;
      for (const table of order) {
        const have = new Map((await tx`select id, content_hash, editorial::text from ${tx(table)}`).map((r) => [r.id as string, r]));
        const fresh: Record<string, unknown>[] = [];
        for (const r of recs.filter((r) => r.table === table)) {
          const problems = held.get(r.id);
          const wanted = problems ? "unverified" : "published";
          const row: Record<string, unknown> = { ...r.row, editorial: wanted, content_hash: hash([r.row, wanted]) };
          if (table === "quiz_questions") row.choices = tx.json(r.row.choices as never);
          const old = have.get(r.id);
          if (problems) {
            result.withheld++;
            for (const p of problems) await tx`insert into review_items (record_type, record_id, reason, detail) values (${table}, ${r.id}, ${p.code}, ${p.message}) on conflict (record_type, record_id, reason) do update set detail = excluded.detail`;
          }
          if (!old) { result.inserted++; fresh.push(row); continue; }
          if (old.content_hash === null) { result.protected++; continue; }
          if (old.content_hash === row.content_hash) { result.unchanged++; continue; }
          result.updated++;
          await tx`update ${tx(table)} set ${tx(row)} where id = ${r.id}`;
          if (!problems) await tx`update review_items set status = 'approved', resolved_at = now() where record_type = ${table} and record_id = ${r.id} and status = 'open'`;
        }
        if (table === "quiz_questions") for (const row of fresh) await tx`insert into quiz_questions ${tx(row)}`;
        else for (let i = 0; i < fresh.length; i += 400) await tx`insert into ${tx(table)} ${tx(fresh.slice(i, i + 400))}`;
        if (opts.prune) {
          const keep = recs.filter((r) => r.table === table).map((r) => r.id);
          const scope = table === "entities" ? tx`and dataset = ${d.dataset}` : table === "quiz_questions" ? tx``
            : table === "connections" ? tx`and from_id in (select id from entities where dataset = ${d.dataset})` : tx`and entity_id in (select id from entities where dataset = ${d.dataset})`;
          const gone = await tx`update ${tx(table)} set editorial = 'rejected', content_hash = '' where content_hash is not null and content_hash <> '' and not (id = any(${keep})) ${scope} returning id`;
          result.retired += gone.length;
        }
      }
      for (const e of d.entities) {
        if (e.event) {
          const row = { entity_id: e.id, lane: e.event.lane, chapter_start: e.event.start ?? null, chapter_end: e.event.end ?? null, chrono_order: e.event.order ?? null, chrono_label: e.event.label ?? null, chrono_certainty: e.event.certainty };
          await tx`insert into event_details ${tx(row)} on conflict (entity_id) do update set ${tx(row)} where not event_details.edited`;
        }
        if (e.map) {
          const row = { entity_id: e.id, map: e.map.map, x: e.map.x, y: e.map.y, radius: e.map.r ?? null, layer: e.map.layer, precision: e.map.precision, note: e.map.note ?? null };
          // Markers moved by an administrator stay where they were put.
          await tx`insert into map_placements ${tx(row)} on conflict (entity_id) do update set ${tx(row)} where not map_placements.edited`;
        }
      }
      await log(tx, issues);
      const checksum = hash(d);
      const totals = Object.fromEntries(order.map((t) => [t, recs.filter((r: Rec) => r.table === t).length]));
      await tx`insert into dataset_versions (version, checksum, dataset, totals) select ${d.version}, ${checksum}, ${d.dataset}, ${tx.json(totals)}
        where not exists (select from dataset_versions where checksum = ${checksum} and id = (select max(id) from dataset_versions where dataset = ${d.dataset}))`;
      await tx`update import_runs set status = 'succeeded', finished_at = now(), inserted = ${result.inserted}, updated = ${result.updated},
        unchanged = ${result.unchanged}, withheld = ${result.withheld} where id = ${run}`;
    });
  } catch (e) {
    await sql`update import_runs set status = 'failed', finished_at = now() where id = ${run}`;
    await sql`insert into import_messages (run_id, level, message) values (${run}, 'error', ${(e as Error).message})`;
    throw e;
  }
  return result;
}
