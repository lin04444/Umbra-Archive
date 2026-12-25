import { z } from "zod";
import { route } from "@/lib/api";
import { asReader } from "@/lib/db";
import { writerContext } from "@/lib/session";

export const POST = route(z.object({ title: z.string().trim().min(1).max(160) }), async ({ title }) => {
  const { user, ctx, prefs } = await writerContext();
  const [t] = await asReader(ctx, (tx) => tx`insert into theories (user_id, title, written_at_chapter) values (${user.id}, ${title}, ${prefs.current_chapter}) returning id`);
  return t;
});
