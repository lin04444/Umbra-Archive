"use client";
import { Bookmark, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { api, attempt } from "@/lib/client";
export function ChapterActions({ chapter, read, current, bookmarked }: { chapter: number; read: boolean; current: number; bookmarked: boolean }) {
  const router = useRouter(), run = (f: () => Promise<unknown>, m: string) => attempt(async () => { await f(); router.refresh(); }, m);
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {read ? <span className="chip min-h-10 !px-4"><Check size={14} />Read</span> : <button className="btn" onClick={() => run(async () => { await api("chapters", "POST", { chapter, read: true }); }, `Chapter ${chapter} marked as read.`)}>Mark as read</button>}
      {chapter === current && <button className="btn" onClick={() => run(() => api("prefs", "PATCH", { current_chapter: chapter + 1, onboarded: true }), `Archive set to chapter ${chapter + 1}.`)}>I finished chapter {chapter + 1}</button>}
      {chapter !== current && <button className="btn btn-ghost" onClick={() => run(() => api("prefs", "PATCH", { current_chapter: chapter, onboarded: true }), `Archive set to chapter ${chapter}.`)}>Set as my current chapter</button>}
      <button className="btn" aria-pressed={bookmarked} onClick={() => run(() => api("chapters", "POST", { chapter, bookmarked: !bookmarked }), bookmarked ? "Bookmark removed." : "Bookmarked.")}><Bookmark size={15} className={bookmarked ? "fill-gold text-gold" : ""} />{bookmarked ? "Bookmarked" : "Bookmark"}</button>
    </div>
  );
}
