import { z } from "zod";
import { HttpError, rateLimit, route } from "@/lib/api";
import { hashPassword } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { upgradeGuest } from "@/lib/accounts";

const Body = z.object({
  email: z.email().max(254).transform((s) => s.toLowerCase()),
  password: z.string().min(10, "Use at least 10 characters.").max(200),
  display_name: z.string().trim().min(1).max(40),
});
export const POST = route(Body, async (b) => {
  await rateLimit("register", 8, 3600);
  if ((await sql`select 1 from users where email = ${b.email}`).length) throw new HttpError(409, "An account with this e-mail already exists.");
  await upgradeGuest({ email: b.email, display_name: b.display_name, password_hash: await hashPassword(b.password) });
});
