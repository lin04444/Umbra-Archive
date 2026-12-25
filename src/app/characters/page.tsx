import type { Metadata } from "next";
import { Directory } from "@/components/Directory";
import { PageHead } from "@/components/bits";
import { listEntities } from "@/lib/archive";
import { load } from "@/lib/load";

export const metadata: Metadata = { title: "Characters" };
export default async function Page() {
  const { data } = await load(async (tx) => ({
    items: await listEntities(tx, ["character"]),
    sealed: await tx<{ token: string; revealed_at: number }[]>`select * from reader.sealed_entities('character')`,
  }));
  return (
    <>
      <PageHead title="Characters">Everyone you have met, as you know them at your chapter. Profiles change as you read on.</PageHead>
      <Directory kind="character" items={[...data.items]} sealed={[...data.sealed]} filters={[{ key: "rank", label: "Rank" }, { key: "affiliation", label: "Affiliation" }, { key: "class", label: "Class" }, { key: "species", label: "Species" }, { key: "status", label: "Status" }]} chips={["rank", "affiliation"]} empty="No characters are recorded for your current chapter. Update your progress to open more of the archive." />
    </>
  );
}
