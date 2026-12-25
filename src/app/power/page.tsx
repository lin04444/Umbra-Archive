import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Info, PageHead } from "@/components/bits";
import { Ladder } from "@/components/Ladder";
import { listEntities, type EntityCard } from "@/lib/archive";
import { load } from "@/lib/load";

export const metadata: Metadata = { title: "Power System" };
const SYSTEMS = ["The Spell", "Aspects", "Attributes", "Flaws", "Aspect Legacies", "Soul Cores", "Ranks", "Classes", "Domains", "Memories & Echoes", "Sorcery", "Cosmology", "Other"];

export default async function Page() {
  const { data } = await load(async (tx) => ({
    concepts: await listEntities(tx, ["concept"]), abilities: await listEntities(tx, ["ability"]),
    wielders: await tx<{ to_id: string; name: string; slug: string }[]>`select c.to_id, e.name, e.slug from reader.connections c join reader.entities e on e.id = c.from_id where c.type = 'has_ability' and c.superseded_at is null`,
    ranks: await tx<{ kind: string; value: string; name: string; slug: string }[]>`select e.kind::text, s.value, e.name, e.slug from reader.current_states s join reader.entities e on e.id = s.entity_id where s.key in ('rank','class') and e.kind in ('character','creature') order by e.featured desc, e.name`,
    counts: await tx<{ value: string; n: number }[]>`select value, count(*)::int as n from reader.current_states where key = 'aspect_rank' group by 1`,
  }));
  const of = (s: string) => data.concepts.filter((c) => c.states.system?.[0] === s).sort((a, b) => Number(a.states.order?.[0] ?? 99) - Number(b.states.order?.[0] ?? 99));
  const step = (kind: string) => (c: EntityCard) => ({ slug: c.slug, name: c.name, summary: c.summary, examples: data.ranks.filter((r) => r.kind === kind && r.value === c.name.replace(/ \(.*\)$/, "")).slice(0, 8) });
  const human = of("Ranks").filter((c) => !/^(Fallen|Corrupted|Great|Cursed|Unholy)/.test(c.name)), corrupt = of("Ranks").filter((c) => /^(Fallen|Corrupted|Great|Cursed|Unholy)/.test(c.name));
  const systems = SYSTEMS.map((s) => [s, of(s)] as const).filter(([, c]) => c.length);
  if (!systems.length) return <><PageHead title="Power System" /><Empty title="Nothing discovered yet">No part of the power system is recorded for your current chapter.</Empty></>;
  return (
    <>
      <PageHead title="Power System">How the Spell measures, rewards and burdens those it chooses, as far as you have learned.</PageHead>
      <nav aria-label="Systems" className="mb-10 flex gap-1 overflow-x-auto border-b border-line pb-2">{systems.map(([s]) => <a key={s} href={`#${s.replace(/\W+/g, "-")}`} className="tab whitespace-nowrap">{s}</a>)}{data.abilities.length > 0 && <a href="#abilities" className="tab">Abilities</a>}</nav>
      <div className="space-y-16">
        {systems.map(([s, list]) => (
          <section key={s} id={s.replace(/\W+/g, "-")} className="scroll-mt-24"><h2 className="font-serif text-4xl">{s}</h2>
            {s === "Ranks" ? <div className="mt-6 grid gap-8 xl:grid-cols-2">{human.length > 0 && <Ladder title="Ascending path" steps={human.map(step("character"))} tone="var(--silver)" />}{corrupt.length > 0 && <Ladder title="Path of Corruption" steps={corrupt.map(step("creature"))} tone="#b07f76" />}</div>
              : s === "Classes" ? <div className="mt-6"><Ladder title="From simple to complex" steps={list.map(step("creature"))} tone="var(--gold)" /></div>
              : <div className={`mt-6 grid gap-x-10 gap-y-2 ${list.length > 1 ? "md:grid-cols-2" : ""}`}>{list.map((c) => <div key={c.id} className="border-t border-line py-4"><h3 className="font-serif text-2xl"><Link href={`/archive/${c.slug}`} className="hover:underline underline-offset-4">{c.name}</Link> <Info info={c.info} /></h3><p className="prose-lore mt-1 text-sm">{c.summary}</p></div>)}</div>}
          </section>))}
        {data.abilities.length > 0 && <section id="abilities" className="scroll-mt-24"><h2 className="font-serif text-4xl">Abilities</h2><p className="mt-2 text-mute">Known powers and who wields them.</p>
          <div className="panel mt-6 overflow-x-auto"><table className="w-full min-w-[40rem] text-sm"><thead><tr className="text-left text-xs text-mute"><th className="p-4 font-normal">Ability</th><th className="p-4 font-normal">Type</th><th className="p-4 font-normal">Wielder</th><th className="p-4 font-normal">What it does</th></tr></thead>
            <tbody className="divide-y divide-line border-t border-line">{data.abilities.map((a) => <tr key={a.id} className="align-top"><td className="p-4"><Link className="font-serif text-lg hover:underline" href={`/archive/${a.slug}`}>{a.name}</Link></td><td className="p-4 text-mute">{a.states.type?.join(", ")}</td><td className="p-4">{data.wielders.filter((w) => w.to_id === a.id).map((w) => <Link key={w.slug} className="link mr-2" href={`/archive/${w.slug}`}>{w.name}</Link>)}</td><td className="p-4 text-mute">{a.summary}</td></tr>)}</tbody></table></div></section>}
      </div>
    </>
  );
}
