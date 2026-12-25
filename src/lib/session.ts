import { cache } from "react";
import { cookies } from "next/headers";
import { sql, type ReaderContext, type SpoilerMode } from "./db";
import { contextFor } from "./spoiler";
import { hashToken, newToken } from "./crypto";

export const SESSION_COOKIE = "umbra_session";
export const PREVIEW_COOKIE = "umbra_preview";
const DAYS = 60;

export interface Preferences {
  current_chapter: number; furthest_chapter: number; spoiler_mode: SpoilerMode; keep_unlocked: boolean;
  onboarded: boolean; interests: string[]; tracking: boolean; weekly_goal: number;
  theme: "obsidian" | "eclipse" | "forgotten" | "nightmare"; glass: number; motion: "full" | "reduced" | "off";
  density: "comfortable" | "compact"; font_scale: number; particles: boolean; ambient: boolean; community_visible: boolean;
}
export interface User {
  id: string; email: string | null; display_name: string; bio: string; is_guest: boolean; suspended: boolean;
  role: "reader" | "moderator" | "editor" | "admin"; has_password: boolean;
}
export interface Session { user: User | null; prefs: Preferences; ctx: ReaderContext; preview: number | null }

export const DEFAULTS: Preferences = {
  current_chapter: 1, furthest_chapter: 1, spoiler_mode: "strict", keep_unlocked: false, onboarded: false, interests: [],
  tracking: true, weekly_goal: 0, theme: "obsidian", glass: 60, motion: "full", density: "comfortable", font_scale: 100,
  particles: true, ambient: false, community_visible: false,
};

export const getSession = cache(async (): Promise<Session> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const none: Session = { user: null, prefs: DEFAULTS, ctx: contextFor(null, null), preview: null };
  if (!token) return none;
  const [row] = await sql`
    select u.id, u.email, u.display_name, u.bio, u.is_guest, u.suspended, u.role, u.password_hash is not null as has_password,
           to_jsonb(p) - 'user_id' as prefs
    from sessions s join users u on u.id = s.user_id join preferences p on p.user_id = u.id
    where s.token_hash = ${hashToken(token)} and s.expires_at > now()`;
  if (!row) return none;
  const { prefs, ...user } = row as unknown as User & { prefs: Preferences };
  const wanted = Number(jar.get(PREVIEW_COOKIE)?.value);
  const preview = isEditor(user) && Number.isInteger(wanted) && wanted >= 1 && wanted <= 10_000 ? wanted : null;
  return { user, prefs, ctx: contextFor(user.id, prefs, preview), preview };
});

export const isEditor = (u: User | null) => u?.role === "editor" || u?.role === "admin";
export const isModerator = (u: User | null) => u?.role === "moderator" || u?.role === "admin";

export async function startSession(userId: string) {
  const token = newToken();
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${hashToken(token)}, ${userId}, ${expires})`;
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: (process.env.APP_URL ?? "").startsWith("https:"), path: "/", expires,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await sql`delete from sessions where token_hash = ${hashToken(token)}`;
  jar.delete(SESSION_COOKIE);
  jar.delete(PREVIEW_COOKIE);
}

/** Guests are real rows, so everything they save survives registration. */
export async function ensureUser(): Promise<User> {
  const { user } = await getSession();
  if (user) return user;
  const [created] = await sql.begin(async (tx) => {
    const rows = await tx`insert into users default values
      returning id, email, display_name, bio, is_guest, suspended, role, false as has_password`;
    await tx`insert into preferences (user_id) values (${rows[0].id})`;
    return rows;
  });
  await startSession(created.id);
  return created as unknown as User;
}

/** Context for a mutation, creating the guest row if this is the first write. */
export async function writerContext() {
  const session = await getSession();
  if (session.user) return { ...session, user: session.user };
  const user = await ensureUser();
  return { ...session, user, ctx: { ...session.ctx, userId: user.id } };
}
