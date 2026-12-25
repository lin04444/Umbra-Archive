import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CommentForm, ItemMenu, Reactions } from "@/components/Community";
import { communityEnabled } from "@/lib/community";
import { load } from "@/lib/load";
import { isModerator } from "@/lib/session";
export const metadata: Metadata = { title: "Discussion" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!communityEnabled() || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data, user, prefs } = await load(async (tx) => {
    const [p] = await tx`select p.*, a.display_name, a.role from posts p join reader.authors a on a.id = p.user_id where p.id = ${id}`;
    if (!p) return null;
    return { p, comments: await tx`select c.*, a.display_name, a.role from comments c join reader.authors a on a.id = c.user_id where c.post_id = ${id} order by c.created_at`,
      reactions: await tx<{ kind: string; n: number; mine: boolean }[]>`select kind, count(*)::int as n, bool_or(user_id = reader.user_id()) as mine from reactions where post_id = ${id} group by kind`, saved: (await tx`select 1 from post_bookmarks where post_id = ${id}`).length > 0 };
  });
  if (!data) notFound();
  const { p } = data, member = !!user && !user.is_guest && !user.suspended, mod = isModerator(user);
  const by = (x: { user_id: string; display_name: string; role: string; chapter: number }) => <><Link className="link" href={`/community/reader/${x.user_id}`}>{x.display_name}</Link>{x.role !== "reader" && ` (${x.role})`}, up to chapter {x.chapter}</>;
  return (
    <div className="mx-auto max-w-3xl pt-4">
      <p className="text-sm text-mute"><Link href="/community" className="link">Community</Link></p>
      <article className="mt-4"><div className="flex items-start justify-between gap-4"><h1 className="display text-5xl">{p.title}</h1>{member && <ItemMenu type="post" id={p.id} author={p.user_id} own={p.user_id === user!.id} mod={mod} />}</div>
        <p className="mt-2 text-sm text-mute">{p.kind === "theory" ? "Theory by " : "By "}{by(p as never)}</p>{p.kind === "theory" && <p className="mt-3 w-fit rounded-lg bg-gold/10 px-3 py-1 text-sm text-gold">Reader theory, not archive lore</p>}
        <p className="prose-lore mt-6 whitespace-pre-wrap break-words">{p.body}</p><Reactions id={p.id} list={[...data.reactions]} saved={data.saved} enabled={member} /></article>
      <section className="mt-10"><h2 className="font-serif text-2xl">Comments</h2><ul className="mt-3 divide-y divide-line">{data.comments.map((c) => <li key={c.id} className="flex gap-3 py-4"><div className="min-w-0 flex-1"><p className="text-xs text-mute">{by(c as never)}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.body}</p></div>{member && <ItemMenu type="comment" id={c.id} author={c.user_id} own={c.user_id === user!.id} mod={mod} />}</li>)}</ul>
        {member ? <CommentForm post={p.id} chapter={Math.max(p.chapter, prefs.current_chapter)} /> : <p className="mt-4 text-sm text-mute"><Link className="link" href="/login">Sign in</Link> to comment.</p>}</section>
    </div>
  );
}
