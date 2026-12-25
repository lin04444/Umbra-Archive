import type { Metadata } from "next";
import Link from "next/link";
import { Empty, EntityLink, PageHead, Portrait } from "@/components/bits";
import { entitiesByIds, listArcs, listEvents, listEntities } from "@/lib/archive";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Return to the Story" };

export default async function Page() {
  const { data, ctx, prefs } = await load(async (tx, s) => {
    const events = await listEvents(tx), at = Math.min(s.ctx.limit, s.prefs.current_chapter);
    const recent = events.filter((e) => e.lane !== "world" && e.revealed_at <= at).slice(-6);
    // People who matter now: tied to recent events, recently developed, or marked as central.
    const people = await tx`select e.id, count(distinct c.id) filter (where c.from_id = any(${recent.map((r) => r.id)}) or c.to_id = any(${recent.map((r) => r.id)})) * 3
        + (select count(*) from reader.facts f where f.entity_id = e.id and f.revealed_at > ${at - 150}) + case when e.featured then 2 else 0 end as weight
      from reader.entities e left join reader.connections c on e.id in (c.from_id, c.to_id) where e.kind = 'character' group by e.id, e.featured order by weight desc, e.id limit 8`;
    const cast = await entitiesByIds(tx, people.map((p) => p.id));
    const latest = await tx<{ entity_id: string; body: string; revealed_at: number }[]>`select distinct on (entity_id) entity_id, body, revealed_at from reader.facts where entity_id = any(${cast.map((c) => c.id)}) and superseded_at is null and section in ('biography','ability','history','soul') and revealed_at <= ${at} order by entity_id, revealed_at desc, position desc`;
    const concepts = (await listEntities(tx, ["concept"])).sort((a, b) => b.revealed_at - a.revealed_at).slice(0, 6);
    return { arcs: await listArcs(tx), recent, cast, latest: new Map(latest.map((l) => [l.entity_id, l])), concepts, notes: await tx`select id, body from notes where written_at_chapter <= reader.chapter_limit() order by updated_at desc limit 3`, at };
  });
  const arc = data.arcs.findLast((a) => a.chapter_start <= data.at);
  return (
    <div className="mx-auto max-w-5xl">
      <PageHead title="Return to the story">{prefs.onboarded ? `What to remember before you continue from chapter ${data.at}.` : "Set your chapter to get a recap that fits."} Written from the archive, never beyond {ctx.mode === "full" ? "your current chapter" : `chapter ${ctx.limit}`}.</PageHead>
      {!data.recent.length && !data.cast.length ? <Empty title="No recap yet">The archive has nothing recorded up to your chapter.</Empty> : <div className="space-y-16">
        {arc && <section className="border-l-2 border-violet pl-6"><p className="text-sm text-mute">You are in volume {arc.position}</p><h2 className="display text-5xl">{arc.title}</h2>{arc.summary && <p className="prose-lore mt-3">{arc.summary}</p>}<p className="mt-2 text-sm text-mute">It began at chapter {arc.chapter_start}{data.at > arc.chapter_start ? `, ${data.at - arc.chapter_start} chapters ago` : ""}.</p></section>}
        {data.recent.length > 0 && <section><h2 className="font-serif text-3xl">What happened</h2><ol className="mt-4">{data.recent.map((e) => <li key={e.id} className="grid gap-x-8 border-t border-line py-5 sm:grid-cols-[6rem_1fr]"><span className="text-sm tabular-nums text-mute">Chapter {e.chapter_start ?? e.revealed_at}</span><div><h3 className="font-serif text-2xl"><Link className="hover:underline underline-offset-4" href={`/archive/${e.slug}`}>{e.name}</Link></h3><p className="prose-lore mt-1">{e.summary}</p></div></li>)}</ol></section>}
        {data.cast.length > 0 && <section><h2 className="font-serif text-3xl">Who to remember</h2><div className="mt-4 grid gap-x-10 md:grid-cols-2">{data.cast.map((e) => { const l = data.latest.get(e.id); return <div key={e.id} className="flex gap-4 border-t border-line py-5"><Portrait e={e} className="h-16 w-16 shrink-0 rounded-xl" /><div><h3 className="font-serif text-xl"><Link className="hover:underline underline-offset-4" href={`/archive/${e.slug}`}>{e.name}</Link>{e.states.rank && <span className="ml-2 font-sans text-xs text-mute">{e.states.rank[0]}</span>}</h3><p className="mt-1 text-sm text-mute">{e.summary}</p>{l && l.body !== e.summary && <p className="mt-2 text-sm"><span className="text-mute">Last known, ch. {l.revealed_at}: </span>{l.body}</p>}</div></div>; })}</div></section>}
        {data.concepts.length > 0 && <section><h2 className="font-serif text-3xl">Terms worth refreshing</h2><dl className="mt-4 grid gap-x-10 md:grid-cols-2">{data.concepts.map((c) => <div key={c.id} className="border-t border-line py-4"><dt><EntityLink {...c} /></dt><dd className="text-sm text-mute">{c.summary}</dd></div>)}</dl></section>}
        {data.notes.length > 0 && <section><h2 className="font-serif text-3xl">What you wrote</h2><ul className="mt-3 space-y-2 text-sm">{data.notes.map((n) => <li key={n.id} className="border-l border-line pl-4 text-mute">{n.body.slice(0, 300)}</li>)}</ul></section>}
      </div>}
    </div>
  );
}
