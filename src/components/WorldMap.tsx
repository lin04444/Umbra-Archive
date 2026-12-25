"use client";
import { AnimatePresence, motion } from "motion/react";
import { Maximize, Minus, Plus, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Connection, EntityCard, Fact } from "@/lib/archive";
import { api } from "@/lib/client";
import { EntityLink } from "./bits";
import { Sigil } from "./Sigil";

export interface Place { id: string; map: string; x: number; y: number; radius: number | null; layer: string; precision: string; note: string | null; slug: string; name: string; summary: string | null; revealed_at: number; states: Record<string, string> }
const LAYERS: Record<string, [string, string]> = { region: ["Regions", "#7f9c9a"], territory: ["Territories", "#b39a68"], settlement: ["Settlements", "#e0d6bd"], landmark: ["Landmarks", "#bcc4d4"], natural: ["Natural formations", "#7d9a78"], historical: ["Historical sites", "#a894c8"] };
const PRECISION: Record<string, string> = { confirmed: "Position confirmed by the text", approximate: "Approximate position", schematic: "Diagram position only", fan: "Fan interpretation" };
const WORLDS: [string, string][] = [["dream-realm", "Dream Realm"], ["waking-world", "Waking World"]];

/** A soft irregular outline, stable per place. */
function blob(p: Place) {
  let h = 7; for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const n = 14, pts = Array.from({ length: n }, (_, i) => { h = (h * 137 + 41) % 9973; const r = p.radius! * (0.84 + (h / 9973) * 0.3), a = (i * 2 * Math.PI) / n; return [p.x + r * Math.cos(a), p.y + r * 0.78 * Math.sin(a)]; });
  const mid = (a: number[], b: number[]) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  return `M${mid(pts[n - 1], pts[0])}` + pts.map((q, i) => `Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${mid(q, pts[(i + 1) % n])}`).join("") + "Z";
}

/** The part of the diagram that holds the places a reader knows, never smaller than a third of it. */
function frame(places: Place[], map: string) {
  const p = places.filter((x) => x.map === map); if (!p.length) return { x: 0, y: 0, w: 1000 };
  const r = (x: Place) => x.radius ?? 25, x0 = Math.min(...p.map((x) => x.x - r(x))), x1 = Math.max(...p.map((x) => x.x + r(x))), y0 = Math.min(...p.map((x) => x.y - r(x))), y1 = Math.max(...p.map((x) => x.y + r(x)));
  const w = Math.min(1100, Math.max(340, (x1 - x0) * 1.12, ((y1 - y0) * 1.12) / 0.64));
  return { w, x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - (w * 0.64) / 2 };
}

export function WorldMap({ places, ties, start, limit }: { places: Place[]; ties: { a: string; b: string; type: string }[]; start?: string; limit: number }) {
  const first = places.find((p) => p.slug === start);
  const worlds = WORLDS.filter(([w]) => places.some((p) => p.map === w));
  const [world, setWorld] = useState(first?.map ?? worlds[0][0]), [off, setOff] = useState<string[]>([]), [on, setOn] = useState<Place | null>(first ?? null), [q, setQ] = useState(""), [lines, setLines] = useState(true), [asOf, setAsOf] = useState(limit);
  const [view, setView] = useState(first ? { x: first.x - 250, y: first.y - 160, w: 500 } : frame(places, worlds[0][0]));
  const svg = useRef<SVGSVGElement>(null), box = useRef<HTMLDivElement>(null), pointers = useRef(new Map<number, { x: number; y: number }>()), moved = useRef(0);
  const [size, setSize] = useState(1000);
  useEffect(() => { const o = new ResizeObserver(([e]) => setSize(Math.min(e.contentRect.width, e.contentRect.height / 0.64) || 1000)); o.observe(box.current!); return () => o.disconnect(); }, []);
  useEffect(() => setAsOf(limit), [limit]);
  const here = useMemo(() => places.filter((p) => p.map === world && p.revealed_at <= asOf), [places, world, asOf]);
  const shown = here.filter((p) => !off.includes(p.layer)), layers = Object.keys(LAYERS).filter((l) => places.some((p) => p.map === world && p.layer === l));
  const H = 0.64, minSeen = Math.min(...places.filter((p) => p.map === world).map((p) => p.revealed_at));

  const zoom = useCallback((f: number, cx?: number, cy?: number) => setView((v) => { const w = Math.min(1200, Math.max(120, v.w * f)), px = cx ?? v.x + v.w / 2, py = cy ?? v.y + (v.w * H) / 2; return { w, x: px - ((px - v.x) * w) / v.w, y: py - ((py - v.y) * w) / v.w }; }), []);
  const toMap = (e: { clientX: number; clientY: number }) => { const b = svg.current!.getBoundingClientRect(), k = Math.max(view.w / b.width, (view.w * H) / b.height); return { x: view.x + view.w / 2 + (e.clientX - b.left - b.width / 2) * k, y: view.y + (view.w * H) / 2 + (e.clientY - b.top - b.height / 2) * k, k }; };
  useEffect(() => {
    const el = svg.current!; // React's wheel listener is passive, so preventDefault needs a native one.
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey && !document.fullscreenElement && Math.abs(e.deltaY) < 4) return; e.preventDefault(); const b = el.getBoundingClientRect(); setView((v) => { const f = Math.exp(e.deltaY * 0.0014), w = Math.min(1200, Math.max(120, v.w * f)), k = Math.max(v.w / b.width, (v.w * H) / b.height), px = v.x + v.w / 2 + (e.clientX - b.left - b.width / 2) * k, py = v.y + (v.w * H) / 2 + (e.clientY - b.top - b.height / 2) * k; return { w, x: px - ((px - v.x) * w) / v.w, y: py - ((py - v.y) * w) / v.w }; }); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  const focus = (p: Place) => { setWorld(p.map); setOn(p); setOff((o) => o.filter((l) => l !== p.layer)); const w = p.radius ? Math.max(260, p.radius * 3.4) : 420; setView({ w, x: p.x - w / 2, y: p.y - (w * H) / 2 }); };
  const found = q.length > 1 ? places.filter((p) => p.revealed_at <= asOf && p.name.toLowerCase().includes(q.toLowerCase())).slice(0, 7) : [];
  const px = view.w / size; // keeps labels the same size on screen

  // Labels that would cover another label wait until the reader zooms in or selects the place.
  const labelled = new Set<string>(), taken: number[][] = [], big = size < 600 ? 14 : 19, mk = px * (size < 600 ? 3.2 : 5);
  const covered = (b: number[]) => taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  for (const p of shown.filter((p) => p.radius).sort((a, b) => Number(b.id === on?.id) - Number(a.id === on?.id) || b.radius! - a.radius!)) {
    const w = p.name.length * px * big * 0.23, y = p.y - p.radius! * 0.78 + px * big, b = [p.x - w, y - px * big * 0.5, p.x + w, y + px * big * 0.5];
    if (p.id !== on?.id && covered(b)) continue;
    taken.push(b); labelled.add(p.id);
  }
  for (const p of shown.filter((p) => !p.radius).sort((a, b) => Number(b.id === on?.id) - Number(a.id === on?.id) || Number(b.layer === "settlement") - Number(a.layer === "settlement"))) {
    const w = p.name.length * px * 3.4, b = [p.x - w, p.y + px * 12, p.x + w, p.y + px * 28];
    if (p.id !== on?.id && covered(b)) continue;
    taken.push(b); labelled.add(p.id);
  }

  return (
    <div ref={box} className="relative h-[min(74vh,48rem)] min-h-[30rem] overflow-hidden rounded-2xl border border-line bg-abyss">
      <svg ref={svg} viewBox={`${view.x} ${view.y} ${view.w} ${view.w * H}`} className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing" role="group" aria-label={`Map of the ${WORLDS.find((w) => w[0] === world)?.[1]}`}
        onPointerDown={(e) => { pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved.current = 0; }}
        onPointerMove={(e) => {
          const prev = pointers.current.get(e.pointerId); if (!prev) return;
          const { k } = toMap(e), other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
          if (other) { const d = (a: { x: number; y: number }) => Math.hypot(a.x - other.x, a.y - other.y), m = toMap({ clientX: (other.x + e.clientX) / 2, clientY: (other.y + e.clientY) / 2 }); zoom(d(prev) / Math.max(1, d({ x: e.clientX, y: e.clientY })), m.x, m.y); }
          else setView((v) => ({ ...v, x: v.x - (e.clientX - prev.x) * k, y: v.y - (e.clientY - prev.y) * k }));
          moved.current += Math.abs(e.clientX - prev.x) + Math.abs(e.clientY - prev.y); if (moved.current > 6) e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerUp={(e) => pointers.current.delete(e.pointerId)} onPointerCancel={(e) => pointers.current.delete(e.pointerId)}>
        <defs>
          <pattern id="wm-grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="var(--silver)" strokeOpacity="0.055" strokeWidth="0.6" /></pattern>
          <filter id="wm-rough" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="4" /><feDisplacementMap in="SourceGraphic" scale="26" /></filter>
          <radialGradient id="wm-glow"><stop stopColor="var(--violet)" stopOpacity="0.12" /><stop offset="1" stopColor="var(--violet)" stopOpacity="0" /></radialGradient>
        </defs>
        <rect x="-1500" y="-1500" width="4000" height="4000" fill="url(#wm-grid)" /><circle cx="500" cy="320" r="560" fill="url(#wm-glow)" />
        {shown.filter((p) => p.radius).map((p) => { const c = LAYERS[p.layer][1]; return (
          <g key={p.id} role="button" tabIndex={0} aria-label={p.name} aria-pressed={on?.id === p.id} className="cursor-pointer" onClick={() => moved.current < 7 && setOn(p)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOn(p); } }}>
            <path d={blob(p)} fill={c} fillOpacity={on?.id === p.id ? 0.2 : 0.1} stroke={c} strokeOpacity="0.55" strokeWidth={px * 1.3} strokeDasharray={p.precision === "confirmed" ? undefined : `${px * 6} ${px * 5}`} filter="url(#wm-rough)" />
            {labelled.has(p.id) && <text x={p.x} y={p.y - p.radius! * 0.78 + px * big * 1.35} textAnchor="middle" fontSize={px * big} fill={c} style={{ fontFamily: "var(--font-serif)" }}>{p.name}</text>}</g>); })}
        {lines && ties.map((t, i) => { const a = shown.find((p) => p.id === t.a), b = shown.find((p) => p.id === t.b); return a && b && !b.radius && !a.radius ? <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--silver)" strokeOpacity={on && (on.id === a.id || on.id === b.id) ? 0.7 : 0.2} strokeWidth={px} /> : null; })}
        {shown.filter((p) => !p.radius).map((p) => { const c = LAYERS[p.layer][1], sel = on?.id === p.id; return (
          <g key={p.id} role="button" tabIndex={0} aria-label={p.name} aria-pressed={sel} className="cursor-pointer" onClick={() => moved.current < 7 && setOn(p)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOn(p); } }}>
            <circle cx={p.x} cy={p.y} r={px * 20} fill="transparent" />{sel && <circle cx={p.x} cy={p.y} r={px * 14} fill="none" stroke={c} strokeWidth={px} />}
            <rect x={p.x - mk} y={p.y - mk} width={mk * 2} height={mk * 2} transform={`rotate(45 ${p.x} ${p.y})`} fill={sel ? c : "var(--abyss)"} stroke={c} strokeWidth={px * 1.6} />
            {labelled.has(p.id) && <text x={p.x} y={p.y + px * 23} textAnchor="middle" fontSize={px * 12.5} fill="var(--ink)" stroke="var(--abyss)" strokeWidth={px * 3} paintOrder="stroke">{p.name}</text>}</g>); })}
      </svg>
      <div className="glass absolute left-3 top-3 w-[min(17rem,calc(100%-5rem))] rounded-2xl p-3">
        {worlds.length > 1 && <div className="mb-2 flex" role="group" aria-label="World">{worlds.map(([w, l]) => <button key={w} className="tab flex-1" aria-pressed={world === w} onClick={() => { setWorld(w); setOn(null); setView(frame(places, w)); }}>{l}</button>)}</div>}
        <input type="search" className="field" placeholder="Find a place" aria-label="Find a place" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && found[0]) { focus(found[0]); setQ(""); } }} />
        {found.length > 0 && <ul className="mt-1">{found.map((p) => <li key={p.id}><button className="tab w-full text-left" onClick={() => { focus(p); setQ(""); }}>{p.name}</button></li>)}</ul>}
        <details className="mt-2 text-sm" open={false}><summary className="px-1 py-1 text-mute">Layers and history</summary>
          <div className="mt-1">{layers.map((l) => <label key={l} className="flex min-h-8 cursor-pointer items-center gap-2 px-1"><input type="checkbox" className="accent-[var(--violet)]" checked={!off.includes(l)} onChange={() => setOff(off.includes(l) ? off.filter((x) => x !== l) : [...off, l])} /><span className="h-2 w-2 rotate-45" style={{ background: LAYERS[l][1] }} />{LAYERS[l][0]}</label>)}
            <label className="flex min-h-8 cursor-pointer items-center gap-2 px-1"><input type="checkbox" className="accent-[var(--violet)]" checked={lines} onChange={() => setLines(!lines)} />Connections</label>
            {limit > minSeen && <label className="mt-2 block px-1 text-mute">Map as known at chapter {asOf}<input type="range" className="mt-1 w-full accent-[var(--violet)]" min={minSeen} max={limit} value={asOf} onChange={(e) => setAsOf(Number(e.target.value))} /></label>}</div></details>
      </div>
      <div className="glass absolute bottom-3 left-3 flex rounded-xl p-0.5"><button className="icon-btn" aria-label="Zoom in" onClick={() => zoom(0.75)}><Plus size={16} /></button><button className="icon-btn" aria-label="Zoom out" onClick={() => zoom(1.33)}><Minus size={16} /></button><button className="icon-btn" aria-label="Full screen" onClick={() => document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen()}><Maximize size={15} /></button></div>
      <AnimatePresence>{on && <PlacePanel key={on.id} p={on} close={() => setOn(null)} />}</AnimatePresence>
    </div>
  );
}

function PlacePanel({ p, close }: { p: Place; close: () => void }) {
  const [d, setD] = useState<{ facts: Fact[]; connections: Connection[]; entity: EntityCard } | null>(null);
  useEffect(() => { let live = true; api<typeof d>(`entities/${p.slug}`).then((r) => live && setD(r)).catch(() => {}); return () => { live = false; }; }, [p.slug]);
  const group = (k: string[]) => d?.connections.filter((c) => k.includes(c.kind)).slice(0, 10) ?? [];
  return (
    <motion.aside initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} aria-label={p.name} className="glass absolute inset-x-3 bottom-3 max-h-[60%] overflow-y-auto rounded-2xl sm:inset-x-auto sm:right-3 sm:top-3 sm:max-h-none sm:w-[21rem]">
      <button className="icon-btn absolute right-2 top-2 z-10 bg-ground/70" aria-label="Close panel" onClick={close}><X size={16} /></button>
      {d?.entity.image_id ? <img src={`/api/assets/${d.entity.image_id}`} alt={p.name} className="hidden h-36 w-full object-cover sm:block" /> : <Sigil seed={p.slug} kind="location" className="hidden h-36 w-full sm:block" />}
      <div className="p-5"><h2 className="font-serif text-3xl leading-none">{p.name}</h2><p className="mt-1.5 text-xs text-mute">{[p.states.type, p.states.region, `chapter ${p.revealed_at}`].filter(Boolean).join(", ")}</p><p className="mt-3 text-sm">{p.summary}</p>
        {([["Characters", ["character"]], ["Factions", ["faction"]], ["Events", ["event"]], ["Creatures", ["creature"]], ["Places", ["location"]]] as [string, string[]][]).map(([t, k]) => group(k).length > 0 && <div key={t} className="mt-4"><h3 className="text-xs text-mute">{t}</h3><div className="flex flex-wrap gap-x-4">{group(k).map((c) => <EntityLink key={c.id} {...c} label={undefined} />)}</div></div>)}
        <p className="mt-4 border-t border-line pt-3 text-xs text-mute">{PRECISION[p.precision]}{p.note ? `. ${p.note}` : ""}</p><Link href={`/archive/${p.slug}`} className="btn mt-3 w-full">Open the full entry</Link></div>
    </motion.aside>
  );
}
