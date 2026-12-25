"use client";
import { ArrowUp, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, attempt } from "@/lib/client";
import type { Passage } from "@/lib/retrieval";

export interface Msg { role: "user" | "assistant"; content: string; citations?: Passage[] }
const Cites = ({ list }: { list: Passage[] }) => <ol className="mt-4 space-y-2 border-t border-line pt-3 text-sm">{list.map((p) => <li key={p.n} className="grid grid-cols-[2rem_1fr] text-mute"><span className="tabular-nums">[{p.n}]</span><span><Link href={`/archive/${p.slug}`} className="link">{p.name}</Link>, ch. {p.revealed_at}{p.info !== "confirmed" && <b className="ml-1 font-normal text-gold">{p.info}</b>}. {p.body}</span></li>)}</ol>;

export function Assistant({ configured, id, initial, list, suggestions }: { configured: boolean; id: string | null; initial: Msg[]; list: { id: string; title: string }[]; suggestions: string[] }) {
  const [msgs, setMsgs] = useState(initial), [q, setQ] = useState(""), [busy, setBusy] = useState(false), [conv, setConv] = useState(id), [found, setFound] = useState<{ q: string; p: Passage[] } | null>(null);
  const end = useRef<HTMLDivElement>(null), router = useRouter();
  useEffect(() => { if (msgs.length) end.current?.scrollIntoView({ block: "end" }); }, [msgs]);
  const ask = async (question: string) => {
    if (question.trim().length < 3 || busy) return;
    setBusy(true); setQ("");
    if (configured) setMsgs((m) => [...m, { role: "user", content: question }]);
    const ok = await attempt(async () => {
      const r = await api<{ configured: boolean; passages: Passage[]; answer: string; citations: Passage[]; conversation: string }>("assistant", "POST", { question, conversation: conv });
      if (!r.configured) return setFound({ q: question, p: r.passages });
      setConv(r.conversation); setMsgs((m) => [...m, { role: "assistant", content: r.answer, citations: r.citations }]); router.refresh();
    });
    if (!ok) { setQ(question); setMsgs((m) => (m.at(-1)?.role === "user" ? m.slice(0, -1) : m)); }
    setBusy(false);
  };
  const box = (
    <form className="mt-5 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
      <textarea rows={2} className="field !min-h-14" maxLength={1000} aria-label="Your question" placeholder="Ask about anything you have read" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(q); } }} />
      <button className="btn btn-main !h-14 !w-14 !p-0" aria-label={configured ? "Ask" : "Search"} disabled={busy || q.trim().length < 3}><ArrowUp size={18} /></button>
    </form>);
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_17rem]">
      <div>
        {!configured && <section className="panel mb-6 border-gold/30 p-6"><h2 className="font-serif text-2xl">No AI provider is connected</h2><p className="mt-1 max-w-[62ch] text-sm text-mute">Questions below return matching archive records instead of a written answer. To enable answers, set these on the server and restart:</p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-abyss p-4 text-xs leading-relaxed text-silver">{"AI_PROVIDER=ollama        # or anthropic, openai\nAI_MODEL=<model name>\nAI_API_KEY=               # not needed for Ollama"}</pre></section>}
        {!msgs.length && !found && <div className="flex flex-wrap gap-2">{suggestions.map((s) => <button key={s} className="chip !min-h-10 !text-sm" onClick={() => ask(s)}>{s}</button>)}</div>}
        <div className="space-y-6" aria-live="polite">{msgs.map((m, i) => m.role === "user" ? <p key={i} className="ml-auto w-fit max-w-[80%] rounded-2xl bg-white/[0.07] px-5 py-3">{m.content}</p> : <div key={i} className="panel p-6"><p className="prose-lore whitespace-pre-wrap">{m.content}</p>{!!m.citations?.length && <Cites list={m.citations} />}</div>)}
          {busy && <p className="text-sm text-mute">Searching your archive…</p>}
          {found && !busy && <section className="panel p-6"><h2 className="font-serif text-2xl">Archive records for “{found.q}”</h2>{found.p.length ? <Cites list={found.p.slice(0, 14)} /> : <p className="mt-2 text-sm text-mute">No record at your chapter matches. Try a name or a more specific term.</p>}</section>}<div ref={end} /></div>
        {box}
      </div>
      {list.length > 0 && <aside><div className="flex items-center justify-between"><h2 className="text-sm text-mute">Conversations</h2><Link href="/assistant" className="link text-sm">New</Link></div><ul className="mt-2">{list.map((l) => <li key={l.id} className="flex items-center border-b border-line"><Link href={`/assistant?c=${l.id}`} aria-current={l.id === conv ? "page" : undefined} className="min-w-0 flex-1 truncate py-2.5 text-sm text-mute hover:text-ink aria-[current]:text-ink">{l.title}</Link><button className="icon-btn" aria-label={`Delete ${l.title}`} onClick={() => attempt(async () => { await api("assistant", "DELETE", { id: l.id }); if (l.id === conv) router.push("/assistant"); router.refresh(); }, "Conversation deleted.")}><Trash2 size={13} /></button></li>)}</ul></aside>}
    </div>
  );
}
