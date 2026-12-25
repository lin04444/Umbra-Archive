import { z } from "zod";
import { HttpError, route } from "@/lib/api";
import { asReader } from "@/lib/db";
import { writerContext } from "@/lib/session";

export const POST = route(z.object({
  id: z.uuid().optional(), entity_id: z.string().max(120).nullish(), chapter: z.number().int().min(1).max(10_000).nullish(), body: z.string().trim().min(1).max(8000),
}), async (b) => {
  const { user, ctx, prefs } = await writerContext();
  return asReader(ctx, async (tx) => {
    if (b.entity_id && !(await tx`select 1 from reader.entities where id = ${b.entity_id}`).length) throw new HttpError(404, "There is no such entry in your archive.");
    if (b.id) {
      const r = await tx`update notes set body = ${b.body}, updated_at = now(), written_at_chapter = greatest(written_at_chapter, ${prefs.current_chapter}) where id = ${b.id} returning id`;
      if (!r.length) throw new HttpError(404, "Note not found.");
      return { id: b.id };
    }
    const [n] = await tx`insert into notes (user_id, entity_id, chapter, body, written_at_chapter)
      values (${user.id}, ${b.entity_id ?? null}, ${b.chapter ?? null}, ${b.body}, ${prefs.current_chapter}) returning id`;
    return n;
  });
});
export const DELETE = route(z.object({ id: z.uuid() }), async ({ id }) => {
  const { ctx } = await writerContext();
  await asReader(ctx, (tx) => tx`delete from notes where id = ${id}`);
});
