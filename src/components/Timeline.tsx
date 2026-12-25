"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Kind } from "@/lib/kinds";
import { EntityLink, Info } from "./bits";

interface Ev { id: string; slug: string; name: string; summary: string | null; revealed_at: number; info: string; lane: string; chapter_start: number | null; chapter_end: number | null; chrono_order: string | null; chrono_label: string | null; chrono_certainty: string; links: { id: string; slug: string; name: string; kind: Kind; label: string }[] }
interface Arc { id: string; position: number; title: string; chapter_start: number; chapter_end: number | null }
interface Step { id: string; label: string; value: string; revealed_at: number; name: string; slug: string }
const LANES: [string, string, string][] = [["story", "Main story", "#bcc4d4"], ["nightmare", "Nightmares", "#8274b8"], ["faction", "Factions", "#b39a68"], ["world", "World history", "#7f9c9a"]];

export function Timeline({ events, arcs, steps }: { events: Ev[]; arcs: Arc[]; steps: Step[] }) {
  const [order, setOrder] = useState<"narrative" | "chronological">("narrative"), [lanes, setLanes] = useState<string[]>([]), [who, setWho] = useState(""), [where, setWhere] = useState(""), [detail, setDetail] = useState(1), [open, setOpen] = useState<string[]>([]);
  const pickable = (k: Kind) => [...new Map(events.flatMap((e) => e.links.filter((l) => l.kind === k)).map((l) => [l.slug, l.name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const people = useMemo(() => pickable("character"), [events]), places = useMemo(() => pickable("location"), [events]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = events.filter((e) => (!lanes.length || lanes.includes(e.lane)) && (!who || e.links.some((l) => l.slug === who)) && (!where || e.links.some((l) => l.slug === where)));
  const placed = shown.filter((e) => e.chrono_order !== null).sort((a, b) => Number(a.chrono_order) - Number(b.chrono_order)), unplaced = shown.filter((e) => e.chrono_order === null);
  const color = (l: string) => LANES.find((x) => x[0] === l)?.[2] ?? "#9699a5";
  const promotions = who ? steps.filter((s) => s.slug === who) : [];

  const card = (e: Ev) => { const full = detail === 2 || open.includes(e.id); return (
    <li key={e.id} className={`relative pl-8 ${detail ? "pb-6" : "pb-1.5"}`}>
      <span className="absolute left-0 top-2 h-3 w-3 rounded-full border-2" style={{ borderColor: color(e.lane), background: full ? color(e.lane) : "var(--abyss)" }} />
      {detail === 0 ? <p className="text-sm"><span className="mr-3 inline-block w-16 tabular-nums text-mute">{order === "narrative" ? `ch. ${e.chapter_start ?? e.revealed_at}` : ""}</span><Link href={`/archive/${e.slug}`} className="hover:underline">{e.name}</Link></p> : (
        <div className="panel lit max-w-3xl p-5" style={{ "--accent": color(e.lane) } as React.CSSProperties}>
          <p className="text-xs tabular-nums text-mute">{order === "narrative" ? `Chapter ${e.chapter_start ?? e.revealed_at}${e.chapter_end && e.chapter_end !== e.chapter_start ? `–${e.chapter_end}` : ""}` : (e.chrono_label ?? "Date not given")}{order === "chronological" && e.chrono_certainty === "relative" && ", order inferred from the text"}</p>
          <h3 className="mt-1 font-serif text-2xl leading-tight"><button className="text-left" aria-expanded={full} onClick={() => setOpen(open.includes(e.id) ? open.filter((x) => x !== e.id) : [...open, e.id])}>{e.name}</button> <Info info={e.info} /></h3>
          <p className={`mt-2 text-sm text-mute ${full ? "" : "line-clamp-2"}`}>{e.summary}</p>
          {full && <div className="mt-3 border-t border-line pt-2"><div className="flex flex-wrap gap-x-5">{e.links.map((l) => <EntityLink key={l.id + l.label} {...l} />)}</div><Link href={`/archive/${e.slug}`} className="link mt-2 inline-block text-sm">Open entry</Link></div>}
        </div>)}
    </li>); };

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-line p-0.5" role="group" aria-label="Order"><button className="tab" aria-pressed={order === "narrative"} onClick={() => setOrder("narrative")}>As told</button><button className="tab" aria-pressed={order === "chronological"} onClick={() => setOrder("chronological")}>As it happened</button></div>
        <div className="flex rounded-xl border border-line p-0.5" role="group" aria-label="Zoom">{["Names", "Summaries", "Everything"].map((l, i) => <button key={l} className="tab" aria-pressed={detail === i} onClick={() => setDetail(i)}>{l}</button>)}</div>
        {LANES.filter(([l]) => events.some((e) => e.lane === l)).map(([l, label, c]) => <button key={l} className="chip !min-h-10" aria-pressed={lanes.includes(l)} onClick={() => setLanes(lanes.includes(l) ? lanes.filter((x) => x !== l) : [...lanes, l])}><span className="h-2 w-2 rounded-full" style={{ background: c }} />{label}</button>)}
        {people.length > 0 && <select aria-label="Character" className="field !w-auto max-w-48" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Any character</option>{people.map(([s, n]) => <option key={s} value={s}>{n}</option>)}</select>}
        {places.length > 0 && <select aria-label="Place" className="field !w-auto max-w-48" value={where} onChange={(e) => setWhere(e.target.value)}><option value="">Any place</option>{places.map(([s, n]) => <option key={s} value={s}>{n}</option>)}</select>}
      </div>
      {promotions.length > 0 && <p className="panel mb-6 max-w-3xl px-5 py-3 text-sm"><span className="text-mute">Progression: </span>{promotions.map((s) => `${s.value} (ch. ${s.revealed_at})`).join(", ")}</p>}
      {!shown.length && <p className="text-mute">No events match these filters.</p>}
      {order === "narrative" ? arcs.map((a) => { const list = shown.filter((e) => { const c = e.chapter_start ?? e.revealed_at; return c >= a.chapter_start && (!a.chapter_end || c <= a.chapter_end); }); return list.length ? (
        <section key={a.id} className="mb-6 grid gap-x-10 lg:grid-cols-[14rem_1fr]"><div className="lg:sticky lg:top-24 lg:self-start"><h2 className="font-serif text-3xl leading-tight">{a.title}</h2><p className="mb-4 mt-1 text-sm text-mute">Volume {a.position}, from chapter {a.chapter_start}</p></div>
          <ol className="relative before:absolute before:bottom-0 before:left-[5px] before:top-2 before:w-px before:bg-line">{list.map(card)}</ol></section>) : null; })
        : <>{placed.length > 0 && <ol className="relative before:absolute before:bottom-0 before:left-[5px] before:top-2 before:w-px before:bg-line">{placed.map(card)}</ol>}
          {unplaced.length > 0 && <section className="mt-8"><h2 className="font-serif text-2xl">Order not established</h2><p className="mb-4 mt-1 text-sm text-mute">The archive has no reliable position for these, so none is claimed.</p><ol>{unplaced.map(card)}</ol></section>}</>}
    </>
  );
}
