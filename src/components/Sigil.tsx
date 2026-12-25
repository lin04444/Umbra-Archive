import type { Kind } from "@/lib/kinds";
import { KIND_INFO } from "@/lib/kinds";

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const f = (n: number) => n.toFixed(1);
const polar = (r: number, a: number) => `${f(50 + r * Math.cos(a))},${f(50 + r * Math.sin(a))}`;

/** Original generative emblem, seeded by the entry's address. Stands in where no licensed art exists. */
export function Sigil({ seed, kind, className }: { seed: string; kind: Kind; className?: string }) {
  const r = rng(seed), c = KIND_INFO[kind].color, id = `sg-${seed}`;
  const n = 5 + Math.floor(r() * 4), turn = r() * Math.PI * 2;
  let art: React.ReactNode;
  if (kind === "character") {
    const off = 6 + r() * 10, a = r() * 360;
    art = <g transform={`rotate(${f(a)} 50 50)`}>
      {Array.from({ length: 5 }, (_, i) => <circle key={i} cx={50 + i * off * 0.32} cy="50" r={34 - i * 4.6} fill="none" stroke={c} strokeOpacity={0.75 - i * 0.12} strokeWidth={0.7} strokeDasharray={r() > 0.5 ? undefined : `${f(20 + r() * 60)} ${f(4 + r() * 12)}`} />)}
      <circle cx="50" cy="50" r="22" fill={`url(#${id})`} /><circle cx={50 + off} cy="50" r="19" fill="var(--ground)" />
    </g>;
  } else if (kind === "memory") {
    const top = 14 + r() * 8, w = 14 + r() * 14, mid = 36 + r() * 16, bot = 82 + r() * 6;
    art = <g stroke={c} strokeWidth="0.7" strokeLinejoin="round" transform={`rotate(${f(r() * 24 - 12)} 50 50)`}>
      <polygon points={`50,${f(top)} ${f(50 + w)},${f(mid)} 50,${f(bot)} ${f(50 - w)},${f(mid)}`} fill={`url(#${id})`} />
      <path d={`M50 ${f(top)}L${f(50 - w * 0.3)} ${f(mid + 5)}L50 ${f(bot)}M${f(50 - w)} ${f(mid)}L${f(50 - w * 0.3)} ${f(mid + 5)}L${f(50 + w)} ${f(mid)}`} fill="none" strokeOpacity="0.7" />
    </g>;
  } else if (kind === "echo") {
    const pts = Array.from({ length: n }, (_, i) => [8 + r() * 26, 16 + (i / (n - 1)) * 68]);
    const side = (s: number) => pts.map(([x, y]) => `${f(50 + s * x)},${f(y)}`).join(" ");
    art = <g stroke={c} strokeWidth="0.7" strokeLinejoin="round"><polygon points={`51,14 ${side(1)} 51,86`} fill={`url(#${id})`} /><polygon points={`49,14 ${side(-1)} 49,86`} fill="none" strokeOpacity="0.55" strokeDasharray="2 2" /></g>;
  } else if (kind === "creature") {
    const k = 9 + Math.floor(r() * 7);
    const pts = Array.from({ length: k * 2 }, (_, i) => polar(i % 2 ? 13 + r() * 6 : 26 + r() * 18, turn + (i * Math.PI) / k)).join(" ");
    art = <><polygon points={pts} fill={`url(#${id})`} stroke={c} strokeWidth="0.7" strokeLinejoin="round" /><ellipse cx="50" cy="50" rx="9" ry={f(1.5 + r() * 4)} fill="var(--abyss)" stroke={c} strokeWidth="0.7" /></>;
  } else if (kind === "faction") {
    const ring = (rad: number) => Array.from({ length: n }, (_, i) => polar(rad, -Math.PI / 2 + (i * 2 * Math.PI) / n)).join(" ");
    const star = Array.from({ length: n * 2 }, (_, i) => polar(i % 2 ? 10 + r() * 2 : 26, -Math.PI / 2 + (i * Math.PI) / n)).join(" ");
    art = <g stroke={c} strokeWidth="0.7"><polygon points={ring(38)} fill="none" strokeOpacity="0.8" /><polygon points={ring(33)} fill="none" strokeOpacity="0.35" /><polygon points={star} fill={`url(#${id})`} /></g>;
  } else if (kind === "location") {
    const ridge = (y: number, amp: number) => `M0 100L0 ${y}` + Array.from({ length: 11 }, (_, i) => `L${i * 10} ${f(y - r() * amp)}`).join("") + "L100 100Z";
    art = <><circle cx={f(28 + r() * 44)} cy={f(24 + r() * 14)} r={f(6 + r() * 6)} fill={c} fillOpacity="0.55" /><path d={ridge(62, 28)} fill={c} fillOpacity="0.13" /><path d={ridge(74, 22)} fill={c} fillOpacity="0.2" /><path d={ridge(88, 16)} fill="var(--abyss)" fillOpacity="0.85" /></>;
  } else if (kind === "event") {
    art = <g stroke={c} strokeWidth="0.7">{Array.from({ length: 26 }, (_, i) => { const a = turn + (i * Math.PI) / 13; return <line key={i} x1={polar(12, a).split(",")[0]} y1={polar(12, a).split(",")[1]} x2={polar(20 + r() * 24, a).split(",")[0]} y2={polar(20 + r() * 24, a).split(",")[1]} strokeOpacity={f(0.3 + r() * 0.6)} />; })}<circle cx="50" cy="50" r="8" fill={`url(#${id})`} /></g>;
  } else {
    art = <g fill="none" stroke={c} strokeWidth="0.7">{Array.from({ length: 4 }, (_, i) => <ellipse key={i} cx="50" cy="50" rx="36" ry={f(8 + r() * 24)} strokeOpacity={f(0.35 + r() * 0.5)} transform={`rotate(${f(turn * 57 + i * 45)} 50 50)`} />)}<circle cx="50" cy="50" r="6" fill={`url(#${id})`} /></g>;
  }
  return <svg viewBox="0 0 100 100" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor={c} stopOpacity="0.75" /><stop offset="1" stopColor={c} stopOpacity="0.08" /></linearGradient></defs>{art}</svg>;
}
