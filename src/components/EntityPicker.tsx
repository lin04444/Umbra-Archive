"use client";
import { useEffect, useId, useState } from "react";
import type { SearchHit } from "@/lib/archive";
import { api } from "@/lib/client";
import { KIND_INFO } from "@/lib/kinds";

/** Search-as-you-type box over the reader's own archive. */
export function EntityPicker({ label, kind, onPick }: { label: string; kind?: string; onPick: (h: SearchHit) => void }) {
  const [q, setQ] = useState(""), [hits, setHits] = useState<SearchHit[]>([]), [at, setAt] = useState(0), id = useId();
  useEffect(() => {
    if (q.length < 2) { setHits([]); return; }
    let live = true;
    const t = setTimeout(() => api<{ hits: SearchHit[] }>(`search?q=${encodeURIComponent(q)}${kind ? `&kind=${kind}` : ""}`).then((r) => { if (live) { setHits(r.hits.slice(0, 8)); setAt(0); } }).catch(() => {}), 140);
    return () => { live = false; clearTimeout(t); };
  }, [q, kind]);
  const pick = (h?: SearchHit) => { if (h) { onPick(h); setQ(""); setHits([]); } };
  return (
    <div className="relative">
      <input role="combobox" aria-expanded={hits.length > 0} aria-controls={id} aria-activedescendant={hits.length ? `${id}-${at}` : undefined} aria-label={label} placeholder={label} className="field" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => setTimeout(() => setHits([]), 150)}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(at + 1, hits.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(at - 1, 0)); } if (e.key === "Enter") { e.preventDefault(); pick(hits[at]); } if (e.key === "Escape") setHits([]); }} />
      {hits.length > 0 && <ul id={id} role="listbox" className="absolute inset-x-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-xl border border-line bg-raised p-1 shadow-2xl">{hits.map((h, i) => <li key={h.slug} id={`${id}-${i}`} role="option" aria-selected={i === at} onPointerDown={() => pick(h)} onPointerEnter={() => setAt(i)} className={`flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-sm ${i === at ? "bg-white/[0.08]" : ""}`}>{h.name}<span className="text-xs text-mute">{KIND_INFO[h.kind].one}</span></li>)}</ul>}
    </div>
  );
}
