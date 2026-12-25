import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, Portrait } from "@/components/bits";
import { ComparePicker } from "@/components/ComparePicker";
import { entityHead, type EntityCard, type State } from "@/lib/archive";
import { load } from "@/lib/load";

export const metadata: Metadata = { title: "Compare" };
export default async function Page({ searchParams }: { searchParams: Promise<{ of?: string }> }) {
  const slugs = ((await searchParams).of ?? "").split(",").filter(Boolean).slice(0, 3);
  const { data } = await load(async (tx) => {
    const out: { e: EntityCard; states: State[]; links: { id: string; name: string; slug: string }[] }[] = [];
    for (const slug of slugs) {
      const e = await entityHead(tx, slug);
      if (e) out.push({ e, states: [...(await tx<State[]>`select * from reader.current_states where entity_id = ${e.id} order by position`)],
        links: [...(await tx<{ id: string; name: string; slug: string }[]>`select distinct o.id, o.name, o.slug from reader.connections c join reader.entities o on o.id in (c.from_id, c.to_id) and o.id <> ${e.id} where ${e.id} in (c.from_id, c.to_id) order by o.name`)] });
    }
    return out;
  });
  const labels = [...new Map(data.flatMap((d) => d.states.map((s) => [s.key, s.label]))).entries()];
  const shared = data.length > 1 ? data[0].links.filter((l) => data.every((d) => d.links.some((x) => x.id === l.id))) : [];
  return (
    <>
      <PageHead title="Compare">Side by side, using only what you know at your chapter.</PageHead>
      <ComparePicker current={data.map((d) => d.e.slug)} kind={data[0]?.e.kind} />
      {!data.length ? <Empty title="Nothing chosen">Search above, or use the compare button on any card.</Empty> : (
        <div className="panel overflow-x-auto"><table className="w-full min-w-[38rem] table-fixed text-sm">
          <thead><tr><td className="w-36" />{data.map(({ e }) => <th key={e.id} scope="col" className="p-5 text-left align-bottom font-normal"><Portrait e={e} className="mb-3 h-24 w-24 rounded-xl" /><Link href={`/archive/${e.slug}`} className="font-serif text-2xl hover:underline">{e.name}</Link><p className="mt-1 text-mute">{e.summary}</p></th>)}</tr></thead>
          <tbody className="divide-y divide-line border-t border-line">{labels.map(([k, label]) => <tr key={k}><th scope="row" className="p-5 text-left align-top font-normal text-mute">{label}</th>{data.map((d) => <td key={d.e.id} className="p-5 align-top">{d.states.filter((s) => s.key === k).map((s) => s.value).join(", ") || <span className="text-mute">Not known</span>}</td>)}</tr>)}
            <tr><th scope="row" className="p-5 text-left font-normal text-mute">First seen</th>{data.map((d) => <td key={d.e.id} className="p-5">Chapter {d.e.revealed_at}</td>)}</tr></tbody>
        </table></div>)}
      {shared.length > 0 && <section className="mt-8"><h2 className="font-serif text-2xl">In common</h2><p className="mt-2 flex flex-wrap gap-2">{shared.map((s) => <Link key={s.id} href={`/archive/${s.slug}`} className="chip min-h-8 hover:text-ink">{s.name}</Link>)}</p></section>}
    </>
  );
}
