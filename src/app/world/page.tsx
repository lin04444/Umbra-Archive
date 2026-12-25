import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/bits";
import { SealedEntries } from "@/components/Sealed";
import { WorldMap, type Place } from "@/components/WorldMap";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "World Explorer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string }> }) {
  const { at } = await searchParams;
  const { data, ctx } = await load(async (tx) => ({
    places: await tx<Place[]>`select p.entity_id as id, p.map, p.x, p.y, p.radius, p.layer, p.precision, p.note, p.slug, p.name, p.summary, p.revealed_at,
      coalesce((select jsonb_object_agg(key, value) from reader.current_states s where s.entity_id = p.entity_id), '{}') as states from reader.placements p order by p.radius desc nulls last`,
    unplaced: await tx<{ slug: string; name: string }[]>`select slug, name from reader.entities e where kind = 'location' and not exists (select from reader.placements p where p.entity_id = e.id) order by name`,
    ties: await tx<{ a: string; b: string; type: string }[]>`select c.from_id as a, c.to_id as b, c.type from reader.connections c join reader.placements x on x.entity_id = c.from_id join reader.placements y on y.entity_id = c.to_id where c.superseded_at is null`,
    sealed: await tx<{ token: string; revealed_at: number }[]>`select * from reader.sealed_entities('location')`,
  }));
  return (
    <>
      <PageHead title="World Explorer">The novel gives no survey map. Positions here are a diagram of what belongs together, and each marker says how certain its place is.</PageHead>
      {data.places.length ? <WorldMap places={[...data.places]} ties={[...data.ties]} start={at} limit={Math.min(ctx.limit, Math.max(...data.places.map((p) => p.revealed_at)))} /> : <Empty title="The map is still dark">No places are recorded for your current chapter.</Empty>}
      {data.unplaced.length > 0 && <section className="mt-10"><h2 className="font-serif text-2xl">Known, but not placed</h2><p className="mt-3 flex flex-wrap gap-2">{data.unplaced.map((u) => <a key={u.slug} href={`/archive/${u.slug}`} className="chip min-h-8 hover:text-ink">{u.name}</a>)}</p></section>}
      <SealedEntries items={[...data.sealed]} />
    </>
  );
}
