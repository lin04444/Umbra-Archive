"use client";
import { AnimatePresence, motion } from "motion/react";
import { BookMarked } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, attempt } from "@/lib/client";
import type { Preferences } from "@/lib/session";

const MODES = [["strict", "Strict"], ["reveal", "Click to reveal"], ["full", "Full access"]] as const;

export function ProgressControl({ prefs, preview }: { prefs: Preferences; preview: number | null }) {
  const [open, setOpen] = useState(false), [chapter, setChapter] = useState(String(prefs.current_chapter)), [minutes, setMinutes] = useState(""), [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null), router = useRouter();
  useEffect(() => setChapter(String(prefs.current_chapter)), [prefs.current_chapter]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", away);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", away); };
  }, [open]);
  const save = async (patch: Record<string, unknown>, note: string) => {
    setBusy(true);
    await attempt(async () => { await api("prefs", "PATCH", patch); router.refresh(); }, note);
    setBusy(false);
  };
  const n = Number(chapter), valid = Number.isInteger(n) && n >= 1 && n <= 10_000;
  return (
    <div ref={box} className="relative">
      <button className="btn !min-h-9 !px-3" aria-expanded={open} onClick={() => setOpen(!open)}>
        <BookMarked size={15} className="text-violet" /><span className="tabular-nums">{prefs.spoiler_mode === "full" && preview === null ? "Full access" : <><span className="hidden sm:inline">Chapter </span>{preview ?? prefs.current_chapter}</>}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}
            className="absolute right-0 top-12 z-50 w-[19rem] rounded-2xl border border-line bg-raised p-4 shadow-2xl">
            <form onSubmit={(e) => { e.preventDefault(); if (valid) save({ current_chapter: n, onboarded: true, ...(minutes ? { minutes: Number(minutes) } : {}) }, `Archive set to chapter ${n}.`).then(() => { setOpen(false); setMinutes(""); }); }}>
              <label htmlFor="pc-ch" className="text-sm text-mute">The last chapter you finished</label>
              <div className="mt-1.5 flex gap-2">
                <button type="button" className="btn !px-3" aria-label="One chapter back" onClick={() => setChapter(String(Math.max(1, n - 1)))}>−</button>
                <input id="pc-ch" className="field text-center tabular-nums" inputMode="numeric" value={chapter} onChange={(e) => setChapter(e.target.value.replace(/\D/g, ""))} />
                <button type="button" className="btn !px-3" aria-label="One chapter forward" onClick={() => setChapter(String(n + 1))}>+</button>
              </div>
              {prefs.tracking && n > prefs.current_chapter && (
                <label className="mt-3 block text-sm text-mute">Minutes read (optional)<input className="field mt-1" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ""))} /></label>
              )}
              <button className="btn btn-main mt-3 w-full" disabled={!valid || busy}>Update progress</button>
            </form>
            <fieldset className="mt-4 border-t border-line pt-3"><legend className="sr-only">Spoiler protection</legend>
              {MODES.map(([id, label]) => (
                <label key={id} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm"><input type="radio" name="mode" className="accent-[var(--violet)]" checked={prefs.spoiler_mode === id} disabled={busy}
                  onChange={() => save({ spoiler_mode: id }, `Spoiler protection: ${label}.`)} />{label}</label>
              ))}
            </fieldset>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
