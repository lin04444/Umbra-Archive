import { z } from "zod";
import { HttpError, rateLimit, route } from "@/lib/api";
import { verifyPassword } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { signIn } from "@/lib/accounts";

const Body = z.object({ email: z.string().max(254).transform((s) => s.toLowerCase().trim()), password: z.string().max(200) });
export const POST = route(Body, async ({ email, password }) => {
  await rateLimit("login-ip", 30, 900);
  await rateLimit("login", 10, 900, email);
  const [u] = await sql`select id, password_hash, suspended from users where email = ${email}`;
  if (!(await verifyPassword(password, u?.password_hash ?? null))) throw new HttpError(401, "E-mail or password is incorrect.");
  await signIn(u.id);
});
