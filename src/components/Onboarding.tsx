"use client";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, attempt } from "@/lib/client";
import type { Preferences } from "@/lib/session";

export const THEMES = [["obsidian", "Obsidian", "#08090c", "#bcc4d4", "#8274b8"], ["eclipse", "Eclipse", "#000000", "#ffffff", "#8a8a8a"], ["forgotten", "Forgotten Archive", "#15110d", "#d3c7b2", "#c3a467"], ["nightmare", "Nightmare", "#0b0d1c", "#b3bfe6", "#7a6ad8"]] as const;
const INTERESTS = ["Characters", "World", "Power system", "Memories", "Echoes", "Creatures", "Factions", "Timeline", "Theories", "Quiz"];

export function Choice({ on, set, title, text }: { on: boolean; set: () => void; title: string; text: string }) {
  return <button type="button" role="radio" aria-checked={on} onClick={set} className={`w-full rounded-xl border p-4 text-left transition-colors ${on ? "border-violet bg-violet/15" : "border-line hover:border-silver/40"}`}><span className="block font-medium">{title}</span><span className="mt-0.5 block text-sm text-mute">{text}</span></button>;
}
export function ThemePicker({ value, set }: { value: string; set: (v: Preferences["theme"]) => void }) {
  return <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-3 sm:grid-cols-4">{THEMES.map(([id, name, bg, fg, ac]) => <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => { set(id); document.documentElement.dataset.theme = id; }} className={`overflow-hidden rounded-xl border text-left ${value === id ? "border-violet" : "border-line"}`}><span className="block h-20 p-3" style={{ background: bg }}><span className="block h-6 w-6 rounded-full" style={{ background: fg, boxShadow: `inset -5px 2px 0 ${bg}` }} /><span className="mt-3 block h-1 w-2/3 rounded" style={{ background: ac }} /></span><span className="block px-3 py-2 text-sm">{name}</span></button>)}</div>;
}

export function Onboarding({ prefs, chapter }: { prefs: Preferences; chapter: number }) {
  const [step, setStep] = useState(0), [p, setP] = useState({ current_chapter: chapter, spoiler_mode: prefs.spoiler_mode, interests: prefs.interests, theme: prefs.theme, tracking: prefs.tracking }), [busy, setBusy] = useState(false);
  const router = useRouter();
  const steps = [
    { q: "Where are you in the story?", hint: "Use the last chapter you finished. You can change it at any time.", body: <input autoFocus aria-label="Current chapter" className="field !min-h-16 max-w-52 !text-3xl tabular-nums" inputMode="numeric" value={p.current_chapter || ""} onChange={(e) => setP({ ...p, current_chapter: Math.min(10_000, Number(e.target.value.replace(/\D/g, ""))) })} /> },
    { q: "How should spoilers be handled?", hint: "This applies to every page, search and answer.", body: <div role="radiogroup" aria-label="Spoiler protection" className="space-y-3"><Choice on={p.spoiler_mode === "strict"} set={() => setP({ ...p, spoiler_mode: "strict" })} title="Strict protection" text="Later content is absent. You will not see that it exists, or how much there is." /><Choice on={p.spoiler_mode === "reveal"} set={() => setP({ ...p, spoiler_mode: "reveal" })} title="Click to reveal" text="Later content appears as sealed records you can open one by one." /><Choice on={p.spoiler_mode === "full"} set={() => setP({ ...p, spoiler_mode: "full" })} title="Full access" text="Everything is visible. Choose this if you are caught up or don't mind." /></div> },
    { q: "What interests you most?", hint: "Recommendations start from here.", body: <div className="flex flex-wrap gap-2">{INTERESTS.map((i) => <button key={i} type="button" className="chip !min-h-11 !px-4 !text-sm" aria-pressed={p.interests.includes(i)} onClick={() => setP({ ...p, interests: p.interests.includes(i) ? p.interests.filter((x) => x !== i) : [...p.interests, i] })}>{i}</button>)}</div> },
    { q: "Choose a look", hint: "Transparency, motion and density can be tuned in Settings.", body: <ThemePicker value={p.theme} set={(theme) => setP({ ...p, theme })} /> },
    { q: "Keep reading statistics?", hint: "They stay private to you.", body: <div role="radiogroup" aria-label="Reading statistics" className="space-y-3"><Choice on={p.tracking} set={() => setP({ ...p, tracking: true })} title="Track my progress" text="Records each step forward so the journal can show sessions and goals." /><Choice on={!p.tracking} set={() => setP({ ...p, tracking: false })} title="Do not track" text="Only your current chapter is stored." /></div> },
  ];
  const s = steps[step];
  const finish = async () => { setBusy(true); if (await attempt(() => api("prefs", "PATCH", { ...p, onboarded: true }))) { router.push("/"); router.refresh(); } else setBusy(false); };
  return (
    <div className="mx-auto max-w-2xl py-12">
      <div className="mb-10 flex gap-1.5" role="progressbar" aria-label="Setup" aria-valuemin={1} aria-valuemax={5} aria-valuenow={step + 1}>{steps.map((_, i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i <= step ? "bg-silver" : "bg-white/10"}`} />)}</div>
      <form onSubmit={(e) => { e.preventDefault(); if (step < 4) setStep(step + 1); else void finish(); }}>
        <AnimatePresence mode="wait"><motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }} className="min-h-[24rem]">
          <h1 className="display text-5xl">{s.q}</h1><p className="mb-8 mt-3 text-mute">{s.hint}</p>{s.body}
        </motion.div></AnimatePresence>
        <div className="mt-8 flex justify-between"><button type="button" className="btn btn-ghost" disabled={!step} onClick={() => setStep(step - 1)}>Back</button><button className="btn btn-main !px-7" disabled={busy || !p.current_chapter}>{step < 4 ? "Continue" : "Open the archive"}</button></div>
      </form>
    </div>
  );
}
