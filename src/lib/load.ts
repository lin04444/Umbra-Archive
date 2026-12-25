import { asReader, type Tx } from "./db";
import { getSession, type Session } from "./session";
/** Page loader: the session plus data read under its spoiler limit. */
export async function load<T>(run: (tx: Tx, s: Session) => Promise<T>): Promise<Session & { data: T }> {
  const s = await getSession();
  return { ...s, data: await asReader(s.ctx, (tx) => run(tx, s)) };
}
export const chapterLabel = (s: Pick<Session, "ctx">) => (s.ctx.mode === "full" ? "full access" : `chapter ${s.ctx.limit}`);
