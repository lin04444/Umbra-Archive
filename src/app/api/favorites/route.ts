import { z } from "zod";
import { HttpError, route } from "@/lib/api";
import { asReader } from "@/lib/db";
import { writerContext } from "@/lib/session";

export const POST = route(z.object({ id: z.string().max(120), on: z.boolean() }), async ({ id, on }) => {
  const { user, ctx } = await writerContext();
  await asReader(ctx, async (tx) => {
    if (!(await tx`select 1 from reader.entities where id = ${id}`).length) throw new HttpError(404, "There is no such entry in your archive.");
    if (on) await tx`insert into favorites (user_id, entity_id) values (${user.id}, ${id}) on conflict do nothing`;
    else await tx`delete from favorites where entity_id = ${id}`;
  });
});
