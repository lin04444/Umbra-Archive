"use client";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, attempt } from "@/lib/client";
import type { Kind } from "@/lib/kinds";
import { CanvasLoader } from "./GraphLoader";

export interface TNode { id: string; kind: "note" | "entity" | "evidence"; entity_id: string | null; fact_id: string | null; text: string; name?: string | null; slug?: string | null; entity_kind?: Kind | null; x: number; y: number }
export interface TEdge { id: string; from: string; to: string; label: string }
export interface TheoryData { id: string; title: string; body: string; status: "unresolved" | "confirmed" | "disproven"; tags: string[]; nodes: TNode[]; edges: TEdge[]; hidden: number; revisions: { id: string; title: string; body: string; status: string; at: string }[] }

export function TheoryEditor({ data, canShare }: { data: TheoryData; canShare: boolean }) {
  const [t, setT] = useState({ title: data.title, body: data.body, status: data.status, tags: data.tags }), [tab, setTab] = useState<"text" | "canvas" | "history">("text"), [tag, setTag] = useState(""), [state, setState] = useState("Saved");
  const router = useRouter(), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!t.title.trim()) { setState("A title is needed"); return; }
    setState("Saving…");
    const h = setTimeout(async () => setState((await attempt(() => api(`theories/${data.id}`, "PATCH", t))) ? "Saved" : "Not saved"), 900);
    return () => clearTimeout(h);
  }, [t, data.id]);
  return (
    <div className="pt-4">
      <p className="mb-3 text-sm text-mute"><Link href="/theories" className="link">Theory Board</Link></p>
      <div className="flex flex-wrap items-start gap-4"><input aria-label="Title" className="display min-w-0 flex-1 bg-transparent text-[clamp(2rem,4.5vw,3.4rem)] outline-none" value={t.title} maxLength={160} onChange={(e) => setT({ ...t, title: e.target.value })} /><span className="pt-4 text-sm text-mute" role="status">{state}</span></div>
      <p className="mt-2 w-fit rounded-lg bg-gold/10 px-3 py-1 text-sm text-gold">Personal theory, not archive lore</p>
      <div className="mb-6 mt-5 flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-line p-0.5" role="group" aria-label="View">{([["text", "Text"], ["canvas", "Canvas"], ["history", "History"]] as const).map(([k, l]) => <button key={k} className="tab" aria-pressed={tab === k} onClick={() => { setTab(k); if (k === "history") router.refresh(); }}>{l}</button>)}</div>
        <select aria-label="Status" className="field !w-auto" value={t.status} onChange={(e) => setT({ ...t, status: e.target.value as TheoryData["status"] })}><option value="unresolved">Unresolved</option><option value="confirmed">Confirmed</option><option value="disproven">Disproven</option></select>
        {t.tags.map((x) => <button key={x} className="chip !min-h-9" aria-label={`Remove tag ${x}`} onClick={() => setT({ ...t, tags: t.tags.filter((y) => y !== x) })}>{x} ×</button>)}
        <form onSubmit={(e) => { e.preventDefault(); const v = tag.trim(); if (v && !t.tags.includes(v) && t.tags.length < 12) setT({ ...t, tags: [...t.tags, v] }); setTag(""); }}><input className="field !w-28" placeholder="Add tag" aria-label="Add tag" maxLength={30} value={tag} onChange={(e) => setTag(e.target.value)} /></form>
        <div className="ml-auto flex gap-1">{canShare && <Link className="btn" href={`/community?share=${data.id}`}>Post to community</Link>}<button className="icon-btn" aria-label="Delete theory" onClick={() => { if (confirm("Delete this theory and its history?")) void attempt(async () => { await api(`theories/${data.id}`, "DELETE", {}); router.push("/theories"); router.refresh(); }, "Theory deleted."); }}><Trash2 size={16} /></button></div>
      </div>
      {data.hidden > 0 && <p className="mb-4 text-sm text-mute">{data.hidden} linked records lie beyond your current chapter. The canvas is read-only until you reach it again, so they are not lost.</p>}
      {tab === "text" && <textarea aria-label="Theory" className="field min-h-[50vh] !text-base !leading-relaxed" placeholder="What do you think is going on, and why?" value={t.body} maxLength={20000} onChange={(e) => setT({ ...t, body: e.target.value })} />}
      {tab === "canvas" && <CanvasLoader id={data.id} nodes={data.nodes} edges={data.edges} readOnly={data.hidden > 0} />}
      {tab === "history" && (data.revisions.length ? <ol className="space-y-3">{data.revisions.map((r) => <li key={r.id} className="panel p-5"><div className="flex items-center justify-between gap-3"><p className="text-sm text-mute">{r.at}, {r.status}</p><button className="btn !min-h-9" onClick={() => { setT({ ...t, title: r.title, body: r.body, status: r.status as TheoryData["status"] }); setTab("text"); }}>Restore</button></div><p className="mt-1 font-serif text-xl">{r.title}</p><p className="mt-1 line-clamp-6 whitespace-pre-wrap text-sm text-mute">{r.body || "Empty"}</p></li>)}</ol> : <p className="text-mute">Earlier versions appear here once you change the text.</p>)}
    </div>
  );
}
