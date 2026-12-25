import type { Metadata } from "next";
import { Directory } from "@/components/Directory";
import { FactionMap, type FactionLink } from "@/components/FactionMap";
import { PageHead } from "@/components/bits";
import { listEntities } from "@/lib/archive";
import { load } from "@/lib/load";

export const metadata: Metadata = { title: "Factions" };
export default async function Page() {
  const { data } = await load(async (tx) => ({
    items: await listEntities(tx, ["faction"]),
    sealed: await tx<{ token: string; revealed_at: number }[]>`select * from reader.sealed_entities('faction')`,
    links: await tx<FactionLink[]>`
      select c.from_id, c.to_id, c.label, c.type, a.name as a, b.name as b, a.kind as ak, b.kind as bk, a.slug as asl, b.slug as bsl
      from reader.connections c join reader.entities a on a.id = c.from_id join reader.entities b on b.id = c.to_id
      where c.superseded_at is null and (a.kind = 'faction' or b.kind = 'faction') and a.kind in ('faction','character') and b.kind in ('faction','character')`,
  }));
  return (
    <>
      <PageHead title="Factions">Clans, governments and orders. Choose one in the diagram to see its people and how it stands with the others.</PageHead>
      {data.links.length > 0 && <FactionMap factions={data.items.map((f) => ({ id: f.id, slug: f.slug, name: f.name }))} links={[...data.links]} />}
      <Directory kind="faction" items={[...data.items]} sealed={[...data.sealed]} filters={[{ key: "type", label: "Type" }, { key: "status", label: "Status" }]} chips={["type", "leader"]} empty="No factions are recorded for your current chapter." />
    </>
  );
}
