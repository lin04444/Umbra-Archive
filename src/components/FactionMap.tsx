"use client";
import Link from "next/link";
import { useState } from "react";
import type { Kind } from "@/lib/kinds";

export interface FactionLink { from_id: string; to_id: string; label: string; type: string; a: string; b: string; ak: Kind; bk: Kind; asl: string; bsl: string }
const TONE: Record<string, string> = { allied_with: "#7f9c9a", opposed_to: "#b07f76" };

export function FactionMap({ factions, links }: { factions: { id: string; slug: string; name: string }[]; links: FactionLink[] }) {
  const between = links.filter((l) => l.ak === "faction" && l.bk === "faction");
  const count = (id: string) => links.filter((l) => l.from_id === id || l.to_id === id).length;
  const ring = factions.filter((f) => count(f.id)).sort((a, b) => count(b.id) - count(a.id)).slice(0, 14);
  const [on, setOn] = useState(ring[0]?.id);
  const current = ring.find((f) => f.id === on);
  if (!current) return null;
  const pos = new Map(ring.map((f, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / ring.length; return [f.id, [Math.round(320 + 160 * Math.cos(a)), Math.round(210 + 145 * Math.sin(a))]]; }));
  const people = links.filter((l) => l.ak === "character" && l.to_id === on);
  const by = (t: string[]) => people.filter((p) => t.includes(p.type));
  const stands = between.filter((l) => l.from_id === on || l.to_id === on);
  const heads = by(["leads", "founded"]);
  const levels = [["Leads", heads], ["Members", by(["member_of"]).filter((m) => !heads.some((l) => l.from_id === m.from_id))], ["Others", people.filter((p) => !["leads", "founded", "member_of"].includes(p.type))]] as const;
  return (
    <section className="panel mb-8 grid lg:grid-cols-[1.25fr_1fr]" aria-label="Faction relationships">
      <svg viewBox="0 0 640 420" className="w-full" role="group" aria-label="Relationship diagram">
        {between.filter((l) => pos.has(l.from_id) && pos.has(l.to_id)).map((l, i) => { const [x1, y1] = pos.get(l.from_id)!, [x2, y2] = pos.get(l.to_id)!, hot = l.from_id === on || l.to_id === on;
          return <path key={i} d={`M${x1} ${y1}Q320 210 ${x2} ${y2}`} fill="none" stroke={TONE[l.type] ?? "#9699a5"} strokeWidth={hot ? 1.8 : 0.8} strokeOpacity={hot ? 0.95 : 0.28} strokeDasharray={l.type === "opposed_to" ? "5 4" : undefined} />; })}
        {ring.map((f) => { const [x, y] = pos.get(f.id)!, sel = f.id === on, side = Math.abs(x - 320) < 30 ? 0 : Math.sign(x - 320);
          return <g key={f.id} role="button" tabIndex={0} aria-pressed={sel} aria-label={f.name} className="cursor-pointer" onClick={() => setOn(f.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOn(f.id); } }}>
            <circle cx={x} cy={y} r="24" fill="transparent" /><circle cx={x} cy={y} r={sel ? 11 : 7} fill={sel ? "var(--gold)" : "var(--raised)"} stroke="var(--gold)" strokeWidth="1.2" />
            <text x={x + side * 18} y={side ? y + 4 : y + (y > 210 ? 28 : -19)} textAnchor={side ? (side > 0 ? "start" : "end") : "middle"} fontSize="12.5" fill={sel ? "var(--ink)" : "var(--mute)"}>{f.name}</text></g>; })}
      </svg>
      <div className="border-t border-line p-5 lg:border-l lg:border-t-0">
        <h2 className="font-serif text-2xl"><Link href={`/archive/${current.slug}`} className="hover:underline underline-offset-4">{current.name}</Link></h2>
        {stands.map((l, i) => <p key={i} className="mt-1 text-sm text-mute">{l.from_id === on ? l.label : `${l.a} — ${l.label.toLowerCase()}`} {l.from_id === on && <Link className="link" href={`/archive/${l.bsl}`}>{l.b}</Link>}</p>)}
        <div className="mt-4 space-y-4">{levels.filter(([, p]) => p.length).map(([t, p]) => (
          <div key={t}><h3 className="text-xs text-mute">{t}</h3><ul className="mt-1.5 flex flex-wrap gap-1.5">{p.slice(0, 24).map((m) => <li key={m.from_id + m.type}><Link href={`/archive/${m.asl}`} className={`chip min-h-8 hover:text-ink ${t === "Leads" ? "!border-gold/50 !text-ink" : ""}`}>{m.a}</Link></li>)}</ul></div>))}
          {!people.length && <p className="text-sm text-mute">No members are recorded at your chapter.</p>}</div>
      </div>
    </section>
  );
}
