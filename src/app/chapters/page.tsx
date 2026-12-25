import type { Metadata } from "next";
import Link from "next/link";
import { ChapterActions } from "@/components/ChapterActions";
import { Empty, EntityLink, PageHead } from "@/components/bits";
import { Notes } from "@/components/Notes";
import { listArcs } from "@/lib/archive";
import type { Kind } from "@/lib/kinds";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Chapter Navigator" };

export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string }> }) {
  const want = Number((await searchParams).at);
  const { data, ctx, prefs } = await load(async (tx, s) => {
    const arcs = await listArcs(tx), at = Math.max(1, Math.min(Number.isInteger(want) && want > 0 ? want : s.prefs.current_chapter, s.ctx.limit)), arc = arcs.findLast((a) => a.chapter_start <= at);
    const from = arc?.chapter_start ?? 1, [{ last }] = await tx`select coalesce(max(number), 1)::int as last from reader.chapters`, to = Math.min(arc?.chapter_end ?? s.ctx.limit, s.ctx.limit, Math.max(last, at));
    return {
      arcs, at, arc, from, to, chapter: (await tx`select * from reader.chapters where number = ${at}`)[0],
      dense: new Map((await tx<{ c: number; n: number }[]>`select revealed_at as c, count(*)::int as n from (select revealed_at from reader.facts union all select revealed_at from reader.entities union all select revealed_at from reader.states) x where revealed_at between ${from} and ${to} group by 1`).map((r) => [r.c, r.n])),
      marks: new Map((await tx`select chapter, read_at, bookmarked from chapter_marks where chapter between ${from} and ${to}`).map((m) => [m.chapter as number, m])),
      noted: new Set((await tx`select distinct chapter from notes where chapter between ${from} and ${to}`).map((n) => n.chapter as number)),
      debut: await tx<{ id: string; slug: string; name: string; kind: Kind }[]>`select id, slug, name, kind from reader.entities where revealed_at = ${at} order by kind, name`,
      learned: await tx<{ id: string; slug: string; name: string; kind: Kind; body: string }[]>`select f.id, e.slug, e.name, e.kind, f.body from reader.facts f join reader.entities e on e.id = f.entity_id where f.revealed_at = ${at} and e.revealed_at < ${at} order by e.name`,
      changed: await tx<{ id: string; slug: string; name: string; label: string; value: string }[]>`select s.id, e.slug, e.name, s.label, s.value from reader.states s join reader.entities e on e.id = s.entity_id where s.revealed_at = ${at} and e.revealed_at < ${at}`,
      events: await tx<{ id: string; slug: string; name: string; summary: string | null }[]>`select id, slug, name, summary from reader.events where ${at} between chapter_start and coalesce(chapter_end, chapter_start)`,
      notes: await tx<{ id: string; body: string }[]>`select id, body from notes where chapter = ${at} and written_at_chapter <= reader.chapter_limit()`,
    };
  });
  const { at, arc } = data, mark = data.marks.get(at), read = at <= prefs.current_chapter || !!mark?.read_at, empty = !data.debut.length && !data.learned.length && !data.changed.length && !data.events.length;
  return (
    <>
      <PageHead title="Chapter Navigator">What the archive ties to each chapter. The novel itself is not here: read it at an official source.</PageHead>
      <nav aria-label="Volumes" className="mb-6 flex gap-1 overflow-x-auto border-b border-line pb-2">{data.arcs.map((a) => <Link key={a.id} href={`/chapters?at=${a.chapter_start}`} aria-current={a.id === arc?.id ? "page" : undefined} className="tab whitespace-nowrap">{a.position}. {a.title}</Link>)}</nav>
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr]">
        <section aria-label="Chapters" className="lg:sticky lg:top-24 lg:self-start"><div className="grid max-h-[70vh] grid-cols-[repeat(auto-fill,minmax(2.9rem,1fr))] gap-1 overflow-y-auto p-1">
          {Array.from({ length: Math.max(0, data.to - data.from + 1) }, (_, i) => data.from + i).map((n) => { const m = data.marks.get(n), d = data.dense.get(n) ?? 0; return <Link key={n} href={`/chapters?at=${n}`} scroll={false} prefetch={false} aria-current={n === at || undefined} aria-label={`Chapter ${n}${d ? `, ${d} records` : ""}${m?.bookmarked ? ", bookmarked" : ""}`}
            className={`relative grid h-10 place-items-center rounded-md border text-xs tabular-nums ${n === at ? "border-silver text-ink" : "border-transparent text-mute hover:text-ink"}`} style={{ background: `rgb(130 116 184 / ${d ? Math.min(0.12 + d * 0.05, 0.6) : 0.03})` }}>{n}{(m?.bookmarked || data.noted.has(n)) && <span className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${m?.bookmarked ? "bg-gold" : "bg-silver"}`} />}</Link>; })}</div>
          <p className="mt-3 text-xs text-mute">Darker means fewer records. Gold marks a bookmark, silver a note.</p></section>
        <section><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm text-mute">{arc?.title}</p><h2 className="display text-6xl">Chapter {at}</h2>{data.chapter?.title && <p className="mt-1 font-serif text-2xl text-silver">{data.chapter.title}</p>}</div>
          <div className="flex gap-1 pt-6">{at > 1 && <Link className="btn !min-h-9" href={`/chapters?at=${at - 1}`}>Previous</Link>}{at < data.to || (arc?.chapter_end && arc.chapter_end < ctx.limit) ? <Link className="btn !min-h-9" href={`/chapters?at=${at + 1}`}>Next</Link> : null}</div></div>
          <ChapterActions chapter={at} read={read} current={prefs.current_chapter} bookmarked={!!mark?.bookmarked} />
          {data.chapter?.summary && <p className="prose-lore mt-6">{data.chapter.summary}</p>}
          <div className="mt-8 space-y-8">
            {data.events.map((e) => <div key={e.id} className="border-l-2 border-violet pl-5"><p className="text-xs text-mute">During</p><Link className="font-serif text-2xl hover:underline" href={`/archive/${e.slug}`}>{e.name}</Link><p className="mt-1 text-sm text-mute">{e.summary}</p></div>)}
            {data.debut.length > 0 && <div><h3 className="text-sm text-mute">First appears</h3><div className="mt-1 flex flex-wrap gap-x-5">{data.debut.map((e) => <EntityLink key={e.id} {...e} />)}</div></div>}
            {data.changed.length > 0 && <div><h3 className="text-sm text-mute">Changes</h3><ul className="mt-1 text-sm">{data.changed.map((c) => <li key={c.id} className="py-1"><Link href={`/archive/${c.slug}`} className="link">{c.name}</Link>, {c.label.toLowerCase()}: {c.value}</li>)}</ul></div>}
            {data.learned.length > 0 && <div><h3 className="text-sm text-mute">Learned here</h3><ul className="mt-2 space-y-3">{data.learned.map((l) => <li key={l.id}><EntityLink {...l} /><p className="text-sm text-mute">{l.body}</p></li>)}</ul></div>}
            {empty && <Empty title="No records for this chapter">The archive has no fact tied to exactly this chapter.</Empty>}
            <div><h3 className="font-serif text-2xl">Your notes</h3><Notes chapter={at} notes={[...data.notes]} /></div>
            <p className="text-sm text-mute">Read the novel: <a className="link" href={data.chapter?.official_url ?? "https://www.webnovel.com/book/shadow-slave_22196546206090805"} rel="noreferrer noopener" target="_blank">Webnovel, the official publisher</a></p>
          </div></section>
      </div>
    </>
  );
}
