"use client";
import { Lock } from "lucide-react";
import { useState } from "react";
import { api, attempt } from "@/lib/client";

/** One hidden record. The text is requested only after the reader confirms by clicking. */
export function Sealed({ id, chapter, label }: { id: string; chapter: number; label: string }) {
  const [r, setR] = useState<{ title: string | null; body: string | null } | null>(null);
  if (r) return <div className="rounded-xl border border-gold/30 bg-gold/5 px-4 py-3 text-sm"><p className="text-xs text-gold">Chapter {chapter}</p>{r.title && <p className="font-medium">{r.title}</p>}{r.body && <p className="mt-1">{r.body}</p>}</div>;
  return (
    <button onClick={() => attempt(async () => setR(await api("reveal", "POST", { id })))}
      className="flex w-full items-center gap-3 rounded-xl border border-dashed border-line px-4 py-3 text-left text-sm text-mute hover:border-gold/50 hover:text-ink">
      <Lock size={14} className="shrink-0" />{label}<span className="ml-auto whitespace-nowrap text-xs tabular-nums">Reveal ch. {chapter}</span>
    </button>
  );
}
export function SealedEntries({ items }: { items: { token: string; revealed_at: number }[] }) {
  if (!items.length) return null;
  return <section className="mt-10"><h2 className="font-serif text-2xl">Beyond your chapter</h2><p className="mb-4 mt-1 text-sm text-mute">Each of these spoils something. Set protection to Strict to hide them.</p><div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-2">{items.map((s) => <Sealed key={s.token} id={s.token} chapter={s.revealed_at} label="Sealed entry" />)}</div></section>;
}
