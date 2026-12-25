import type { Metadata } from "next";
import Link from "next/link";
import { Directory } from "@/components/Directory";
import { PageHead } from "@/components/bits";
import { listEntities } from "@/lib/archive";
import { load } from "@/lib/load";

export const metadata: Metadata = { title: "Bestiary" };
const RANKS = ["Dormant", "Awakened", "Fallen", "Corrupted", "Great", "Cursed", "Unholy"], CLASSES = ["Beast", "Monster", "Demon", "Devil", "Tyrant", "Terror", "Titan"];

export default async function Page({ searchParams }: { searchParams: Promise<{ rank?: string; class?: string }> }) {
  const want = await searchParams;
  const { data } = await load(async (tx) => ({
    items: await listEntities(tx, ["creature"]),
    sealed: await tx<{ token: string; revealed_at: number }[]>`select * from reader.sealed_entities('creature')`,
  }));
  const at = (r: string, c: string) => data.items.filter((e) => e.states.rank?.[0] === r && e.states.class?.[0] === c);
  // Only ranks and classes the reader has met appear, so the table itself gives nothing away.
  const ranks = RANKS.filter((r) => data.items.some((e) => e.states.rank?.[0] === r)), classes = CLASSES.filter((c) => data.items.some((e) => e.states.class?.[0] === c));
  const items = data.items.filter((e) => (!want.rank || e.states.rank?.[0] === want.rank) && (!want.class || e.states.class?.[0] === want.class));
  return (
    <>
      <PageHead title="Bestiary">Nightmare Creatures sorted by the two measures the Spell gives them: rank for the state of the soul, class for its complexity.</PageHead>
      {ranks.length > 0 && classes.length > 0 && (
        <section className="panel mb-8 overflow-x-auto p-4" aria-label="Classification table">
          <table className="w-full min-w-[34rem] border-separate border-spacing-1 text-sm">
            <thead><tr><td />{classes.map((c) => <th key={c} scope="col" className="px-2 py-1 text-center text-xs font-normal text-mute">{c}</th>)}</tr></thead>
            <tbody>{ranks.map((r) => (
              <tr key={r}><th scope="row" className="pr-3 text-right text-xs font-normal text-mute">{r}</th>
                {classes.map((c) => { const n = at(r, c).length, on = want.rank === r && want.class === c;
                  return <td key={c} className="p-0">{n ? <Link href={on ? "/bestiary" : `/bestiary?rank=${r}&class=${c}`} scroll={false} aria-label={`${n} ${r} ${c}`} aria-current={on || undefined} className={`grid h-10 place-items-center rounded-lg border tabular-nums transition-colors hover:border-silver/60 ${on ? "border-silver" : "border-transparent"}`} style={{ background: `rgb(154 106 124 / ${Math.min(0.16 + n * 0.07, 0.75)})` }}>{n}</Link> : <span className="block h-10 rounded-lg bg-white/[0.02]" />}</td>; })}
              </tr>))}</tbody>
          </table>
          {want.rank && <p className="mt-3 text-sm text-mute">Showing {want.rank} {want.class}. <Link className="link" href="/bestiary" scroll={false}>Show all</Link></p>}
        </section>
      )}
      <Directory key={`${want.rank}${want.class}`} kind="creature" items={items} sealed={[...data.sealed]} filters={[{ key: "rank", label: "Rank" }, { key: "class", label: "Class" }, { key: "habitat", label: "Habitat" }, { key: "status", label: "Status" }]} chips={["rank", "class"]} empty="No creatures are recorded for your current chapter." />
    </>
  );
}
