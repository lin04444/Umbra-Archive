"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, attempt } from "@/lib/client";

interface Q { id: string; category: string; difficulty: number; prompt: string; choices: string[] }
interface R { correct: boolean; answer: number; explanation: string }
const NAMES: Record<string, string> = { characters: "Characters", world: "World", power: "Power system", factions: "Factions", memories: "Memories", story: "Story" };

export function Quiz({ available, stats, best, daily }: { available: { category: string; difficulty: number; n: number }[]; stats: { category: string; n: number; ok: number }[]; best: number; daily: { n: number; ok: number } }) {
  const [cat, setCat] = useState(""), [diff, setDiff] = useState(0), [qs, setQs] = useState<Q[] | null>(null), [i, setI] = useState(0), [r, setR] = useState<R | null>(null), [mine, setMine] = useState(-1), [score, setScore] = useState(0), [isDaily, setDaily] = useState(false), [busy, setBusy] = useState(false);
  const router = useRouter(), count = available.filter((a) => (!cat || a.category === cat) && (!diff || a.difficulty === diff)).reduce((s, a) => s + a.n, 0);
  const begin = (d: boolean) => attempt(async () => { const x = await api<{ questions: Q[] }>(d ? "quiz?daily=1" : `quiz?category=${cat}&difficulty=${diff}`); setQs(x.questions); setI(0); setR(null); setMine(-1); setScore(0); setDaily(d); });
  const answer = async (c: number) => { if (r || busy) return; setBusy(true); setMine(c); if (!(await attempt(async () => { const x = await api<R>("quiz", "POST", { id: qs![i].id, choice: c, daily: isDaily }); setR(x); if (x.correct) setScore((s) => s + 1); }))) setMine(-1); setBusy(false); };

  if (qs && i < qs.length) { const q = qs[i]; return (
    <div className="mx-auto max-w-2xl"><p className="text-sm text-mute">{isDaily ? "Daily challenge, " : ""}question {i + 1} of {qs.length}, {NAMES[q.category].toLowerCase()}</p><div className="mt-2 h-1 rounded-full bg-white/10"><div className="h-full rounded-full bg-silver transition-[width] duration-500" style={{ width: `${((i + (r ? 1 : 0)) / qs.length) * 100}%` }} /></div>
      <h2 className="display mt-8 text-4xl">{q.prompt}</h2>
      <ul className="mt-8 space-y-2.5">{q.choices.map((c, n) => <li key={c}><button disabled={!!r || busy} onClick={() => answer(n)} className={`w-full rounded-xl border px-5 py-3.5 text-left transition-colors disabled:!opacity-100 ${r ? n === r.answer ? "border-[#7d9a78] bg-[#7d9a78]/15" : n === mine ? "border-[#b07f76] bg-[#b07f76]/15" : "border-line text-mute" : "border-line hover:border-silver/50"}`}>{c}{r && n === r.answer && <span className="float-right text-sm text-[#a5c49f]">Correct answer</span>}{r && n === mine && !r.correct && <span className="float-right text-sm text-[#d6a59b]">Your answer</span>}</button></li>)}</ul>
      <div aria-live="polite">{r && <div className="mt-6"><p className="prose-lore">{r.explanation}</p><button autoFocus className="btn btn-main mt-5" onClick={() => { setI(i + 1); setR(null); setMine(-1); if (i + 1 === qs.length) router.refresh(); }}>{i + 1 < qs.length ? "Next question" : "See result"}</button></div>}</div></div>); }
  if (qs) return <div className="py-16 text-center"><p className="display text-8xl tabular-nums">{score}<span className="text-mute"> of {qs.length}</span></p><p className="mt-3 text-mute">{qs.length === 0 ? "No question matches that choice." : score === qs.length ? "Every answer right." : "Your answers are added to your record."}</p><button className="btn mt-8" onClick={() => setQs(null)}>Back to the quiz</button></div>;
  return (
    <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
      <div className="panel p-8"><h2 className="font-serif text-3xl">Choose a round</h2>
        <div className="mt-5 flex flex-wrap gap-2"><button className="chip !min-h-10" aria-pressed={!cat} onClick={() => setCat("")}>Everything</button>{Object.entries(NAMES).filter(([k]) => available.some((a) => a.category === k)).map(([k, l]) => <button key={k} className="chip !min-h-10" aria-pressed={cat === k} onClick={() => setCat(k)}>{l}</button>)}</div>
        <div className="mt-3 flex flex-wrap gap-2">{["Any difficulty", "Easy", "Medium", "Hard"].map((l, n) => <button key={l} className="chip !min-h-10" aria-pressed={diff === n} onClick={() => setDiff(n)}>{l}</button>)}</div>
        <p className="mt-5 text-sm text-mute">{count} questions available at your chapter</p><button className="btn btn-main mt-3 !min-h-12 !px-8" disabled={!count} onClick={() => begin(false)}>Start</button></div>
      <div className="space-y-8"><section><h2 className="font-serif text-2xl">Daily challenge</h2><p className="mt-1 text-sm text-mute">{daily.n ? `Today: ${daily.ok} of ${daily.n} right.` : "Five questions, the same all day."}</p>{!daily.n && <button className="btn mt-3" onClick={() => begin(true)}>Play today’s five</button>}</section>
        <section><h2 className="font-serif text-2xl">Your record</h2><p className="mt-1 text-sm text-mute">Longest streak: {best}</p><ul className="mt-3 space-y-3">{stats.map((s) => <li key={s.category} className="text-sm"><div className="flex justify-between"><span>{NAMES[s.category]}</span><span className="tabular-nums text-mute">{s.ok} of {s.n}</span></div><div className="mt-1 h-1.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-violet" style={{ width: `${(s.ok / s.n) * 100}%` }} /></div></li>)}</ul></section></div>
    </div>
  );
}
