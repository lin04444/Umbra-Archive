"use client";
import { Bookmark, Ellipsis } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, attempt } from "@/lib/client";

const useAct = () => { const router = useRouter(); return (body: Record<string, unknown>, done?: string) => attempt(async () => { await api("community", "POST", body); router.refresh(); }, done); };

export function Composer({ chapter, draft }: { chapter: number; draft?: { title: string; body: string } }) {
  const [p, setP] = useState({ kind: draft ? "theory" : "lore", title: draft?.title ?? "", body: draft?.body ?? "", chapter: String(chapter) }), [busy, setBusy] = useState(false), router = useRouter();
  return (
    <form className="panel space-y-3 p-6 lg:sticky lg:top-24" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await attempt(async () => { const r = await api<{ id: string }>("community", "POST", { action: "post", ...p, chapter: Number(p.chapter) }); router.push(`/community/${r.id}`); }); setBusy(false); }}>
      <h2 className="font-serif text-2xl">{draft ? "Share this theory" : "Start a discussion"}</h2>
      <select className="field" aria-label="Type" value={p.kind} onChange={(e) => setP({ ...p, kind: e.target.value })}><option value="lore">Lore discussion</option><option value="theory">Theory</option><option value="chapter">Chapter discussion</option></select>
      <input className="field" aria-label="Title" placeholder="Title, without spoilers" maxLength={160} value={p.title} onChange={(e) => setP({ ...p, title: e.target.value })} /><textarea className="field min-h-36" aria-label="Text" placeholder="Your post" maxLength={10000} value={p.body} onChange={(e) => setP({ ...p, body: e.target.value })} />
      <label className="block text-sm text-mute">Covers events up to chapter<input className="field mt-1" inputMode="numeric" value={p.chapter} onChange={(e) => setP({ ...p, chapter: e.target.value.replace(/\D/g, "") })} /></label><p className="text-xs text-mute">Readers below that chapter will not see it. Your theories stay private until you post them here.</p>
      <button className="btn btn-main w-full" disabled={busy || p.title.trim().length < 3 || !p.body.trim() || !p.chapter}>Post</button>
    </form>
  );
}
export function CommentForm({ post, chapter }: { post: string; chapter: number }) {
  const [b, setB] = useState(""), [c, setC] = useState(String(chapter)), act = useAct();
  return <form className="mt-4 space-y-2" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: "comment", post_id: post, body: b, chapter: Number(c) }, "Comment posted.")) setB(""); }}><textarea className="field min-h-24" aria-label="Comment" placeholder="Add a comment" maxLength={4000} value={b} onChange={(e) => setB(e.target.value)} /><div className="flex items-center gap-3 text-sm text-mute"><label className="flex items-center gap-2">Covers up to chapter<input className="field !w-24" inputMode="numeric" value={c} onChange={(e) => setC(e.target.value.replace(/\D/g, ""))} /></label><button className="btn ml-auto" disabled={!b.trim() || !c}>Comment</button></div></form>;
}
export function Reactions({ id, list, saved, enabled }: { id: string; list: { kind: string; n: number; mine: boolean }[]; saved: boolean; enabled: boolean }) {
  const act = useAct();
  return <div className="mt-6 flex flex-wrap gap-2">{[["insight", "Insightful"], ["agree", "Agree"], ["doubt", "Doubtful"]].map(([k, l]) => { const r = list.find((x) => x.kind === k); return <button key={k} className="chip !min-h-9" disabled={!enabled} aria-pressed={!!r?.mine} onClick={() => act({ action: "react", post_id: id, kind: k, on: !r?.mine })}>{l}{r ? ` ${r.n}` : ""}</button>; })}{enabled && <button className="chip !min-h-9" aria-pressed={saved} onClick={() => act({ action: "bookmark", post_id: id, on: !saved })}><Bookmark size={13} />{saved ? "Saved" : "Save"}</button>}</div>;
}
export function ItemMenu({ type, id, author, own, mod }: { type: "post" | "comment"; id: string; author: string; own: boolean; mod: boolean }) {
  const [open, setOpen] = useState(false), act = useAct(), router = useRouter(), item = "tab block w-full text-left";
  const leave = () => { setOpen(false); if (type === "post") router.push("/community"); };
  const report = (reason: string) => { setOpen(false); void act({ action: "report", target_type: type, target_id: id, reason }, "Reported. A moderator will look at it."); };
  const moderate = (verdict: string, chapter?: number) => { setOpen(false); void act({ action: "moderate", target_type: type, target_id: id, verdict, chapter }, "Done."); };
  return (
    <div className="relative"><button className="icon-btn" aria-label="Options" aria-expanded={open} onClick={() => setOpen(!open)}><Ellipsis size={17} /></button>
      {open && <div className="absolute right-0 top-11 z-30 w-52 rounded-xl border border-line bg-raised p-1 shadow-2xl" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
        {own ? <button className={item} onClick={async () => { if (confirm(`Delete this ${type}?`) && (await act({ action: "delete", target_type: type, target_id: id }, "Deleted."))) leave(); }}>Delete</button> : <>{([["spoiler", "Report a spoiler"], ["abuse", "Report abuse"], ["spam", "Report spam"], ["copyright", "Report copied text"]] as const).map(([k, l]) => <button key={k} className={item} onClick={() => report(k)}>{l}</button>)}<button className={item} onClick={async () => { await act({ action: "relate", target_id: author, kind: "mute" }, "Muted. You no longer see their posts."); leave(); }}>Mute author</button><button className={item} onClick={async () => { await act({ action: "relate", target_id: author, kind: "block" }, "Blocked."); leave(); }}>Block author</button></>}
        {mod && <div className="mt-1 border-t border-line pt-1"><button className={`${item} !text-gold`} onClick={() => moderate("hide")}>Hide for everyone</button><button className={`${item} !text-gold`} onClick={() => { const n = Number(prompt("Which chapter does this really cover?")); if (n > 0) moderate("raise", n); }}>Raise its chapter</button>{!own && <button className={`${item} !text-gold`} onClick={() => confirm("Hide this and suspend its author?") && moderate("suspend")}>Suspend author</button>}</div>}
      </div>}</div>
  );
}
export function Relate({ id, now }: { id: string; now: string }) {
  const act = useAct();
  return <div className="mt-4 flex gap-2">{(["mute", "block"] as const).map((k) => <button key={k} className="btn" aria-pressed={now === k} onClick={() => act({ action: "relate", target_id: id, kind: now === k ? "none" : k })}>{now === k ? (k === "mute" ? "Unmute" : "Unblock") : k === "mute" ? "Mute" : "Block"}</button>)}</div>;
}
