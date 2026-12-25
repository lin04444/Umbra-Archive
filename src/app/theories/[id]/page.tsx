import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TheoryEditor, type TheoryData } from "@/components/TheoryEditor";
import { communityEnabled } from "@/lib/community";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Theory" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data, user } = await load(async (tx) => {
    const [t] = await tx`select id, title, body, status, tags from theories where id = ${id} and written_at_chapter <= reader.chapter_limit()`;
    if (!t) return null;
    return {
      ...t,
      // Linked entries beyond the current chapter drop out of the join.
      nodes: await tx`select n.id, n.kind, n.entity_id, n.fact_id, n.x, n.y, case when n.kind = 'note' then n.text when n.kind = 'evidence' then f.body else e.name end as text, e.name, e.slug, e.kind as entity_kind
        from theory_nodes n left join reader.entities e on e.id = n.entity_id left join reader.facts f on f.id = n.fact_id where n.theory_id = ${id} and (n.entity_id is null or e.id is not null) and (n.fact_id is null or f.id is not null)`,
      edges: await tx`select id, from_node as "from", to_node as "to", label from theory_edges where theory_id = ${id}`,
      hidden: (await tx`select count(*)::int as n from theory_nodes n where theory_id = ${id} and ((entity_id is not null and not exists (select from reader.entities e where e.id = n.entity_id)) or (fact_id is not null and not exists (select from reader.facts f where f.id = n.fact_id)))`)[0].n,
      revisions: await tx`select id::text, title, body, status, to_char(at, 'DD Mon YYYY HH24:MI') as at from theory_revisions where theory_id = ${id} and written_at_chapter <= reader.chapter_limit() order by id desc limit 30`,
    } as unknown as TheoryData;
  });
  if (!data) notFound();
  return <TheoryEditor data={{ ...data, nodes: [...data.nodes], edges: [...data.edges], revisions: [...data.revisions] }} canShare={communityEnabled() && !!user && !user.is_guest} />;
}
