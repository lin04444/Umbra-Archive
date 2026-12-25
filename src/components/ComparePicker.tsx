"use client";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { EntityPicker } from "./EntityPicker";
export function ComparePicker({ current, kind }: { current: string[]; kind?: string }) {
  const router = useRouter(), go = (l: string[]) => router.push(`/compare?of=${l.join(",")}`);
  return <div className="mb-6 flex flex-wrap items-center gap-2">{current.length < 3 && <div className="w-full sm:w-80"><EntityPicker label="Add an entry to compare" kind={kind} onPick={(h) => go([...new Set([...current, h.slug])])} /></div>}{current.map((s) => <button key={s} className="chip" onClick={() => go(current.filter((x) => x !== s))}>{s.replace(/-/g, " ")}<X size={12} aria-label="Remove" /></button>)}</div>;
}
