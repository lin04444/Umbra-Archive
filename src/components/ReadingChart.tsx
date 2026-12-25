"use client";
import { useState } from "react";
export function ReadingChart({ data }: { data: { week: string; chapters: number }[] }) {
  const [on, setOn] = useState<number | null>(null), max = Math.max(4, ...data.map((d) => d.chapters)), W = 640, H = 190, bw = W / data.length;
  const top = Math.ceil(max / 4) * 4;
  return (
    <figure className="mt-4"><svg viewBox={`-34 -10 ${W + 40} ${H + 36}`} className="w-full" role="img" aria-label={`Chapters read per week: ${data.map((d) => `${d.week} ${d.chapters}`).join(", ")}`}>
      {[0, 0.5, 1].map((t) => <g key={t}><line x1="0" x2={W} y1={H - t * H} y2={H - t * H} stroke="var(--line)" /><text x="-8" y={H - t * H + 4} textAnchor="end" fontSize="11" fill="var(--mute)">{top * t}</text></g>)}
      {data.map((d, i) => { const h = (d.chapters / top) * H; return <g key={d.week} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)}><rect x={i * bw} y="0" width={bw} height={H} fill="transparent" />
        {h > 0 && <path d={`M${i * bw + 7} ${H}v${-(h - Math.min(4, h))}q0 -4 4 -4h${bw - 22}q4 0 4 4v${h - Math.min(4, h)}z`} fill="var(--violet)" fillOpacity={on === null || on === i ? 1 : 0.5} />}
        {(on === i || (on === null && i === data.length - 1)) && <text x={i * bw + bw / 2} y={H - h - 7} textAnchor="middle" fontSize="12" fill="var(--ink)">{d.chapters}</text>}
        {i % 2 === 1 && <text x={i * bw + bw / 2} y={H + 18} textAnchor="middle" fontSize="11" fill="var(--mute)">{d.week}</text>}</g>; })}</svg></figure>
  );
}
