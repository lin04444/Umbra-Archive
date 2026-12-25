import { z } from "zod";
import { route } from "@/lib/api";
import { asReader } from "@/lib/db";
import { writerContext } from "@/lib/session";

export const POST = route(z.object({ chapter: z.number().int().min(1).max(10_000), read: z.boolean().optional(), bookmarked: z.boolean().optional() }), async (b) => {
  const { user, ctx } = await writerContext();
  await asReader(ctx, async (tx) => {
    await tx`insert into chapter_marks (user_id, chapter) values (${user.id}, ${b.chapter}) on conflict do nothing`;
    if (b.read !== undefined) await tx`update chapter_marks set read_at = ${b.read ? new Date() : null} where chapter = ${b.chapter}`;
    if (b.bookmarked !== undefined) await tx`update chapter_marks set bookmarked = ${b.bookmarked} where chapter = ${b.chapter}`;
  });
});
