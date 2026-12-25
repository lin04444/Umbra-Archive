import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/bits";
import { SealedEntries } from "@/components/Sealed";
import { Timeline } from "@/components/Timeline";
import { listArcs, listEvents } from "@/lib/archive";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Timeline" };
export default async function Page() {
  const { data } = await load(async (tx) => ({
    events: await listEvents(tx), arcs: await listArcs(tx), sealed: await tx<{ token: string; revealed_at: number }[]>`select * from reader.sealed_entities('event')`,
    steps: await tx<{ id: string; label: string; value: string; revealed_at: number; name: string; slug: string }[]>`select s.id, s.label, s.value, s.revealed_at, e.name, e.slug from reader.states s join reader.entities e on e.id = s.entity_id
      where e.kind = 'character' and s.key = 'rank' and s.revealed_at > e.revealed_at order by s.revealed_at`,
  }));
  return (
    <>
      <PageHead title="Timeline">Follow events as the novel tells them, or in the order they happened where the text gives one.</PageHead>
      {data.events.length ? <Timeline events={[...data.events]} arcs={[...data.arcs]} steps={[...data.steps]} /> : <Empty title="No events yet">No events are recorded for your current chapter.</Empty>}
      <SealedEntries items={[...data.sealed]} />
    </>
  );
}
