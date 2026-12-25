import { PreviewForm } from "@/components/AdminTools";
import { coverage } from "@/lib/coverage";
import { sql } from "@/lib/db";
import { editorPage } from "@/lib/guard";
const T = ({ title, head, rows }: { title: string; head: string[]; rows: React.ReactNode[][] }) => <section className="panel overflow-x-auto p-5"><h2 className="font-serif text-2xl">{title}</h2><table className="mt-3 w-full text-sm"><thead><tr className="text-left text-xs text-mute">{head.map((h, i) => <th key={h} className={`py-1.5 font-normal ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i} className="border-t border-line">{r.map((c, j) => <td key={j} className={`py-2 ${j ? "pl-3 text-right tabular-nums" : ""}`}>{c ?? "—"}</td>)}</tr>)}</tbody></table></section>;
export default async function Page() {
  await editorPage();
  const c = await coverage(sql);
  return (
    <div className="space-y-5"><PreviewForm />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <T title="Published entries" head={["Category", "Entries", "Held back", "Facts"]} rows={c.byKind.map((r) => [r.kind, r.published, r.entries - r.published, r.facts])} />
        <T title="Visible by progress" head={["Chapter", "Entries", "Facts", "Relationships"]} rows={c.thresholds.map((r) => [r.chapter === 100000 ? "Full access" : r.chapter, r.entries, r.facts, r.relationships])} />
        <T title="Volumes" head={["Volume", "Chapters", "New entries", "Facts"]} rows={c.arcs.map((r) => [r.title, `${r.chapter_start}–${r.chapter_end ?? ""}`, r.new_entries, r.facts])} />
        <T title="Missing information" head={["Gap", "Count"]} rows={c.gaps.map((r) => [r.gap, r.n])} />
        <T title="Threshold basis" head={["Basis", "Records"]} rows={c.basis.map((r) => [r.basis, r.n])} />
        <T title="Relationships" head={["Type", "Count"]} rows={c.connections.map((r) => [r.type.replace(/_/g, " "), r.n])} />
        <T title="Sources" head={["Source", "Status", "Facts"]} rows={c.sources.map((r) => [r.title, r.availability, r.facts])} />
        <T title="Imports" head={["Run", "Status", "Added", "Updated", "Held"]} rows={c.runs.map((r) => [`#${r.id} ${r.origin.slice(0, 24)}`, r.status, r.inserted, r.updated, r.withheld])} /></div></div>
  );
}
