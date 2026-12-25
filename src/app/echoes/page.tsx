import type { Metadata } from "next";
import { Directory } from "@/components/Directory";
import { PageHead } from "@/components/bits";
import { listEntities } from "@/lib/archive";
import { load } from "@/lib/load";

export const metadata: Metadata = { title: "Echo Archive" };
export default async function Page() {
  const { data } = await load(async (tx) => ({
    items: await listEntities(tx, ["echo"]),
    sealed: await tx<{ token: string; revealed_at: number }[]>`select * from reader.sealed_entities('echo')`,
  }));
  return (
    <>
      <PageHead title="Echo Archive">The likenesses of slain creatures, bound to whoever earned them.</PageHead>
      <Directory kind="echo" items={[...data.items]} sealed={[...data.sealed]} filters={[{ key: "rank", label: "Rank" }, { key: "class", label: "Class" }, { key: "form", label: "Form" }, { key: "status", label: "Status" }]} chips={["rank", "class", "form"]} empty="No Echoes are recorded for your current chapter." />
    </>
  );
}
