"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
export function BeginForm() {
  const [c, setC] = useState(""), router = useRouter();
  return (
    <form className="mt-8" onSubmit={(e) => { e.preventDefault(); router.push(`/welcome?chapter=${c || 1}`); }}>
      <label htmlFor="begin" className="text-sm text-silver">Which chapter did you last finish?</label>
      <div className="mt-2 flex max-w-sm gap-2"><input id="begin" className="field !min-h-12 !text-lg" inputMode="numeric" placeholder="For example 120" value={c} onChange={(e) => setC(e.target.value.replace(/\D/g, "").slice(0, 5))} /><button className="btn btn-main !min-h-12 !px-6">Continue</button></div>
      <Link href="/welcome" className="mt-3 inline-block text-sm text-mute hover:text-ink">I have not started reading</Link>
    </form>
  );
}
