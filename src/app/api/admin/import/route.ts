import { z } from "zod";
import { HttpError, route } from "@/lib/api";
import { editor } from "@/lib/admin";
import { sql } from "@/lib/db";
import { csvToDataset } from "@/lib/csv";
import { DatasetInput } from "../../../../../pipeline/lib/format";
import { importDataset } from "../../../../../pipeline/lib/importer";

export const POST = route(z.object({ format: z.enum(["json", "csv"]), content: z.string().max(10_000_000) }), async (b) => {
  const { user } = await editor();
  let raw: unknown;
  try { raw = b.format === "json" ? JSON.parse(b.content) : csvToDataset(b.content); }
  catch (e) { throw new HttpError(400, `The file could not be read: ${(e as Error).message}`); }
  const d = DatasetInput.parse(raw);
  // An upload may refer to what the archive already holds, so known sources count as declared.
  const known = await sql`select id, title, url, kind, license, permission, availability, attribution from sources`;
  const have = new Set(d.sources.map((s) => s.id));
  d.sources.push(...(known.filter((s) => !have.has(s.id)) as never[]));
  const r = await importDataset(sql, d, { origin: `upload:${user.id}` });
  return { ...r, issues: r.issues.slice(0, 200) };
});
