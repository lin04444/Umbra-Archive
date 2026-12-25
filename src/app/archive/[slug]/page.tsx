import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FavoriteButton } from "@/components/Directory";
import { Info, Portrait } from "@/components/bits";
import { Notes } from "@/components/Notes";
import { Sealed } from "@/components/Sealed";
import { entityHead, entityProfile, type Connection, type State } from "@/lib/archive";
import { KIND_INFO, SECTION_LABEL } from "@/lib/kinds";
import { load } from "@/lib/load";

const profile = cache((slug: string) => load(async (tx, s) => {
  const e = await entityHead(tx, slug);
  if (!e) return null;
  if (s.user) await tx`insert into recent_views (user_id, entity_id) values (${s.user.id}, ${e.id}) on conflict (user_id, entity_id) do update set at = now()`;
  return { e, ...(await entityProfile(tx, e)) };
}));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  // Undiscovered and nonexistent entries share one title.
  const { data } = await profile((await params).slug);
  return data ? { title: data.e.name, description: data.e.summary ?? undefined, robots: { index: false } } : { title: "Not in your archive" };
}

const ORDER = ["biography", "appearance", "description", "history", "origin", "aspect", "ability", "capability", "attribute", "flaw", "soul", "mechanic", "leadership", "influence", "habitat", "encounter", "ownership", "significance"];
const FAMILY: [string, string][] = [["personal", "Relationships"], ["membership", "Affiliations"], ["ownership", "Ownership ties"], ["power", "Powers"], ["event", "Events"], ["place", "Places"], ["other", "Related entries"]];

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { data, ctx } = await profile((await params).slug);
  if (!data) notFound();
  const { e, facts, states, names, connections, sources, sealed, notes, event } = data;
  const info = KIND_INFO[e.kind];
  const latest = [...Map.groupBy(states, (s) => s.key).values()].map((v) => { const live = v.filter((s) => s.superseded_at === null); return v[0].multi ? live : live.slice(-1); }).filter((v) => v.length);
  const progressions = [...Map.groupBy(states.filter((s) => !s.multi), (s) => s.key).values()].filter((v) => new Set(v.map((s) => s.value)).size > 1);
  const overview = facts.filter((f) => f.section === "overview" && f.body !== e.summary);
  const sections = ORDER.map((s) => [s, facts.filter((f) => f.section === s)] as const).filter(([, f]) => f.length);
  const families = FAMILY.map(([k, label]) => [k, label, connections.filter((c) => c.family === k)] as const).filter(([, , c]) => c.length);
  const used = new Set([e.source_id, ...facts.map((f) => f.source_id), ...states.map((s) => s.source_id)] as string[]);
  const refs = [...new Set([e.revealed_at, ...facts.map((f) => f.revealed_at), ...states.map((s) => s.revealed_at)])].sort((a, b) => a - b);
  const others = names.filter((n) => n.name !== e.name);
  const toc = [...(overview.length ? [["overview", "Overview"]] : []), ...sections.map(([s]) => [s, SECTION_LABEL[s]]), ...(progressions.length ? [["progression", "Progression"]] : []), ...families.map(([k, l]) => [`rel-${k}`, l]), ["notes", "Your notes"]];

  return (
    <article>
      <header className="relative -mx-4 -mt-24 overflow-hidden px-4 pt-32 sm:-mx-6 sm:px-6">
        <div className="pointer-events-none absolute inset-0 opacity-[0.13] [mask-image:linear-gradient(90deg,transparent_30%,black,transparent)]"><Portrait e={e} className="absolute -right-10 -top-24 h-[150%] w-[60%]" /></div>
        <div className="relative grid gap-8 pb-10 md:grid-cols-[14rem_1fr] md:items-end">
          <Portrait e={e} className="panel hidden aspect-[4/5] w-full md:block" />
          <div>
            <p className="text-sm text-mute"><Link href={info.section} className="link">{info.many}</Link></p>
            <div className="mt-2 flex items-start gap-3"><h1 className="display text-[clamp(2.8rem,7vw,5.5rem)]">{e.name}</h1><div className="pt-4"><FavoriteButton e={e} /></div></div>
            {others.length > 0 && <div className="mt-2 text-mute">{others.slice(0, 7).map((n) => n.name_type === "true_name" ? `True Name: ${n.name}` : n.name).join(", ")}{others.length > 7 && <details className="inline"><summary className="link ml-2 inline cursor-pointer text-sm">{others.length - 7} more names</summary> {others.slice(7).map((n) => n.name).join(", ")}</details>}</div>}
            {e.summary && <p className="mt-5 max-w-[60ch] text-lg leading-relaxed">{e.summary}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2"><Info info={e.info} />{e.dataset === "demo" && <span className="chip !border-gold/50 !text-gold">Demonstration record</span>}<Link href={`/graph?focus=${e.slug}`} className="btn !min-h-9">Show in graph</Link>{e.kind === "location" && <Link href={`/world?at=${e.slug}`} className="btn !min-h-9">Show on map</Link>}<Link href={`/compare?of=${e.slug}`} className="btn btn-ghost !min-h-9">Compare</Link></div>
          </div>
        </div>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <nav aria-label="On this page" className="mb-8 flex gap-1 overflow-x-auto border-b border-line pb-2">{toc.map(([id, l]) => <a key={id} href={`#${id}`} className="tab whitespace-nowrap">{l}</a>)}</nav>
          <div className="space-y-12">
            {[["overview", overview] as const, ...sections].filter(([, f]) => f.length).map(([s, list]) => (
              <section key={s} id={s} className="scroll-mt-24">
                <h2 className="font-serif text-3xl">{SECTION_LABEL[s]}</h2>
                <div className="mt-4 space-y-5">{list.map((f) => (
                  <div key={f.id} className={`grid gap-x-6 gap-y-1 sm:grid-cols-[4.5rem_1fr] ${f.superseded_at ? "opacity-65" : ""}`}>
                    <p className="pt-1 text-xs tabular-nums text-mute" title={f.basis === "cited" ? "Chapter cited by the source" : "Set conservatively from the volume"}>ch. {f.revealed_at}{f.superseded_at ? `–${f.superseded_at}` : ""}</p>
                    <div className="prose-lore">{f.title && <h3 className="font-medium text-ink">{f.title}</h3>}<p>{f.body}</p><Info info={f.info} /></div>
                  </div>))}</div>
              </section>
            ))}
            {progressions.length > 0 && <section id="progression" className="scroll-mt-24"><h2 className="font-serif text-3xl">Progression</h2><div className="mt-5 space-y-7">{progressions.map((p) => <Progression key={p[0].key} steps={p} />)}</div></section>}
            {families.map(([k, label, list]) => <section key={k} id={`rel-${k}`} className="scroll-mt-24"><h2 className="font-serif text-3xl">{label}</h2><Links list={list} /></section>)}
            {sealed.length > 0 && <section><h2 className="font-serif text-3xl">Beyond your chapter</h2><p className="mb-4 mt-1 text-sm text-mute">Each of these spoils something.</p><div className="grid gap-2 sm:grid-cols-2">{sealed.map((s) => <Sealed key={s.id} id={s.id} chapter={s.revealed_at} label={SECTION_LABEL[s.section] ?? s.section.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())} />)}</div></section>}
            <section id="notes" className="scroll-mt-24"><h2 className="font-serif text-3xl">Your notes</h2><Notes entity={e.id} notes={notes.map((n) => ({ id: n.id, body: n.body }))} /></section>
          </div>
        </div>
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          {(latest.length > 0 || event) && <dl className="panel divide-y divide-line px-5 text-sm">
            {latest.map((v) => <div key={v[0].key} className="grid grid-cols-[6.5rem_1fr] gap-3 py-3"><dt className="text-mute">{v[0].label}</dt><dd>{v.map((s) => <span key={s.id} className="block">{s.value}</span>)}</dd></div>)}
            {event?.chapter_start && <div className="grid grid-cols-[6.5rem_1fr] gap-3 py-3"><dt className="text-mute">Chapters</dt><dd>{event.chapter_start}{event.chapter_end && event.chapter_end !== event.chapter_start ? `–${event.chapter_end}` : ""}</dd></div>}
            {event?.chrono_label && <div className="grid grid-cols-[6.5rem_1fr] gap-3 py-3"><dt className="text-mute">When</dt><dd>{event.chrono_label}</dd></div>}
          </dl>}
          <details className="panel px-5 py-4 text-sm"><summary>Chapter references</summary><p className="mt-3 flex flex-wrap gap-1.5">{refs.map((r) => <Link key={r} href={`/chapters?at=${r}`} className="chip tabular-nums hover:text-ink">{r}</Link>)}</p></details>
          <details className="panel px-5 py-4 text-sm"><summary>Sources</summary><ul className="mt-3 space-y-3 text-mute">{sources.filter((s) => used.has(s.id)).map((s) => <li key={s.id}>{s.url ? <a className="link" href={s.url} rel="noreferrer noopener" target="_blank">{s.title}</a> : s.title}<span className="block text-xs">{s.license}</span></li>)}</ul></details>
          <p className="px-1 text-xs text-mute">Shown as known at {ctx.mode === "full" ? "full access" : `chapter ${ctx.limit}`}.</p>
        </aside>
      </div>
    </article>
  );
}

function Progression({ steps }: { steps: State[] }) {
  return (
    <div><h3 className="text-sm text-mute">{steps[0].label}</h3>
      <ol className="mt-3 flex overflow-x-auto pb-2">{steps.map((s, i) => (
        <li key={s.id} className="relative min-w-36 flex-1 pr-4 pt-5"><span className={`absolute left-0 top-0 h-2.5 w-2.5 rounded-full border border-silver ${i === steps.length - 1 ? "bg-silver" : "bg-ground"}`} />{i < steps.length - 1 && <span className="absolute left-3.5 right-1 top-[0.28rem] h-px bg-line" />}
          <span className="block font-serif text-xl leading-tight">{s.value}</span><span className="text-xs tabular-nums text-mute">from ch. {s.revealed_at}</span></li>))}</ol></div>
  );
}
function Links({ list }: { list: Connection[] }) {
  return (
    <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">{list.map((c) => (
      <li key={c.id} className={`border-b border-line py-3 ${c.superseded_at ? "opacity-65" : ""}`}>
        <div className="flex items-baseline justify-between gap-3"><Link href={`/archive/${c.slug}`} className="font-serif text-lg hover:underline underline-offset-4">{c.name}</Link><span className="text-right text-xs text-mute">{c.label}{c.superseded_at ? `, until ch. ${c.superseded_at}` : ""}</span></div>
        {c.note && <p className="mt-0.5 text-sm text-mute">{c.note}</p>}<Info info={c.info} />
      </li>))}</ul>
  );
}
