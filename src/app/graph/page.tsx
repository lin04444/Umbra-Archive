import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/bits";
import { GraphLoader } from "@/components/GraphLoader";
import type { GEdge, GNode } from "@/components/KnowledgeGraph";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Knowledge Graph" };
export default async function Page({ searchParams }: { searchParams: Promise<{ focus?: string }> }) {
  const { focus } = await searchParams;
  const { data } = await load(async (tx) => ({
    nodes: await tx<GNode[]>`select id, slug, name, kind, revealed_at from reader.entities order by featured desc, name`,
    edges: await tx<GEdge[]>`select c.id, c.from_id as a, c.to_id as b, c.type, c.label, c.inverse_label as inverse, c.family, c.superseded_at is not null as past from reader.connections c`,
  }));
  return (
    <>
      <PageHead title="Knowledge Graph">Start from one entry and open outwards. Select a node to see its links, or double-click it to expand.</PageHead>
      {data.edges.length ? <GraphLoader nodes={[...data.nodes]} edges={[...data.edges]} focus={focus} /> : <Empty title="No connections yet">Nothing you know so far is connected.</Empty>}
    </>
  );
}
