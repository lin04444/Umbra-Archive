import { z } from "zod";
import { HttpError, rateLimit, route } from "@/lib/api";
import { aiConfig, complete, type Turn } from "@/lib/ai";
import { asReader } from "@/lib/db";
import { assistantPrompt, retrieve } from "@/lib/retrieval";
import { writerContext } from "@/lib/session";

export const POST = route(z.object({ question: z.string().trim().min(3).max(1000), conversation: z.uuid().nullish() }), async (b) => {
  await rateLimit("assistant", 20, 600);
  const { user, ctx } = await writerContext();
  const passages = await retrieve(ctx, b.question);
  // Without a provider the reader still gets the matching records, labelled as such.
  if (!aiConfig()) return { configured: false, passages };

  const { id, history } = await asReader(ctx, async (tx) => {
    if (b.conversation) {
      const [c] = await tx`select id from conversations where id = ${b.conversation} and chapter_limit <= ${ctx.limit}`;
      if (!c) throw new HttpError(404, "Conversation not found.");
      const past = await tx<Turn[]>`select role, content from messages where conversation_id = ${c.id} order by id desc limit 10`;
      return { id: c.id as string, history: past.reverse() };
    }
    const [c] = await tx`insert into conversations (user_id, title, chapter_limit) values (${user.id}, ${b.question.slice(0, 80)}, ${ctx.limit}) returning id`;
    return { id: c.id as string, history: [] as Turn[] };
  });

  let answer: string;
  if (!passages.length) answer = "The archive holds no record that bears on this question at your current chapter, so I can't answer it.";
  else {
    try { answer = await complete(assistantPrompt(ctx, passages), [...history, { role: "user", content: b.question }]); }
    catch (e) { throw new HttpError(502, (e as Error).message); }
  }
  const cited = passages.filter((p) => answer.includes(`[${p.n}]`));
  await asReader(ctx, async (tx) => {
    await tx`insert into messages (conversation_id, user_id, role, content) values (${id}, ${user.id}, 'user', ${b.question})`;
    await tx`insert into messages (conversation_id, user_id, role, content, citations) values (${id}, ${user.id}, 'assistant', ${answer}, ${tx.json(cited as never)})`;
    await tx`update conversations set chapter_limit = greatest(chapter_limit, ${ctx.limit}) where id = ${id}`;
  });
  return { configured: true, conversation: id, answer, citations: cited };
});
export const DELETE = route(z.object({ id: z.uuid() }), async ({ id }) => {
  const { ctx } = await writerContext();
  await asReader(ctx, (tx) => tx`delete from conversations where id = ${id}`);
});
