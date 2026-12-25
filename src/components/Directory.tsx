"use client";
import { ArrowLeftRight, LayoutGrid, List, Rows3, Star } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { EntityCard } from "@/lib/archive";
import { api, attempt } from "@/lib/client";
import { KIND_INFO, RANK_ORDER, type Kind } from "@/lib/kinds";
import { Empty, Info, Portrait } from "./bits";
import { SealedEntries } from "./Sealed";

interface Filter { key: string; label: string }
type Mode = "grid" | "list" | "detail";
const CLASS_ORDER = ["Beast", "Monster", "Demon", "Devil", "Tyrant", "Terror", "Titan"];
const TIER_ORDER = ["I", "II", "III", "IV", "V", "VI", "VII"];
const orderOf = (key: string) => (key === "class" ? CLASS_ORDER : key === "tier" ? TIER_ORDER : key.includes("rank") ? RANK_ORDER : null);
const rankIndex = (e: EntityCard, key: string) => { const v = e.states[key]?.[0]; return v ? (orderOf(key) ?? []).indexOf(v) : -1; };
const facts = (e: EntityCard, keys: string[]) => keys.flatMap((k) => e.states[k] ?? []);

export function FavoriteButton({ e }: { e: { id: string; name: string; favorite: boolean } }) {
  const [on, setOn] = useState(e.favorite);
  const toggle = async () => { setOn(!on); if (!(await attempt(() => api("favorites", "POST", { id: e.id, on: !on })))) setOn(on); };
  return <button className="icon-btn relative z-10" aria-pressed={on} aria-label={`${on ? "Remove" : "Save"} ${e.name} ${on ? "from" : "to"} favorites`} onClick={toggle}><Star size={16} className={on ? "fill-gold text-gold" : ""} /></button>;
}

function Card({ e, keys, i, picked, pick }: { e: EntityCard; keys: string[]; i: number; picked: boolean; pick: () => void }) {
  const artifact = e.kind === "memory" || e.kind === "echo";
  return (
    <li className="reveal" style={{ "--i": Math.min(i, 14), contentVisibility: "auto", containIntrinsicSize: "auto 22rem" } as React.CSSProperties}>
      <article className={`panel lit group flex h-full flex-col overflow-hidden ${picked ? "!border-violet" : ""}`} style={{ "--accent": KIND_INFO[e.kind].color } as React.CSSProperties}>
        <div className={`relative overflow-hidden ${artifact ? "aspect-square bg-[radial-gradient(circle_at_50%_55%,rgb(188_196_212/0.09),transparent_62%)]" : "aspect-[4/3] bg-abyss/50"}`}>
          <Portrait e={e} className={`h-full w-full transition-transform duration-700 group-hover:scale-105 ${artifact ? "p-[14%]" : ""}`} />
          <div className="absolute right-1.5 top-1.5 flex"><button className="icon-btn relative z-10" aria-pressed={picked} aria-label={`${picked ? "Remove" : "Add"} ${e.name} ${picked ? "from" : "to"} comparison`} onClick={pick}><ArrowLeftRight size={15} className={picked ? "text-ink" : ""} /></button><FavoriteButton e={e} /></div>
        </div>
        <div className="flex flex-1 flex-col p-4">
          <h2 className="font-serif text-[1.35rem] leading-tight"><Link href={`/archive/${e.slug}`} className="after:absolute after:inset-0 after:content-['']">{e.name}</Link></h2>
          {e.aliases.length > 0 && <p className="mt-0.5 truncate text-xs text-mute">{e.aliases.join(", ")}</p>}
          <p className="mt-2 line-clamp-3 text-sm text-mute">{e.summary}</p>
          <div className="mt-auto flex flex-wrap gap-1.5 pt-3">{facts(e, keys).slice(0, 4).map((v) => <span key={v} className="chip max-w-full truncate">{v}</span>)}<Info info={e.info} /></div>
        </div>
      </article>
    </li>
  );
}

export function Directory({ items, filters, kind, chips, empty, sealed }: { items: EntityCard[]; filters: Filter[]; kind: Kind; chips?: string[]; empty: string; sealed?: { token: string; revealed_at: number }[] }) {
  const [mode, setMode] = useState<Mode>("grid"), [q, setQ] = useState(""), [sel, setSel] = useState<Record<string, string>>({}), [sort, setSort] = useState("name"), [fav, setFav] = useState(false), [picked, setPicked] = useState<string[]>([]);
  const keys = chips ?? filters.map((f) => f.key);
  const options = useMemo(() => Object.fromEntries(filters.map((f) => {
    const order = orderOf(f.key);
    return [f.key, [...new Set(items.flatMap((e) => e.states[f.key] ?? []))].sort((a, b) => (order ? order.indexOf(a) - order.indexOf(b) : a.localeCompare(b)))];
  })), [items, filters]);
  const shown = useMemo(() => {
    const needle = q.toLowerCase();
    const list = items.filter((e) => (!needle || [e.name, ...e.aliases, e.summary ?? ""].some((s) => s.toLowerCase().includes(needle))) && (!fav || e.favorite) && Object.entries(sel).every(([k, v]) => !v || e.states[k]?.includes(v)));
    return list.sort((a, b) => sort === "chapter" ? a.revealed_at - b.revealed_at : sort === "rank" ? rankIndex(b, "rank") - rankIndex(a, "rank") || a.name.localeCompare(b.name) : a.name.localeCompare(b.name));
  }, [items, q, sel, sort, fav]);
  const pick = (slug: string) => setPicked((p) => (p.includes(slug) ? p.filter((x) => x !== slug) : [...p, slug].slice(-3)));
  const usable = filters.filter((f) => (options[f.key]?.length ?? 0) > 1);

  if (!items.length) return <><Empty title="Nothing discovered yet">{empty}</Empty><SealedEntries items={sealed ?? []} /></>;
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Filter ${KIND_INFO[kind].many.toLowerCase()}`} aria-label={`Filter ${KIND_INFO[kind].many}`} className="field !w-full sm:!w-56" />
        {usable.map((f) => (
          <select key={f.key} aria-label={f.label} value={sel[f.key] ?? ""} onChange={(e) => setSel({ ...sel, [f.key]: e.target.value })} className="field !w-auto max-w-44">
            <option value="">{f.label}: any</option>{options[f.key].map((v) => <option key={v}>{v}</option>)}
          </select>
        ))}
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} className="field !w-auto"><option value="name">By name</option><option value="chapter">By first appearance</option>{filters.some((f) => f.key === "rank") && <option value="rank">By rank</option>}</select>
        <button className="chip !min-h-[2.6rem]" aria-pressed={fav} onClick={() => setFav(!fav)}><Star size={13} />Favorites</button>
        <div className="ml-auto flex rounded-xl border border-line p-0.5" role="group" aria-label="Display">
          {([["grid", LayoutGrid, "Grid"], ["list", List, "Compact list"], ["detail", Rows3, "Detailed directory"]] as const).map(([m, I, label]) => <button key={m} className="tab !px-2.5" aria-pressed={mode === m} aria-label={label} onClick={() => setMode(m)}><I size={16} /></button>)}
        </div>
      </div>
      <p className="mb-4 text-sm text-mute" aria-live="polite">{shown.length === items.length ? `${items.length} in your archive` : `${shown.length} of ${items.length} shown`}</p>
      {!shown.length && <Empty title="No match">Change or clear the filters to see more.</Empty>}
      {mode === "grid" && <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13.5rem),1fr))] gap-4">{shown.map((e, i) => <Card key={e.id} e={e} i={i} keys={keys} picked={picked.includes(e.slug)} pick={() => pick(e.slug)} />)}</ul>}
      {mode === "list" && (
        <ul className="columns-[16rem] gap-8">{shown.map((e) => <li key={e.id} className="break-inside-avoid border-b border-line"><Link href={`/archive/${e.slug}`} className="flex min-h-10 items-center justify-between gap-3 text-sm hover:text-silver"><span>{e.name}</span><span className="text-right text-xs text-mute">{facts(e, keys).slice(0, 2).join(", ")}</span></Link></li>)}</ul>
      )}
      {mode === "detail" && (
        <ul className="panel divide-y divide-line overflow-hidden">
          {shown.map((e) => (
            <li key={e.id} className="lit relative flex items-center gap-4 px-4 py-3" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 5.5rem" }}>
              <Portrait e={e} className="h-14 w-14 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1"><Link href={`/archive/${e.slug}`} className="font-serif text-xl after:absolute after:inset-0">{e.name}</Link>{e.aliases.length > 0 && <span className="ml-3 text-xs text-mute">{e.aliases.join(", ")}</span>}<p className="line-clamp-2 text-sm text-mute">{e.summary}</p></div>
              <div className="hidden max-w-[34%] flex-wrap justify-end gap-1.5 md:flex">{facts(e, keys).map((v) => <span key={v} className="chip">{v}</span>)}</div>
              <span className="hidden w-16 text-right text-xs tabular-nums text-mute sm:block">ch. {e.revealed_at}</span>
            </li>
          ))}
        </ul>
      )}
      <SealedEntries items={sealed ?? []} />
      {picked.length > 0 && (
        <div className="glass fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl px-4 py-2.5 text-sm">
          <span>{picked.length === 1 ? "Pick one more to compare" : `${picked.length} chosen`}</span>
          {picked.length > 1 && <Link className="btn btn-main !min-h-9" href={`/compare?of=${picked.join(",")}`}>Compare</Link>}
          <button className="btn btn-ghost !min-h-9" onClick={() => setPicked([])}>Clear</button>
        </div>
      )}
    </>
  );
}
