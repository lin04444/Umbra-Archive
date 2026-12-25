"use client";
import "@xyflow/react/dist/style.css";
import { addEdge, Background, Controls, Handle, Position, ReactFlow, ReactFlowProvider, useEdgesState, useNodesState, useReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { useEffect, useRef, useState } from "react";
import type { Fact, SearchHit } from "@/lib/archive";
import { api, attempt } from "@/lib/client";
import { KIND_INFO } from "@/lib/kinds";
import { EntityPicker } from "./EntityPicker";
import type { TEdge, TNode } from "./TheoryEditor";

type D = Omit<TNode, "id" | "x" | "y"> & { edit?: (text: string) => void };
function Piece({ data, selected }: NodeProps<Node<D>>) {
  const c = data.kind === "entity" ? KIND_INFO[data.entity_kind ?? "concept"].color : data.kind === "evidence" ? "#7f9c9a" : "#b39a68";
  return (
    <div className={`w-52 rounded-xl border bg-ground p-3 text-sm shadow-xl ${selected ? "border-silver" : ""}`} style={{ borderColor: selected ? undefined : `${c}66` }}>
      <Handle type="target" position={Position.Left} /><Handle type="source" position={Position.Right} />
      <p className="text-xs" style={{ color: c }}>{data.kind === "entity" ? KIND_INFO[data.entity_kind ?? "concept"].one : data.kind === "evidence" ? `Archive evidence: ${data.name}` : "My note"}</p>
      {data.kind === "note" ? <textarea className="nodrag mt-1 w-full resize-none bg-transparent outline-none" aria-label="Note text" rows={3} placeholder="Write a thought" value={data.text} maxLength={2000} onChange={(e) => data.edit?.(e.target.value)} /> : <p className={data.kind === "entity" ? "font-serif text-xl leading-tight" : "mt-1 line-clamp-6"}>{data.text}</p>}
    </div>
  );
}
const nodeTypes = { piece: Piece };

function Canvas({ id, nodes: n0, edges: e0, readOnly }: { id: string; nodes: TNode[]; edges: TEdge[]; readOnly: boolean }) {
  const flow = useReactFlow(), first = useRef(true), wrap = useRef<HTMLDivElement>(null);
  const edit = (nid: string) => (text: string) => setNodes((l) => l.map((n) => (n.id === nid ? { ...n, data: { ...n.data, text } } : n)));
  const make = (t: TNode): Node<D> => { const { id: nid, x, y, ...d } = t; return { id: nid, type: "piece", position: { x, y }, data: { ...d, edit: edit(nid) } }; };
  const [nodes, setNodes, onNodes] = useNodesState<Node<D>>([]), [edges, setEdges, onEdges] = useEdgesState<Edge>(e0.map((e) => ({ id: e.id, source: e.from, target: e.to, label: e.label })));
  const [label, setLabel] = useState(""), [evidence, setEvidence] = useState<{ hit: SearchHit; eid: string; facts: Fact[] } | null>(null);
  useEffect(() => { setNodes(n0.map(make)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const snapshot = JSON.stringify([nodes.map((n) => [n.id, n.data.kind, n.data.entity_id, n.data.fact_id, n.data.text, Math.round(n.position.x), Math.round(n.position.y)]), edges.map((e) => [e.id, e.source, e.target, e.label])]);
  useEffect(() => {
    if (readOnly) return;
    if (first.current) { if (nodes.length === n0.length) first.current = false; return; }
    const t = setTimeout(() => attempt(() => api(`theories/${id}`, "PATCH", { nodes: nodes.map((n) => ({ id: n.id, kind: n.data.kind, entity_id: n.data.entity_id, fact_id: n.data.fact_id, text: n.data.kind === "note" ? n.data.text : "", x: n.position.x, y: n.position.y })), edges: edges.map((e) => ({ id: e.id, from: e.source, to: e.target, label: String(e.label ?? "") })) })), 900);
    return () => clearTimeout(t);
  }, [snapshot]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = (t: Partial<TNode> & { kind: TNode["kind"]; text: string }) => { const b = wrap.current!.getBoundingClientRect(), p = flow.screenToFlowPosition({ x: b.left + b.width / 2 - 100 + Math.random() * 60, y: b.top + b.height / 2 - 50 + Math.random() * 60 }); setNodes((l) => [...l, make({ id: crypto.randomUUID(), entity_id: null, fact_id: null, ...p, ...t })]); };
  const pick = (h: SearchHit) => void attempt(async () => { const r = await api<{ entity: { id: string }; facts: Fact[] }>(`entities/${h.slug}`); setEvidence({ hit: h, eid: r.entity.id, facts: r.facts }); });
  const chosen = edges.find((e) => e.selected);
  return (
    <div className="grid overflow-hidden rounded-2xl border border-line lg:grid-cols-[1fr_18rem]">
      <div ref={wrap} className="h-[65vh] bg-abyss">
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ maxZoom: 1 }} minZoom={0.15} nodesDraggable={!readOnly} nodesConnectable={!readOnly} onNodesChange={readOnly ? undefined : onNodes} onEdgesChange={readOnly ? undefined : onEdges} deleteKeyCode={readOnly ? null : ["Delete", "Backspace"]}
          onConnect={(c) => setEdges((l) => addEdge({ ...c, id: crypto.randomUUID(), label }, l))}><Background gap={28} color="rgb(188 196 212 / 0.16)" /><Controls /></ReactFlow>
      </div>
      <div className="space-y-4 overflow-y-auto border-t border-line bg-ground p-4 text-sm lg:max-h-[65vh] lg:border-l lg:border-t-0">
        {readOnly ? <p className="text-mute">Read-only at your current chapter.</p> : <>
          <button className="btn w-full" onClick={() => add({ kind: "note", text: "" })}>Add a note</button>
          <EntityPicker label="Link from the archive" onPick={pick} />
          {evidence && <div className="rounded-xl border border-line p-3"><p className="font-serif text-lg">{evidence.hit.name}</p><button className="btn mt-2 w-full !min-h-9" onClick={() => add({ kind: "entity", entity_id: evidence.eid, text: evidence.hit.name, name: evidence.hit.name, entity_kind: evidence.hit.kind })}>Add this entry</button><p className="mt-3 text-xs text-mute">Or attach one of its facts as evidence</p><ul className="max-h-56 overflow-y-auto">{evidence.facts.map((f) => <li key={f.id}><button className="w-full border-b border-line py-2 text-left text-xs text-mute hover:text-ink" onClick={() => add({ kind: "evidence", entity_id: evidence.eid, fact_id: f.id, text: f.body, name: evidence.hit.name, entity_kind: evidence.hit.kind })}>{f.body}</button></li>)}</ul></div>}
          <label className="block text-mute">{chosen ? "Label of the selected link" : "Label for the next link"}<input className="field mt-1" maxLength={120} value={chosen ? String(chosen.label ?? "") : label} onChange={(e) => (chosen ? setEdges((l) => l.map((x) => (x.id === chosen.id ? { ...x, label: e.target.value } : x))) : setLabel(e.target.value))} /></label>
          <p className="text-xs text-mute">Drag from the right edge of one piece to the left edge of another to link them. Press Delete to remove what is selected. Changes save on their own.</p></>}
      </div>
    </div>
  );
}
export function TheoryCanvas(p: { id: string; nodes: TNode[]; edges: TEdge[]; readOnly: boolean }) { return <ReactFlowProvider><Canvas {...p} /></ReactFlowProvider>; }
