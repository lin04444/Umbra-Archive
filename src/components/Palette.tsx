"use client";
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { SearchHit } from "@/lib/archive";
import { api } from "@/lib/client";
import { KIND_INFO, KINDS } from "@/lib/kinds";
import { NAV } from "@/lib/nav";
import { Icon } from "./Icon";

interface Results { hits: SearchHit[]; notes: { id: string; body: string; slug: string | null; name: string | null; chapter: number | null }[]; chapters: { number: number; title: string | null }[] }
const NONE: Results = { hits: [], notes: [], chapters: [] };
const item = "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-sm data-[selected=true]:bg-white/[0.08]";
const heading = "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-mute";

export function Palette({ open, setOpen, community }: { open: boolean; setOpen: (v: boolean) => void; community: boolean }) {
  const [q, setQ] = useState(""), [kind, setKind] = useState(""), [r, setR] = useState<Results>(NONE), [busy, setBusy] = useState(false), [recent, setRecent] = useState<string[]>([]);
  const router = useRouter();
  useEffect(() => { if (open) { try { setRecent(JSON.parse(localStorage.getItem("umbra:recent") ?? "[]")); } catch { /* unreadable history is no history */ } } }, [open]);
  useEffect(() => {
    if (q.trim().length < 2) { setR(NONE); return; }
    let live = true;
    setBusy(true);
    const t = setTimeout(() => api<Results>(`search?q=${encodeURIComponent(q)}${kind ? `&kind=${kind}` : ""}`).then((d) => live && setR(d)).catch(() => live && setR(NONE)).finally(() => live && setBusy(false)), 130);
    return () => { live = false; clearTimeout(t); };
  }, [q, kind, open]);
  const go = (href: string, remember = false) => {
    if (remember && q.trim()) localStorage.setItem("umbra:recent", JSON.stringify([q.trim(), ...recent.filter((x) => x !== q.trim())].slice(0, 6)));
    setOpen(false); setQ(""); router.push(href);
  };
  const groups = KINDS.map((k) => [k, r.hits.filter((h) => h.kind === k)] as const).filter(([, h]) => h.length);
  const pages = NAV.flatMap((g) => g.items).filter((i) => (community || i.href !== "/community") && (!q || i.label.toLowerCase().includes(q.toLowerCase())));
  const found = r.hits.length + r.notes.length + r.chapters.length;
  return (
    <Command.Dialog open={open} onOpenChange={setOpen} label="Search the archive" shouldFilter={false} loop overlayClassName="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm"
      contentClassName="fixed left-1/2 top-[12vh] z-[70] w-[min(94vw,42rem)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-ground shadow-2xl">
      <Command.Input autoFocus value={q} onValueChange={setQ} placeholder="Search names, aliases, lore and your notes" className="h-14 w-full border-b border-line bg-transparent px-5 text-base outline-none placeholder:text-mute" />
      <div className="flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2">
        {["", ...KINDS].map((k) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{k ? KIND_INFO[k as keyof typeof KIND_INFO].many : "All"}</button>)}
      </div>
      <Command.List className="max-h-[56vh] overflow-y-auto p-2">
        {q.length >= 2 && !busy && !found && !pages.length && <p className="px-3 py-8 text-center text-sm text-mute">Nothing in your archive matches “{q}”.</p>}
        {groups.map(([k, hits]) => (
          <Command.Group key={k} heading={KIND_INFO[k].many} className={heading}>
            {hits.map((h) => (
              <Command.Item key={h.slug} value={h.slug} onSelect={() => go(`/archive/${h.slug}`, true)} className={item}>
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: KIND_INFO[k].color }} />
                <span className="min-w-0"><span className="block">{h.name}{h.matched && <span className="text-mute"> (also {h.matched})</span>}</span>
                  {h.snippet && <span className="block truncate text-xs text-mute">{h.snippet.split(/[⟦⟧]/).map((s, i) => (i % 2 ? <mark key={i} className="bg-transparent text-ink">{s}</mark> : s))}</span>}</span>
              </Command.Item>
            ))}
          </Command.Group>
        ))}
        {r.chapters.length > 0 && <Command.Group heading="Chapters" className={heading}>{r.chapters.map((c) => <Command.Item key={c.number} value={`ch-${c.number}`} className={item} onSelect={() => go(`/chapters?at=${c.number}`, true)}>Chapter {c.number}{c.title && <span className="text-mute">{c.title}</span>}</Command.Item>)}</Command.Group>}
        {r.notes.length > 0 && <Command.Group heading="Your notes" className={heading}>{r.notes.map((n) => <Command.Item key={n.id} value={`note-${n.id}`} className={item} onSelect={() => go(n.slug ? `/archive/${n.slug}` : "/journal", true)}><span className="truncate">{n.body}</span></Command.Item>)}</Command.Group>}
        {!q && recent.length > 0 && <Command.Group heading="Recent searches" className={heading}>{recent.map((x) => <Command.Item key={x} value={`recent-${x}`} className={item} onSelect={() => setQ(x)}>{x}</Command.Item>)}</Command.Group>}
        {pages.length > 0 && <Command.Group heading="Go to" className={heading}>{pages.map((p) => <Command.Item key={p.href} value={p.href} className={item} onSelect={() => go(p.href)}><span className="text-mute"><Icon name={p.icon} size={16} /></span>{p.label}<span className="ml-auto hidden text-xs text-mute sm:inline">{p.hint}</span></Command.Item>)}</Command.Group>}
      </Command.List>
    </Command.Dialog>
  );
}
