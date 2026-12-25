"use client";
import Link from "next/link";
import { useState } from "react";
interface Step { slug: string; name: string; summary: string | null; examples: { name: string; slug: string }[] }
export function Ladder({ title, steps, tone }: { title: string; steps: Step[]; tone: string }) {
  const [i, setI] = useState(0), s = steps[Math.min(i, steps.length - 1)];
  return (
    <div className="panel p-6"><h3 className="text-sm text-mute">{title}</h3>
      <div role="tablist" aria-label={title} className="mt-4 flex h-44 items-end gap-1.5">{steps.map((x, n) => (
        <button key={x.slug} role="tab" aria-selected={n === i} onClick={() => setI(n)} onKeyDown={(e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { const t = Math.max(0, Math.min(steps.length - 1, i + d)); setI(t); (e.currentTarget.parentElement!.children[t] as HTMLElement).focus(); } }} tabIndex={n === i ? 0 : -1}
          className="group flex h-full min-w-0 flex-1 flex-col justify-end text-xs"><span className={`mb-1.5 truncate text-center transition-colors ${n === i ? "text-ink" : "text-mute group-hover:text-ink"}`}>{x.name}</span><span className="block rounded-t-lg transition-opacity" style={{ height: `${22 + (n / Math.max(1, steps.length - 1)) * 58}%`, background: `linear-gradient(${tone}, color-mix(in srgb, ${tone} 25%, transparent))`, opacity: n === i ? 1 : 0.35 }} /></button>))}</div>
      <div role="tabpanel" className="min-h-32 border-t border-line pt-4"><p className="font-serif text-2xl"><Link href={`/archive/${s.slug}`} className="hover:underline underline-offset-4">{s.name}</Link></p><p className="mt-1 text-sm text-mute">{s.summary}</p>{s.examples.length > 0 && <p className="mt-3 flex flex-wrap gap-1.5">{s.examples.map((e) => <Link key={e.slug} href={`/archive/${e.slug}`} className="chip min-h-7 hover:text-ink">{e.name}</Link>)}</p>}</div>
    </div>
  );
}
