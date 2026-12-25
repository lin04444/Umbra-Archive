import { Records } from "@/components/AdminRecords";
import { EDITABLE } from "@/lib/admin";
import { sql } from "@/lib/db";
import { editorPage } from "@/lib/guard";
export default async function Page({ searchParams }: { searchParams: Promise<{ table?: string; id?: string }> }) {
  await editorPage();
  const { table, id } = await searchParams;
  const [types, sources, attributes] = await Promise.all([sql`select key from connection_types order by key`, sql`select id from sources order by id`, sql`select distinct key from attribute_definitions order by key`]);
  return <Records columns={EDITABLE as never} types={types.map((t) => t.key)} sources={sources.map((s) => s.id)} attributes={attributes.map((a) => a.key)} start={{ table: table && table in EDITABLE ? table : "entities", q: id ?? "" }} />;
}
