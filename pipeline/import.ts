import "../scripts/env";
import postgres from "postgres";
import { loadDataset } from "./lib/format";
import { importDataset } from "./lib/importer";
import { migrate } from "../scripts/migrator";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--")) ?? "data/production";
const sql = postgres(process.env.DATABASE_URL!, { max: 2, onnotice: () => {} });
const applied = await migrate(sql);
if (applied.length) console.log(`Migrations applied: ${applied.join(", ")}`);
const r = await importDataset(sql, loadDataset(dir), { origin: dir, prune: args.includes("--prune") });
for (const i of r.issues.filter((i) => i.level === "error")) console.error(`error  ${i.record}: ${i.message}`);
console.log(`Import #${r.run} ${r.status}: ${r.inserted} added, ${r.updated} updated, ${r.unchanged} unchanged, ${r.withheld} held for review, ${r.protected} protected (edited in the CMS), ${r.retired} retired.`);
await sql.end();
process.exit(r.status === "succeeded" ? 0 : 1);
