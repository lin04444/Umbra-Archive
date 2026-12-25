import { z } from "zod";
import { HttpError, rateLimit, route } from "@/lib/api";
import { asReader } from "@/lib/db";
import { getSession } from "@/lib/session";

export const POST = route(z.object({ id: z.string().max(80) }), async ({ id }) => {
  await rateLimit("reveal", 120, 60);
  const { ctx } = await getSession();
  const [r] = await asReader(ctx, (tx) => tx`select * from reader.unseal(${id})`);
  if (!r) throw new HttpError(404, "Nothing to reveal.");
  return r;
});
