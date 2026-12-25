import { z } from "zod";
import { HttpError, rateLimit, route } from "@/lib/api";
import { hashPassword, hashToken } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { signIn } from "@/lib/accounts";

export const POST = route(z.object({ token: z.string().min(20).max(100), password: z.string().min(10).max(200) }), async (b) => {
  await rateLimit("reset", 10, 3600);
  const [r] = await sql`delete from password_resets where token_hash = ${hashToken(b.token)} and expires_at > now() returning user_id`;
  if (!r) throw new HttpError(400, "This link is no longer valid. Request a new one.");
  await sql`update users set password_hash = ${await hashPassword(b.password)} where id = ${r.user_id}`;
  await sql`delete from sessions where user_id = ${r.user_id}`;
  await signIn(r.user_id);
});
