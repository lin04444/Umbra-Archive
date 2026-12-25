import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, PageHead } from "@/components/bits";
import { Composer } from "@/components/Community";
import { communityEnabled } from "@/lib/community";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Community" };
export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string; share?: string; saved?: string; chapter?: string }> }) {
  if (!communityEnabled()) notFound();
  const want = await searchParams, kind = ["lore", "theory", "chapter"].includes(want.kind ?? "") ? want.kind! : "", share = want.share && /^[0-9a-f-]{36}$/.test(want.share) ? want.share : null, ch = Number(want.chapter) || 0;
  const { data, user, prefs, ctx } = await load(async (tx) => ({
    posts: await tx`select p.id, p.kind, p.title, left(p.body, 280) as body, p.chapter, p.created_at, a.display_name, p.user_id, (select count(*)::int from comments c where c.post_id = p.id) as comments, (select count(*)::int from reactions r where r.post_id = p.id) as reactions
      from posts p join reader.authors a on a.id = p.user_id where (${kind} = '' or p.kind = ${kind}) and (${ch} = 0 or p.chapter = ${ch}) and (${!want.saved} or exists (select from post_bookmarks b where b.post_id = p.id)) order by p.created_at desc limit 60`,
    draft: share ? (await tx<{ title: string; body: string }[]>`select title, body from theories where id = ${share} and written_at_chapter <= reader.chapter_limit()`)[0] : undefined,
  }));
  const member = !!user && !user.is_guest && !user.suspended;
  return (
    <>
      <PageHead title="Community">You see discussions up to your own chapter. Every post names the chapter it covers. <Link href="/about#community" className="link">Guidelines</Link></PageHead>
      <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <section><nav aria-label="Filter" className="mb-4 flex gap-1 overflow-x-auto">{[["", "All"], ["lore", "Lore"], ["theory", "Theories"], ["chapter", "By chapter"]].map(([k, l]) => <Link key={k} className="tab" aria-current={!want.saved && k === kind ? "page" : undefined} href={k ? `/community?kind=${k}` : "/community"}>{l}</Link>)}{member && <Link className="tab" aria-current={want.saved ? "page" : undefined} href="/community?saved=1">Saved</Link>}</nav>
          {data.posts.length ? <ul className="panel divide-y divide-line">{data.posts.map((p) => <li key={p.id} className="p-5"><h2 className="font-serif text-2xl leading-tight"><Link href={`/community/${p.id}`} className="hover:underline underline-offset-4">{p.title}</Link></h2><p className="mt-1 line-clamp-2 text-sm text-mute">{p.body}</p><p className="mt-2 text-xs text-mute">Up to chapter {p.chapter}, by {p.display_name}, {p.created_at.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}. {p.comments} comments, {p.reactions} reactions</p></li>)}</ul> : <Empty title="No discussions here">{member ? "Start the first one for your chapter." : "Nothing has been posted at or before your chapter."}</Empty>}</section>
        <aside>{member ? <Composer chapter={Math.min(prefs.current_chapter, ctx.limit)} draft={data.draft} /> : <div className="panel p-6"><h2 className="font-serif text-2xl">Join in</h2><p className="mt-1 text-sm text-mute">{user?.suspended ? "This account is suspended from posting." : "Reading is open. Posting needs an account."}</p>{!user?.suspended && <Link href="/register" className="btn btn-main mt-4">Create an account</Link>}</div>}</aside>
      </div>
    </>
  );
}
