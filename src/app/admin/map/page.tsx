import { MapEditor } from "@/components/AdminTools";
import { sql } from "@/lib/db";
import { editorPage } from "@/lib/guard";
export default async function Page() {
  await editorPage();
  const places = await sql<{ id: string; map: string | null; x: number | null; y: number | null; radius: number | null; layer: string | null; precision: string | null }[]>`select e.id, p.map, p.x, p.y, p.radius, p.layer, p.precision from entities e left join map_placements p on p.entity_id = e.id where e.kind = 'location' and e.editorial <> 'rejected' order by e.id`;
  return <MapEditor places={[...places]} />;
}
