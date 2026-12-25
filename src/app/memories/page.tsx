import type { Metadata } from "next";
import { Directory } from "@/components/Directory";
import { PageHead } from "@/components/bits";
import { listEntities } from "@/lib/archive";
import { load } from "@/lib/load";

export const metadata: Metadata = { title: "Memory Archive" };
export default async function Page() {
  const { data } = await load(async (tx) => ({
    items: await listEntities(tx, ["memory"]),
    sealed: await tx<{ token: string; revealed_at: number }[]>`select * from reader.sealed_entities('memory')`,
  }));
  return (
    <>
      <PageHead title="Memory Archive">Weapons, armour, tools and charms granted by the Spell, with their owners and enchantments.</PageHead>
      <Directory kind="memory" items={[...data.items]} sealed={[...data.sealed]} filters={[{ key: "rank", label: "Rank" }, { key: "tier", label: "Tier" }, { key: "type", label: "Type" }, { key: "status", label: "Status" }]} chips={["rank", "type"]} empty="No Memories are recorded for your current chapter." />
    </>
  );
}
