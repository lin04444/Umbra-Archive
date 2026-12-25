"use client";
import dynamic from "next/dynamic";
// React Flow is large, so it loads only on the pages that draw a graph.
export const GraphLoader = dynamic(() => import("./KnowledgeGraph").then((m) => m.KnowledgeGraph), { ssr: false, loading: () => <div className="panel grid h-[70vh] place-items-center text-mute">Drawing the graph…</div> });
export const CanvasLoader = dynamic(() => import("./TheoryCanvas").then((m) => m.TheoryCanvas), { ssr: false, loading: () => <div className="panel grid h-[60vh] place-items-center text-mute">Opening the canvas…</div> });
