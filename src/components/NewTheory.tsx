"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, attempt } from "@/lib/client";
export function NewTheory() {
  const [t, setT] = useState(""), router = useRouter();
  return <form className="flex w-full gap-2 sm:w-96" onSubmit={(e) => { e.preventDefault(); void attempt(async () => { const r = await api<{ id: string }>("theories", "POST", { title: t }); router.push(`/theories/${r.id}`); }); }}><input className="field" aria-label="Theory title" placeholder="What do you suspect?" maxLength={160} value={t} onChange={(e) => setT(e.target.value)} /><button className="btn btn-main" disabled={!t.trim()}>Start</button></form>;
}
