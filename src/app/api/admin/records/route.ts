import { z } from "zod";
import { HttpError, route } from "@/lib/api";
import { editor, EDITABLE, isAdminTable, LABEL_COLUMN, type AdminTable } from "@/lib/admin";
import { sql, type Tx } from "@/lib/db";

const Table = z.string().refine(isAdminTable, "Unknown record type.").transform((t) => t as AdminTable);
const Status = z.enum(["draft", "unverified", "verified", "published", "rejected"]);
const PAGE = 40;

export const GET = route(z.object({ table: Table, status: z.string().default(""), q: z.string().default(""), page: z.coerce.number().int().min(0).default(0), entity: z.string().default("") }), async (b) => {
  await editor();
  const t = sql(b.table), label = sql(LABEL_COLUMN[b.table]);
  const owner = b.table === "entities" ? sql`id` : b.table === "connections" ? sql`from_id` : sql`entity_id`;
  const where = sql`where (${b.status} = '' or editorial::text = ${b.status}) and (${b.q} = '' or ${label} ilike ${`%${b.q}%`} or id ilike ${`%${b.q}%`}) and (${b.entity} = '' or ${owner} = ${b.entity})`;
  const rows = await sql`select to_jsonb(x) - 'tsv' as r from (select * from ${t} ${where} order by updated_at desc, id limit ${PAGE} offset ${b.page * PAGE}) x`;
  const [{ n }] = await sql`select count(*)::int as n from ${t} ${where}`;
  return { rows: rows.map((r) => r.r), total: n, page: b.page, size: PAGE };
});

const pick = (t: AdminTable, v: Record<string, unknown>, tx: Tx) => {
  const out: Record<string, unknown> = {};
  for (const c of EDITABLE[t]) if (c in v) out[c] = c === "choices" ? tx.json(v[c] as never) : v[c] === "" ? null : v[c];
  return out;
};
const asActor = <T>(id: string, run: (tx: Tx) => Promise<T>) => sql.begin(async (tx) => {
  await tx`select set_config('umbra.actor', ${`user:${id}`}, true)`;
  return run(tx);
});

export const POST = route(z.object({ table: Table, id: z.string().max(120).optional(), editorial: Status.default("draft"), values: z.record(z.string(), z.unknown()) }), async (b) => {
  const { user } = await editor();
  const id = b.table === "entities" ? String(b.values.slug ?? "") : (b.id ?? `cms.${crypto.randomUUID()}`);
  if (!id) throw new HttpError(400, "An entry needs an address (slug).");
  await asActor(user.id, async (tx) => {
    await tx`insert into ${tx(b.table)} ${tx({ id, ...pick(b.table, b.values, tx), editorial: b.editorial } as never)}`;
    if (b.table === "entities" && b.values.name) {
      const v = b.values as Record<string, string | number>;
      await tx`insert into entity_names ${tx({ id: `cms.${crypto.randomUUID()}`, entity_id: id, name: v.name, name_type: "primary", revealed_at: v.revealed_at, basis: v.basis, source_id: v.source_id, editorial: b.editorial } as never)}`;
    }
  });
  return { id };
});

export const PATCH = route(z.object({ table: Table, ids: z.array(z.string()).min(1).max(500), editorial: Status.optional(), values: z.record(z.string(), z.unknown()).default({}) }), async (b) => {
  const { user } = await editor();
  await asActor(user.id, async (tx) => {
    // content_hash null marks the record as edited here, so imports leave it alone.
    const set = { ...pick(b.table, b.values, tx), ...(b.editorial ? { editorial: b.editorial } : {}), content_hash: null };
    const r = await tx`update ${tx(b.table)} set ${tx(set as never)} where id = any(${b.ids}) returning id`;
    if (!r.length) throw new HttpError(404, "Record not found.");
    if (b.editorial === "published" || b.editorial === "rejected" || b.editorial === "verified")
      await tx`update review_items set status = ${b.editorial === "rejected" ? "rejected" : "approved"}, resolved_at = now(), resolved_by = ${user.id}
        where record_type = ${b.table} and record_id = any(${b.ids}) and status = 'open'`;
  });
});
export const DELETE = route(z.object({ table: Table, id: z.string() }), async (b) => {
  const { user } = await editor();
  await asActor(user.id, (tx) => tx`delete from ${tx(b.table)} where id = ${b.id}`);
});
