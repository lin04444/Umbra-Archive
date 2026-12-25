import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/bits";
import { NewTheory } from "@/components/NewTheory";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Theory Board" };
export default async function Page({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const { tag } = await searchParams;
  const { data } = await load(async (tx) => ({
    list: await tx`select t.id, t.title, left(t.body, 260) as body, t.status, t.tags, t.updated_at, (select count(*)::int from theory_nodes n where n.theory_id = t.id) as pieces from theories t where t.written_at_chapter <= reader.chapter_limit() order by t.updated_at desc`,
    later: (await tx`select count(*)::int as n from theories where written_at_chapter > reader.chapter_limit()`)[0].n,
  }));
  const tags = [...new Set(data.list.flatMap((t) => t.tags as string[]))].sort(), shown = data.list.filter((t) => !tag || t.tags.includes(tag));
  return (
    <>
      <PageHead title="Theory Board" aside={<NewTheory />}>A private workspace for what you suspect. Nothing here is archive lore, and nobody sees it unless you post it.</PageHead>
      {tags.length > 0 && <p className="mb-6 flex flex-wrap gap-1.5">{tags.map((t) => <Link key={t} href={t === tag ? "/theories" : `/theories?tag=${encodeURIComponent(t)}`} data-on={t === tag} className="chip min-h-8">{t}</Link>)}</p>}
      {shown.length ? <ul className="grid gap-4 md:grid-cols-2">{shown.map((t) => <li key={t.id} className="panel lit relative p-6"><div className="flex items-start justify-between gap-4"><h2 className="font-serif text-2xl leading-tight"><Link href={`/theories/${t.id}`} className="after:absolute after:inset-0">{t.title}</Link></h2><span className={`chip ${t.status === "confirmed" ? "!text-[#8fb58a]" : t.status === "disproven" ? "!text-[#c98f85]" : "!text-gold"}`}>{t.status}</span></div><p className="mt-2 line-clamp-3 text-sm text-mute">{t.body || "No text yet."}</p><p className="mt-3 text-xs text-mute">{t.pieces} on the canvas{t.tags.length ? `, ${t.tags.join(", ")}` : ""}</p></li>)}</ul> : <Empty title="No theories yet">Start one, then link characters, places and evidence from the archive.</Empty>}
      {data.later > 0 && <p className="mt-6 text-sm text-mute">{data.later} of your theories were written at a later chapter and stay hidden until you reach it again.</p>}
    </>
  );
}
