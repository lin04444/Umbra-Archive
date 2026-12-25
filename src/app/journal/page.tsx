import type { Metadata } from "next";
import Link from "next/link";
import { EntityLink, PageHead } from "@/components/bits";
import { GoalForm } from "@/components/GoalForm";
import { Notes } from "@/components/Notes";
import { ReadingChart } from "@/components/ReadingChart";
import { entitiesByIds, listArcs } from "@/lib/archive";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Reading Journal" };

export default async function Page() {
  const { data, prefs, user } = await load(async (tx, s) => {
    const favs = await tx`select entity_id from favorites`;
    return {
      arcs: await listArcs(tx), favorites: await entitiesByIds(tx, favs.map((f) => f.entity_id)),
      weeks: await tx<{ week: string; chapters: number }[]>`select to_char(w, 'DD Mon') as week, coalesce(sum(r.chapter_to - r.chapter_from), 0)::int as chapters
        from generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '1 week') w left join reading_sessions r on date_trunc('week', r.at) = w group by w order by w`,
      sessions: await tx`select id, chapter_from, chapter_to, minutes, at from reading_sessions where chapter_to <= reader.chapter_limit() order by at desc limit 12`,
      totals: (await tx`select coalesce(sum(chapter_to - chapter_from), 0)::int as chapters, coalesce(sum(minutes), 0)::int as minutes, count(*)::int as sessions, count(distinct at::date)::int as days from reading_sessions`)[0],
      notes: await tx<{ id: string; body: string; slug: string | null; name: string | null; chapter: number | null }[]>`select n.id, n.body, n.chapter, e.slug, e.name from notes n left join reader.entities e on e.id = n.entity_id where n.written_at_chapter <= reader.chapter_limit() order by n.updated_at desc`,
      later: (await tx`select count(*)::int as n from notes where written_at_chapter > reader.chapter_limit()`)[0].n as number,
      marks: await tx<{ chapter: number }[]>`select chapter from chapter_marks where bookmarked and chapter <= reader.chapter_limit() order by chapter`,
      fresh: await entitiesByIds(tx, (await tx`select id from reader.entities order by revealed_at desc, name limit 12`).map((r) => r.id)),
      quiz: (await tx`select count(*)::int as n, count(*) filter (where correct)::int as ok from quiz_attempts`)[0], user: s.user,
    };
  });
  const arc = data.arcs.findLast((a) => a.chapter_start <= prefs.current_chapter), done = arc?.chapter_end ? 1 : null, thisWeek = data.weeks.at(-1)?.chapters ?? 0;
  return (
    <>
      <PageHead title="Reading Journal" aside={<Link href="/return" className="btn btn-main">Return to the story</Link>}>Your progress, notes and saved entries. Only you can see this page.</PageHead>
      <section className="mb-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-[1.4fr_1fr]">
        <div className="bg-ground p-8"><p className="text-mute">Current chapter</p><p className="display text-8xl tabular-nums">{prefs.current_chapter}</p>{arc && <p className="mt-2 text-silver">{arc.title}, volume {arc.position}{done ? "" : ", in progress"}</p>}{prefs.furthest_chapter > prefs.current_chapter && <p className="mt-1 text-sm text-mute">You have read as far as chapter {prefs.furthest_chapter} before.</p>}</div>
        <div className="bg-ground p-8"><h2 className="font-serif text-2xl">Weekly goal</h2><GoalForm goal={prefs.weekly_goal} week={thisWeek} />
          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">{([["Chapters logged", data.totals.chapters], ["Days with reading", data.totals.days], ["Minutes logged", data.totals.minutes], ["Quiz answers right", data.quiz.n ? `${data.quiz.ok} of ${data.quiz.n}` : "None yet"]] as const).map(([k, v]) => <div key={k}><dt className="text-mute">{k}</dt><dd className="font-serif text-2xl tabular-nums">{v}</dd></div>)}</dl></div>
      </section>
      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-12">
          <section><h2 className="font-serif text-3xl">Chapters per week</h2>{prefs.tracking ? data.totals.sessions ? <ReadingChart data={[...data.weeks]} /> : <p className="mt-2 text-mute">Move your chapter forward and each step appears here.</p> : <p className="mt-2 text-mute">Statistics are off. Turn them on in <Link href="/settings" className="link">Settings</Link>.</p>}</section>
          <section><h2 className="font-serif text-3xl">Notes</h2><Notes notes={[...data.notes]} search />{data.later > 0 && <p className="mt-3 text-sm text-mute">{data.later} of your notes were written at a later chapter and stay hidden until you reach it again.</p>}</section>
        </div>
        <div className="space-y-10">
          <section><h2 className="font-serif text-2xl">Recently discovered</h2><div className="mt-2 flex flex-wrap gap-x-5">{data.fresh.map((e) => <EntityLink key={e.id} {...e} label={`ch. ${e.revealed_at}`} />)}</div></section>
          <section><h2 className="font-serif text-2xl">Favorites</h2>{data.favorites.length ? <div className="mt-2 flex flex-wrap gap-x-5">{data.favorites.map((e) => <EntityLink key={e.id} {...e} />)}</div> : <p className="mt-1 text-sm text-mute">Use the star on any entry to keep it here.</p>}</section>
          <section><h2 className="font-serif text-2xl">Bookmarked chapters</h2>{data.marks.length ? <p className="mt-2 flex flex-wrap gap-1.5">{data.marks.map((m) => <Link key={m.chapter} href={`/chapters?at=${m.chapter}`} className="chip min-h-8 tabular-nums hover:text-ink">{m.chapter}</Link>)}</p> : <p className="mt-1 text-sm text-mute">Bookmark chapters in the <Link className="link" href="/chapters">navigator</Link>.</p>}</section>
          {data.sessions.length > 0 && <section><h2 className="font-serif text-2xl">Reading history</h2><ul className="mt-2 text-sm">{data.sessions.map((r) => <li key={r.id} className="flex justify-between border-b border-line py-2"><span>Chapters {r.chapter_from + 1}–{r.chapter_to}{r.minutes ? `, ${r.minutes} min` : ""}</span><time className="text-mute" dateTime={r.at.toISOString()}>{r.at.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</time></li>)}</ul></section>}
          {(!user || user.is_guest) && <p className="text-sm text-mute">This journal lives on this device. <Link className="link" href="/register">Create an account</Link> to keep it everywhere.</p>}
        </div>
      </div>
    </>
  );
}
