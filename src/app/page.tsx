import Link from "next/link";
import { BeginForm } from "@/components/BeginForm";
import { HeroScene } from "@/components/HeroScene";
import { EntityLink, Portrait } from "@/components/bits";
import { entitiesByIds, listArcs, listEvents, type EntityCard } from "@/lib/archive";
import { KIND_INFO, type Kind } from "@/lib/kinds";
import { chapterLabel, load } from "@/lib/load";
import { communityEnabled } from "@/lib/community";

export default async function Home() {
  const s = await load(async (tx, s) => {
    const arcs = await listArcs(tx);
    const featuredIds = await tx`select id from reader.entities where summary is not null order by featured desc, md5(id || current_date::text) limit 5`;
    const recentIds = await tx`select r.entity_id from recent_views r join reader.entities e on e.id = r.entity_id order by r.at desc limit 6`;
    // What the reader has just reached.
    const freshIds = await tx`select id from reader.entities where kind in ('character','location','creature','memory','faction') order by revealed_at desc, name limit 7`;
    return {
      arcs, recent: await entitiesByIds(tx, recentIds.map((r) => r.entity_id)), featured: await entitiesByIds(tx, featuredIds.map((r) => r.id)), fresh: await entitiesByIds(tx, freshIds.map((r) => r.id)),
      events: (await listEvents(tx)).filter((e) => e.lane !== "world").slice(-4).reverse(),
      counts: await tx<{ kind: Kind; n: number }[]>`select kind, count(*)::int as n from reader.entities group by kind`,
      stats: (await tx`select (select coalesce(sum(chapter_to - chapter_from), 0)::int from reading_sessions where at > now() - interval '7 days') as week,
        (select count(*)::int from notes where written_at_chapter <= reader.chapter_limit()) as notes, (select count(*)::int from favorites f join reader.entities e on e.id = f.entity_id) as favorites`)[0],
      theories: await tx`select id, title, status from theories where written_at_chapter <= reader.chapter_limit() order by updated_at desc limit 3`,
      posts: communityEnabled() ? await tx`select p.id, p.title, p.chapter, a.display_name from posts p join reader.authors a on a.id = p.user_id order by p.created_at desc limit 3` : [],
      goal: s.prefs.weekly_goal,
    };
  });
  const { data, prefs } = s;
  const arc = data.arcs.at(-1), lead = data.featured[0];
  const count = (k: Kind) => data.counts.find((c) => c.kind === k)?.n ?? 0;
  const known = data.arcs.filter((a) => a.chapter_end), at = s.ctx.mode === "full" ? null : s.ctx.limit;

  return (
    <>
      <section className="relative -mx-4 -mt-24 flex min-h-[min(88vh,50rem)] items-end overflow-hidden px-4 pb-14 pt-36 sm:-mx-6 sm:px-6">
        <HeroScene />
        <div className="relative max-w-2xl">
          {prefs.onboarded ? (
            <>
              <h1 className="display text-[clamp(3rem,8vw,6.5rem)]">{at ? `Chapter ${at}` : "Full access"}</h1>
              <p className="mt-4 max-w-[46ch] text-lg text-silver">{arc && at ? `You are in ${arc.title}, volume ${arc.position}. ` : ""}Your archive holds {data.counts.reduce((a, c) => a + c.n, 0)} entries.</p>
              <div className="mt-7 flex flex-wrap gap-3"><Link href="/return" className="btn btn-main !min-h-12 !px-6">Return to the story</Link><Link href="/journal" className="btn glass !min-h-12 !px-6">Open journal</Link></div>
            </>
          ) : (
            <>
              <h1 className="display text-[clamp(3.6rem,10vw,8rem)]">Every shadow holds a story</h1>
              <p className="mt-5 max-w-[50ch] text-lg text-silver">UMBRA is a companion to the web novel Shadow Slave. Say how far you have read, and the archive shows only what you already know.</p>
              <BeginForm />
            </>
          )}
        </div>
      </section>

      {prefs.onboarded && known.length > 0 && at && (
        <section aria-label="Volumes read" className="-mt-4 mb-16"><ol className="flex gap-1">{data.arcs.map((a) => { const end = a.chapter_end; return <li key={a.id} className="min-w-0 flex-1"><Link href={`/chapters?at=${a.chapter_start}`} className="group block"><span className={`block h-1 rounded-full ${end ? "bg-silver/70" : "bg-violet"}`} /><span className="sr-only text-xs text-mute group-hover:text-ink md:not-sr-only md:!mt-2 md:block md:truncate md:!pr-2">{a.title}</span></Link></li>; })}</ol></section>
      )}

      <div className="grid gap-x-14 gap-y-16 lg:grid-cols-[1.55fr_1fr]">
        {lead && <Feature e={lead} />}
        <section>
          <h2 className="font-serif text-3xl">{prefs.onboarded ? "Newest to you" : "Already in view"}</h2>
          <ul className="mt-3">{data.fresh.map((e) => <li key={e.id} className="border-b border-line"><Link href={`/archive/${e.slug}`} className="group flex min-h-14 items-center gap-4 py-2"><Portrait e={e} className="h-10 w-10 shrink-0 rounded-lg" /><span className="min-w-0"><span className="block group-hover:underline underline-offset-4">{e.name}</span><span className="block truncate text-xs text-mute">{KIND_INFO[e.kind].one}, chapter {e.revealed_at}</span></span></Link></li>)}</ul>
        </section>

        {data.events.length > 0 && <section className="lg:col-span-2">
          <div className="flex items-baseline justify-between"><h2 className="font-serif text-3xl">Where the story stands</h2><Link href="/timeline" className="link text-sm">Full timeline</Link></div>
          <ol className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-[1.5fr_1fr_1fr_1fr]">{data.events.map((e) => <li key={e.id} className="bg-ground p-6"><p className="text-xs tabular-nums text-mute">Chapter {e.chapter_start ?? e.revealed_at}</p><h3 className="mt-1 font-serif text-2xl leading-tight"><Link href={`/archive/${e.slug}`} className="hover:underline underline-offset-4">{e.name}</Link></h3><p className="mt-2 line-clamp-5 text-sm text-mute">{e.summary}</p></li>)}</ol>
        </section>}

        <section>
          <h2 className="font-serif text-3xl">Explore the archive</h2>
          <div className="mt-5 grid grid-cols-2 gap-x-8 sm:grid-cols-3">{([["/characters", "Characters", "character"], ["/world", "Places", "location"], ["/bestiary", "Creatures", "creature"], ["/memories", "Memories", "memory"], ["/echoes", "Echoes", "echo"], ["/factions", "Factions", "faction"]] as const).map(([href, label, k]) => <Link key={href} href={href} className="group border-b border-line py-4"><span className="block font-serif text-4xl tabular-nums" style={{ color: KIND_INFO[k].color }}>{count(k)}</span><span className="text-sm text-mute group-hover:text-ink">{label}</span></Link>)}</div>
        </section>

        <section className="space-y-8">
          {prefs.onboarded && <div><h2 className="font-serif text-3xl">This week</h2><p className="mt-2 text-mute">{data.stats.week} chapters read{data.goal ? ` of ${data.goal}` : ""}, {data.stats.notes} notes, {data.stats.favorites} favorites.</p>{data.goal > 0 && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10" role="meter" aria-label="Weekly goal" aria-valuenow={Math.min(data.stats.week, data.goal)} aria-valuemin={0} aria-valuemax={data.goal}><div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (data.stats.week / data.goal) * 100)}%` }} /></div>}</div>}
          {data.recent.length > 0 && <div><h2 className="font-serif text-2xl">Recently viewed</h2><div className="mt-2 flex flex-wrap gap-x-5">{data.recent.map((e) => <EntityLink key={e.id} {...e} />)}</div></div>}
          {data.theories.length > 0 && <div><h2 className="font-serif text-2xl">Your theories</h2><ul className="mt-2 text-sm">{data.theories.map((t) => <li key={t.id}><Link className="link inline-block py-1" href={`/theories/${t.id}`}>{t.title}</Link> <span className="text-xs text-mute">{t.status}</span></li>)}</ul></div>}
          {data.posts.length > 0 && <div><h2 className="font-serif text-2xl">Discussions</h2><ul className="mt-2 text-sm">{data.posts.map((t) => <li key={t.id}><Link className="link inline-block py-1" href={`/community/${t.id}`}>{t.title}</Link> <span className="text-xs text-mute">ch. {t.chapter}, {t.display_name}</span></li>)}</ul></div>}
          {!prefs.onboarded && <p className="max-w-[48ch] text-mute">You see what a reader knows after {chapterLabel(s)}. Set your progress to open the rest. Nothing beyond it is ever sent to your browser.</p>}
        </section>
      </div>
    </>
  );
}
function Feature({ e }: { e: EntityCard }) {
  return (
    <section className="lit panel relative min-h-[24rem] overflow-hidden" style={{ "--accent": KIND_INFO[e.kind].color } as React.CSSProperties}>
      <Portrait e={e} className="absolute -right-[12%] top-1/2 h-[125%] w-[78%] -translate-y-1/2 opacity-60" />
      <div className="absolute inset-0 bg-gradient-to-r from-ground via-ground/75 to-transparent" />
      <div className="relative flex h-full max-w-md flex-col justify-end p-8 sm:p-10"><p className="text-sm text-mute">From the archive</p><h2 className="display mt-2 text-5xl"><Link href={`/archive/${e.slug}`} className="after:absolute after:inset-0">{e.name}</Link></h2><p className="mt-4 text-silver">{e.summary}</p></div>
    </section>
  );
}
