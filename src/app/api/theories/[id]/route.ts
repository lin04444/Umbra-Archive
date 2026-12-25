import { z } from "zod";
import { HttpError, route } from "@/lib/api";
import { asReader } from "@/lib/db";
import { writerContext } from "@/lib/session";

const Body = z.object({
  title: z.string().trim().min(1).max(160), body: z.string().max(20_000), status: z.enum(["unresolved", "confirmed", "disproven"]),
  tags: z.array(z.string().trim().min(1).max(30)).max(12),
  nodes: z.array(z.object({ id: z.uuid(), kind: z.enum(["note", "entity", "evidence"]), entity_id: z.string().nullish(), fact_id: z.string().nullish(), text: z.string().max(2000), x: z.number(), y: z.number() })).max(300),
  edges: z.array(z.object({ id: z.uuid(), from: z.uuid(), to: z.uuid(), label: z.string().max(120) })).max(600),
}).partial();

export const PATCH = route(Body, async (b, { params }) => {
  const { user, ctx, prefs } = await writerContext();
  const id = z.uuid().parse(params.id);
  await asReader(ctx, async (tx) => {
    const [t] = await tx`select title, body, status, written_at_chapter, updated_at from theories where id = ${id} and written_at_chapter <= reader.chapter_limit()`;
    if (!t) throw new HttpError(404, "Theory not found.");
    const text = { title: b.title ?? t.title, body: b.body ?? t.body, status: b.status ?? t.status };
    if (text.title !== t.title || text.body !== t.body || text.status !== t.status) {
      // Autosaves within ten minutes share one revision; a status change always gets its own.
      const [last] = await tx`select at > now() - interval '10 minutes' as fresh, status from theory_revisions where theory_id = ${id} order by id desc limit 1`;
      if (!last?.fresh || text.status !== t.status)
        await tx`insert into theory_revisions (theory_id, user_id, title, body, status, written_at_chapter) values (${id}, ${user.id}, ${t.title}, ${t.body}, ${t.status}, ${t.written_at_chapter})`;
    }
    await tx`update theories set title = ${text.title}, body = ${text.body}, status = ${text.status}, tags = coalesce(${b.tags ?? null}, tags),
      written_at_chapter = greatest(written_at_chapter, ${prefs.current_chapter}), updated_at = now() where id = ${id}`;
    if (b.nodes) {
      await tx`delete from theory_nodes where theory_id = ${id}`;
      for (const n of b.nodes) {
        if (n.entity_id && !(await tx`select 1 from reader.entities where id = ${n.entity_id}`).length) continue;
        if (n.fact_id && !(await tx`select 1 from reader.facts where id = ${n.fact_id}`).length) continue;
        await tx`insert into theory_nodes (id, theory_id, user_id, kind, entity_id, fact_id, text, x, y)
          values (${n.id}, ${id}, ${user.id}, ${n.kind}, ${n.entity_id ?? null}, ${n.fact_id ?? null}, ${n.text}, ${n.x}, ${n.y})`;
      }
      const ids = new Set(b.nodes.map((n) => n.id));
      for (const e of b.edges ?? [])
        if (ids.has(e.from) && ids.has(e.to))
          await tx`insert into theory_edges (id, theory_id, user_id, from_node, to_node, label) values (${e.id}, ${id}, ${user.id}, ${e.from}, ${e.to}, ${e.label})`;
    }
  });
});
export const DELETE = route(null, async (_, { params }) => {
  const { ctx } = await writerContext();
  await asReader(ctx, (tx) => tx`delete from theories where id = ${z.uuid().parse(params.id)}`);
});
