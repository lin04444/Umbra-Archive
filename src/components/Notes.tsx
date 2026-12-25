"use client";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, attempt } from "@/lib/client";

export interface NoteItem { id: string; body: string; slug?: string | null; name?: string | null; chapter?: number | null }
export function Notes({ entity, chapter, notes, search }: { entity?: string; chapter?: number; notes: NoteItem[]; search?: boolean }) {
  const [body, setBody] = useState(""), [edit, setEdit] = useState<string | null>(null), [q, setQ] = useState(""), [busy, setBusy] = useState(false);
  const router = useRouter();
  const save = async () => {
    setBusy(true);
    if (await attempt(async () => { await api("notes", "POST", { id: edit ?? undefined, entity_id: entity, chapter, body }); router.refresh(); }, "Note saved.")) { setBody(""); setEdit(null); }
    setBusy(false);
  };
  const shown = notes.filter((n) => !q || n.body.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mt-4">
      {search && notes.length > 3 && <input type="search" className="field mb-3" placeholder="Search your notes" aria-label="Search your notes" value={q} onChange={(e) => setQ(e.target.value)} />}
      {shown.length > 0 && <ul className="mb-4 space-y-3">{shown.map((n) => (
        <li key={n.id} className="panel flex items-start gap-3 px-4 py-3 text-sm"><div className="min-w-0 flex-1"><p className="whitespace-pre-wrap break-words">{n.body}</p>{(n.slug || n.chapter) && <p className="mt-1 text-xs text-mute">{n.slug ? <Link className="link" href={`/archive/${n.slug}`}>{n.name}</Link> : <Link className="link" href={`/chapters?at=${n.chapter}`}>Chapter {n.chapter}</Link>}</p>}</div>
          <button className="icon-btn" aria-label="Edit note" onClick={() => { setEdit(n.id); setBody(n.body); }}><Pencil size={14} /></button>
          <button className="icon-btn" aria-label="Delete note" onClick={() => attempt(async () => { await api("notes", "DELETE", { id: n.id }); router.refresh(); }, "Note deleted.")}><Trash2 size={14} /></button></li>))}</ul>}
      <textarea className="field min-h-24" aria-label={edit ? "Edit note" : "New note"} placeholder="Only you can see this" value={body} maxLength={8000} onChange={(e) => setBody(e.target.value)} />
      <div className="mt-2 flex gap-2"><button className="btn" disabled={!body.trim() || busy} onClick={save}>{edit ? "Save changes" : "Add note"}</button>{edit && <button className="btn btn-ghost" onClick={() => { setEdit(null); setBody(""); }}>Cancel</button>}</div>
    </div>
  );
}
