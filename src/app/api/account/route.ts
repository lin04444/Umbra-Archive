import { z } from "zod";
import { HttpError, rateLimit, route } from "@/lib/api";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { endSession, getSession } from "@/lib/session";

const TABLES = ["preferences", "reading_sessions", "chapter_marks", "notes", "favorites", "recent_views", "theories", "theory_nodes", "theory_edges",
  "theory_revisions", "quiz_attempts", "conversations", "messages", "posts", "comments", "reactions", "post_bookmarks", "user_blocks"];
const need = async () => {
  const { user } = await getSession();
  if (!user) throw new HttpError(401, "There is no account or guest profile to act on.");
  return user;
};

export const GET = route(null, async () => {
  const user = await need();
  const out: Record<string, unknown> = { exported_at: new Date().toISOString() };
  [out.account] = await sql`select id, email, display_name, bio, role, is_guest, created_at from users where id = ${user.id}`;
  for (const t of TABLES) out[t] = await sql`select * from ${sql(t)} where user_id = ${user.id}`;
  return new Response(JSON.stringify(out, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="umbra-export.json"' } });
});

export const PATCH = route(z.object({
  display_name: z.string().trim().min(1).max(40).optional(), bio: z.string().max(300).optional(),
  current_password: z.string().max(200).optional(), new_password: z.string().min(10).max(200).optional(),
}), async ({ current_password, new_password, ...fields }) => {
  const user = await need();
  if (Object.keys(fields).length) await sql`update users set ${sql(fields)} where id = ${user.id}`;
  if (new_password) {
    if (user.is_guest) throw new HttpError(400, "Create an account first.");
    await rateLimit("password", 8, 900, user.id);
    const [{ password_hash }] = await sql`select password_hash from users where id = ${user.id}`;
    if (password_hash && !(await verifyPassword(current_password ?? "", password_hash))) throw new HttpError(401, "Current password is incorrect.");
    await sql`update users set password_hash = ${await hashPassword(new_password)} where id = ${user.id}`;
  }
});

export const DELETE = route(z.object({ confirm: z.literal("DELETE"), password: z.string().max(200).optional() }), async ({ password }) => {
  const user = await need();
  if (user.has_password) {
    await rateLimit("password", 8, 900, user.id);
    const [{ password_hash }] = await sql`select password_hash from users where id = ${user.id}`;
    if (!(await verifyPassword(password ?? "", password_hash))) throw new HttpError(401, "Password is incorrect.");
  }
  await sql`delete from users where id = ${user.id}`;
  await endSession();
});
