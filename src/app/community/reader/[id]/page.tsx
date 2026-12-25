import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Relate } from "@/components/Community";
import { communityEnabled } from "@/lib/community";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Reader" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!communityEnabled() || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data, user } = await load(async (tx) => ({ a: (await tx`select id, display_name, bio, created_at from reader.profiles where id = ${id}`)[0], name: (await tx`select display_name from reader.authors where id = ${id}`)[0]?.display_name as string | undefined,
    posts: await tx`select id, title, chapter from posts where user_id = ${id} order by created_at desc limit 40`, rel: (await tx`select kind from user_blocks where target_id = ${id}`)[0]?.kind as string | undefined }));
  if (!data.a && !data.name) notFound();
  return <div className="mx-auto max-w-3xl pt-8"><h1 className="display text-6xl">{data.a?.display_name ?? data.name}</h1><p className="mt-3 text-mute">{data.a ? data.a.bio || "No introduction." : "This reader keeps their profile private."}</p>{user && !user.is_guest && user.id !== id && <Relate id={id} now={data.rel ?? "none"} />}
    <h2 className="mt-10 font-serif text-2xl">Discussions you can see</h2><ul className="mt-2">{data.posts.map((p) => <li key={p.id} className="border-b border-line py-3"><Link className="hover:underline" href={`/community/${p.id}`}>{p.title}</Link><span className="ml-2 text-xs text-mute">up to chapter {p.chapter}</span></li>)}</ul>{!data.posts.length && <p className="mt-2 text-sm text-mute">None at your chapter.</p>}</div>;
}
