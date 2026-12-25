"use client";
import "@xyflow/react/dist/style.css";
import { Background, Controls, Handle, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { Maximize, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SearchHit } from "@/lib/archive";
import { forceLayout, shortestPath, type Pt } from "@/lib/layout";
import { KIND_INFO, KINDS, type Kind } from "@/lib/kinds";
import { EntityPicker } from "./EntityPicker";

export interface GNode { id: string; slug: string; name: string; kind: Kind; revealed_at: number }
export interface GEdge { id: string; a: string; b: string; type: string; label: string; inverse: string; family: string; past: boolean }
type D = { name: string; kind: Kind; hidden: number; on: boolean; dim: boolean };
const FAMILY: Record<string, string> = { personal: "Personal", membership: "Membership", place: "Place", ownership: "Ownership", event: "Event", power: "Power", other: "Other" };

function Dot({ data }: NodeProps<Node<D>>) {
  const c = KIND_INFO[data.kind].color;
  return (
    <div className="group flex w-28 flex-col items-center transition-opacity" style={{ opacity: data.dim ? 0.22 : 1 }}>
      <Handle type="target" position={Position.Top} className="!left-1/2 !top-3 !opacity-0" isConnectable={false} /><Handle type="source" position={Position.Top} className="!left-1/2 !top-3 !opacity-0" isConnectable={false} />
      <span className="grid h-6 w-6 place-items-center rounded-full border text-[10px] tabular-nums transition-shadow" style={{ borderColor: c, background: data.on ? c : "var(--ground)", color: data.on ? "#0b0c10" : c, boxShadow: data.on ? `0 0 22px ${c}88` : undefined }}>{data.hidden > 0 ? `+${data.hidden}` : ""}</span>
      <span className="mt-1 max-w-28 text-center text-xs leading-tight" style={{ textShadow: "0 0 5px var(--abyss),0 0 5px var(--abyss)" }}>{data.name}</span>
    </div>
  );
}
const nodeTypes = { dot: Dot };

function Graph({ nodes, edges, focus }: { nodes: GNode[]; edges: GEdge[]; focus?: string }) {
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]), bySlug = useMemo(() => new Map(nodes.map((n) => [n.slug, n])), [nodes]);
  const [kinds, setKinds] = useState<Kind[]>([...KINDS]), [families, setFamilies] = useState(Object.keys(FAMILY)), [past, setPast] = useState(true);
  const live = useMemo(() => edges.filter((e) => families.includes(e.family) && (past || !e.past) && kinds.includes(byId.get(e.a)!.kind) && kinds.includes(byId.get(e.b)!.kind)), [edges, families, past, kinds, byId]);
  const adj = useMemo(() => { const m = new Map<string, Set<string>>(); for (const e of live) { if (!m.has(e.a)) m.set(e.a, new Set()); if (!m.has(e.b)) m.set(e.b, new Set()); m.get(e.a)!.add(e.b); m.get(e.b)!.add(e.a); } return m; }, [live]);
  const busiest = useMemo(() => { const d = new Map<string, number>(); for (const e of edges) { d.set(e.a, (d.get(e.a) ?? 0) + 1); d.set(e.b, (d.get(e.b) ?? 0) + 1); } return [...d].sort((a, b) => b[1] - a[1]).map(([id]) => id); }, [edges]);
  const root = (focus && bySlug.get(focus)?.id) || busiest[0];
  const [open, setOpen] = useState<string[]>([root]), [full, setFull] = useState<string[]>([]), [all, setAll] = useState(false), [sel, setSel] = useState<string | null>(root), [ends, setEnds] = useState<[string | null, string | null]>([null, null]);
  const pos = useRef(new Map<string, Pt>()), box = useRef<HTMLDivElement>(null), flow = useReactFlow();
  const path = useMemo(() => (ends[0] && ends[1] ? shortestPath(live, ends[0], ends[1]) : undefined), [ends, live]);
  const visible = useMemo(() => {
    if (path) return path.nodes;
    if (all) return busiest.filter((id) => adj.has(id)).slice(0, 260);
    const out = new Set<string>();
    for (const id of open) { if (!kinds.includes(byId.get(id)!.kind)) continue; out.add(id); [...(adj.get(id) ?? [])].sort((a, b) => busiest.indexOf(a) - busiest.indexOf(b)).slice(0, full.includes(id) ? 90 : innerWidth < 640 ? 9 : open.length > 1 ? 14 : 22).forEach((x) => out.add(x)); }
    return [...out];
  }, [path, all, open, full, adj, busiest, kinds, byId]);

  const [rf, setRf] = useState<{ n: Node<D>[]; e: Edge[] }>({ n: [], e: [] });
  useEffect(() => {
    const set = new Set(visible), used = live.filter((e) => set.has(e.a) && set.has(e.b));
    if (path) path.nodes.forEach((id, i) => pos.current.set(id, { x: i * 210, y: (i % 2) * 70 }));
    else pos.current = forceLayout(visible, used, new Map([...pos.current].filter(([id]) => set.has(id))), all ? 105 : 150);
    const at = pos.current, near = sel ? adj.get(sel) : undefined;
    const pairs = Map.groupBy(used, (e) => [e.a, e.b].sort().join("|")); // several ties between two entries share one line
    setRf({
      n: visible.map((id) => { const v = byId.get(id)!; return { id, type: "dot", position: at.get(id)!, data: { name: v.name, kind: v.kind, hidden: path || all ? 0 : [...(adj.get(id) ?? [])].filter((x) => !set.has(x)).length, on: id === sel, dim: all && !!sel && id !== sel && !near?.has(id) } }; }),
      e: [...pairs.values()].map((g) => { const e = g[0], hot = sel === e.a || sel === e.b; return { id: e.id, source: e.a, target: e.b, type: "straight", label: (hot && visible.length < 70) || path ? [...new Set(g.map((x) => x.label))].slice(0, 2).join(", ") : undefined, labelBgStyle: { fill: "var(--abyss)", fillOpacity: 0.85 }, labelStyle: { fill: "var(--mute)", fontSize: 10 }, animated: hot && visible.length < 60, style: { stroke: hot || path ? "var(--silver)" : undefined, strokeOpacity: hot || path ? 0.7 : all ? 0.3 : 0.5, strokeDasharray: g.every((x) => x.past) ? "4 4" : undefined } }; }),
    });
  }, [visible, live, sel, adj, all, path, byId]);
  const shape = visible.join();
  useEffect(() => { const t = setTimeout(() => flow.fitView({ duration: 500, padding: 0.15, maxZoom: 1.3 }), 60); return () => clearTimeout(t); }, [shape, flow]);

  const go = useCallback((id: string) => { setAll(false); setEnds([null, null]); pos.current = new Map(); setOpen([id]); setFull([]); setSel(id); }, []);
  const chosen = sel ? byId.get(sel) : undefined, ties = sel ? live.filter((e) => e.a === sel || e.b === sel) : [];
  const pickEnd = (i: 0 | 1) => (h: SearchHit) => { const id = bySlug.get(h.slug)?.id ?? null; setEnds((e) => (i ? [e[0], id] : [id, e[1]])); };
  const hiddenOf = (id: string) => { const set = new Set(visible); return full.includes(id) ? 0 : [...(adj.get(id) ?? [])].filter((x) => !set.has(x)).length; };
  const flip = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  return (
    <div ref={box} className="grid overflow-hidden rounded-2xl border border-line bg-abyss lg:h-[min(80vh,54rem)] lg:grid-cols-[1fr_20rem]">
      <div className="relative h-[62vh] lg:h-full">
        <ReactFlow nodes={rf.n} edges={rf.e} nodeTypes={nodeTypes} nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable minZoom={0.08} maxZoom={2.5} onlyRenderVisibleElements zoomOnDoubleClick={false}
          onNodeClick={(_, n) => setSel(n.id)} onNodeDoubleClick={(_, n) => !all && setOpen((o) => (o.includes(n.id) && o.length > 1 ? o.filter((x) => x !== n.id) : [...new Set([...o, n.id])]))} onPaneClick={() => setSel(null)}>
          <Background gap={42} size={1} color="rgb(188 196 212 / 0.14)" /><Controls showInteractive={false} />
        </ReactFlow>
        <div className="absolute left-3 top-3 flex gap-2"><button className="btn glass !min-h-9" aria-pressed={all} onClick={() => { pos.current = new Map(); setAll(!all); setEnds([null, null]); }}>{all ? "Back to focus" : "Show everything"}</button><button className="btn glass !min-h-9 !px-2.5" aria-label="Full screen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())}><Maximize size={15} /></button></div>
      </div>
      <div className="space-y-5 overflow-y-auto border-t border-line bg-ground p-4 lg:border-l lg:border-t-0">
        <EntityPicker label="Focus on an entry" onPick={(h) => { const n = bySlug.get(h.slug); if (n) go(n.id); }} />
        {chosen && <section><div className="flex items-start justify-between gap-2"><div><h2 className="font-serif text-2xl leading-tight">{chosen.name}</h2><p className="text-xs text-mute">{KIND_INFO[chosen.kind].one}, chapter {chosen.revealed_at}</p></div><button className="icon-btn" aria-label="Clear selection" onClick={() => setSel(null)}><X size={15} /></button></div>
          <div className="mt-3 flex flex-wrap gap-2">{!all && !path && <button className="btn !min-h-9" onClick={() => hiddenOf(chosen.id) && open.includes(chosen.id) ? setFull([...full, chosen.id]) : setOpen(open.includes(chosen.id) && open.length > 1 ? open.filter((x) => x !== chosen.id) : [...new Set([...open, chosen.id])])}>{open.includes(chosen.id) ? (hiddenOf(chosen.id) ? `Show ${hiddenOf(chosen.id)} more` : open.length > 1 ? "Collapse" : "Expand") : "Expand"}</button>}<button className="btn !min-h-9" onClick={() => go(chosen.id)}>Focus</button><Link className="btn !min-h-9" href={`/archive/${chosen.slug}`}>Open</Link></div>
          <ul className="mt-3 max-h-56 overflow-y-auto text-sm">{ties.map((e) => { const o = byId.get(e.a === sel ? e.b : e.a)!; return <li key={e.id} className="border-b border-line"><button className="flex min-h-9 w-full items-center justify-between gap-3 text-left hover:text-silver" onClick={() => { if (!all) setOpen([...new Set([...open, chosen.id])]); setSel(o.id); }}>{o.name}<span className="text-right text-xs text-mute">{e.a === sel ? e.label : e.inverse}</span></button></li>; })}</ul></section>}
        <section><h2 className="text-sm text-mute">Shortest path</h2><div className="mt-2 space-y-2"><EntityPicker label={ends[0] ? byId.get(ends[0])!.name : "From"} onPick={pickEnd(0)} /><EntityPicker label={ends[1] ? byId.get(ends[1])!.name : "To"} onPick={pickEnd(1)} /></div>
          {path && <p className="mt-2 text-sm">{path.nodes.length - 1} steps: {path.nodes.map((id) => byId.get(id)!.name).join(" → ")}</p>}{path === null && <p className="mt-2 text-sm text-mute">No path at your chapter with these filters.</p>}
          {(ends[0] || ends[1]) && <button className="btn btn-ghost !min-h-9 !px-0" onClick={() => { pos.current = new Map(); setEnds([null, null]); }}>Clear path</button>}</section>
        <section><h2 className="text-sm text-mute">Show</h2><div className="mt-2 flex flex-wrap gap-1.5">{KINDS.filter((k) => nodes.some((n) => n.kind === k)).map((k) => <button key={k} className="chip" aria-pressed={kinds.includes(k)} onClick={() => setKinds(flip(kinds, k))}><span className="h-2 w-2 rounded-full" style={{ background: KIND_INFO[k].color }} />{KIND_INFO[k].many}</button>)}</div>
          <h2 className="mt-4 text-sm text-mute">Connections</h2><div className="mt-2 flex flex-wrap gap-1.5">{Object.entries(FAMILY).map(([k, l]) => <button key={k} className="chip" aria-pressed={families.includes(k)} onClick={() => setFamilies(flip(families, k))}>{l}</button>)}<button className="chip" aria-pressed={past} onClick={() => setPast(!past)}>Ended</button></div></section>
      </div>
    </div>
  );
}
export function KnowledgeGraph(p: { nodes: GNode[]; edges: GEdge[]; focus?: string }) { return <ReactFlowProvider><Graph {...p} /></ReactFlowProvider>; }
