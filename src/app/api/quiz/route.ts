import { z } from "zod";
import { HttpError, rateLimit, route } from "@/lib/api";
import { asReader } from "@/lib/db";
import { getSession, writerContext } from "@/lib/session";

export const GET = route(z.object({ category: z.string().optional(), difficulty: z.coerce.number().int().min(0).max(3).default(0), daily: z.string().optional() }), async (q) => {
  const { ctx } = await getSession();
  const today = new Date().toISOString().slice(0, 10);
  const questions = await asReader(ctx, (tx) => q.daily
    ? tx`select id, category, difficulty, prompt, choices from reader.quiz order by md5(id || ${today}) limit 5`
    : tx`select id, category, difficulty, prompt, choices from reader.quiz
         where (${q.category ?? ""} = '' or category = ${q.category ?? ""}) and (${q.difficulty} = 0 or difficulty = ${q.difficulty}) order by random() limit 10`);
  return { questions, today };
});
export const POST = route(z.object({ id: z.string().max(120), choice: z.number().int().min(0).max(5), daily: z.boolean().default(false) }), async (b) => {
  await rateLimit("quiz", 120, 60);
  const { user, ctx } = await writerContext();
  return asReader(ctx, async (tx) => {
    const [r] = await tx`select * from reader.grade(${b.id}, ${b.choice})`;
    if (!r) throw new HttpError(404, "Question not available.");
    await tx`insert into quiz_attempts (user_id, question_id, correct, daily) values (${user.id}, ${b.id}, ${r.correct}, ${b.daily ? new Date() : null})`;
    return r;
  });
});
