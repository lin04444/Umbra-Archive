import { ImportForm } from "@/components/AdminTools";
import { sql } from "@/lib/db";
import { editorPage } from "@/lib/guard";
export default async function Page() {
  await editorPage();
  const log = await sql`select m.id, m.run_id, m.level, m.record_type, m.record_id, m.message from import_messages m where run_id = (select max(id) from import_runs) order by level, id limit 200`;
  const versions = await sql`select version, checksum, dataset, imported_at from dataset_versions order by id desc limit 10`;
  return (
    <div className="grid gap-5 lg:grid-cols-2"><ImportForm />
      <section className="panel p-6"><h2 className="font-serif text-2xl">Export</h2><p className="mt-1 text-sm text-mute">Published records in the format the importer reads.</p><div className="mt-4 flex gap-2"><a className="btn" href="/api/admin/export?format=json" download>JSON</a><a className="btn" href="/api/admin/export?format=csv" download>CSV</a></div><h3 className="mt-6 text-sm text-mute">Dataset versions</h3><ul className="text-sm">{versions.map((v) => <li key={v.checksum + v.imported_at} className="flex justify-between border-b border-line py-2"><span>{v.version}</span><span className="text-mute">{v.checksum.slice(0, 8)}, {v.imported_at.toISOString().slice(0, 16).replace("T", " ")}</span></li>)}</ul></section>
      <section className="panel p-6 lg:col-span-2"><h2 className="font-serif text-2xl">Last import log</h2>{log.length ? <ul className="mt-3 max-h-[50vh] overflow-y-auto text-sm">{log.map((l) => <li key={l.id} className="grid gap-x-4 border-b border-line py-2 md:grid-cols-[5rem_9rem_1fr]"><span className={l.level === "error" ? "text-[#d6a59b]" : "text-gold"}>{l.level}</span><span className="text-mute">{l.record_type}</span><span className="break-words">{l.record_id}: {l.message}</span></li>)}</ul> : <p className="mt-2 text-sm text-mute">Nothing to report.</p>}</section></div>
  );
}
