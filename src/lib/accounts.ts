import { sql } from "./db";
import { ensureUser, endSession, getSession, startSession } from "./session";

/** Moves what a guest saved on this device into the account they sign in to. */
export async function signIn(userId: string) {
  const { user: previous } = await getSession();
  if (previous?.is_guest && previous.id !== userId) {
    await sql.begin(async (tx) => {
      for (const t of ["notes", "theories", "theory_nodes", "theory_edges", "theory_revisions", "reading_sessions", "conversations", "messages", "quiz_attempts"])
        await tx`update ${tx(t)} set user_id = ${userId} where user_id = ${previous.id}`;
      await tx`insert into favorites select ${userId}, entity_id, at from favorites where user_id = ${previous.id} on conflict do nothing`;
      await tx`insert into chapter_marks select ${userId}, chapter, read_at, bookmarked from chapter_marks where user_id = ${previous.id} on conflict do nothing`;
      await tx`delete from users where id = ${previous.id} and is_guest`;
    });
  }
  await endSession();
  await startSession(userId);
}

export async function upgradeGuest(fields: { email: string; password_hash: string | null; display_name: string }) {
  const user = await ensureUser();
  const id = user.is_guest ? user.id : await sql.begin(async (tx) => {
    const [r] = await tx`insert into users default values returning id`;
    await tx`insert into preferences (user_id) values (${r.id})`;
    return r.id as string;
  });
  await sql`update users set ${sql({ ...fields, is_guest: false })} where id = ${id}`;
  // A new token on privilege change prevents session fixation.
  await endSession();
  await startSession(id);
  return id;
}
