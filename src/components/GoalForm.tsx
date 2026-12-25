"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, attempt } from "@/lib/client";
export function GoalForm({ goal, week }: { goal: number; week: number }) {
  const [g, setG] = useState(String(goal || "")), router = useRouter();
  return (
    <form className="mt-2" onSubmit={(e) => { e.preventDefault(); void attempt(async () => { await api("prefs", "PATCH", { weekly_goal: Math.min(1000, Number(g)) }); router.refresh(); }, "Goal saved."); }}>
      <div className="flex items-center gap-2"><input className="field !w-24 text-center" inputMode="numeric" aria-label="Chapters per week" value={g} onChange={(e) => setG(e.target.value.replace(/\D/g, ""))} /><span className="text-sm text-mute">chapters a week</span><button className="btn ml-auto">Save</button></div>
      {goal > 0 && <><div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (week / goal) * 100)}%` }} /></div><p className="mt-1.5 text-sm text-mute">{week >= goal ? `Reached: ${week} chapters this week.` : `${week} read, ${goal - week} to go.`}</p></>}
    </form>
  );
}
