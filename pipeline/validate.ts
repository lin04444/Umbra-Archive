import "../scripts/env";
import postgres from "postgres";
import { check } from "./lib/check";
import { flatten, loadDataset } from "./lib/format";
import { vocabulary } from "./lib/importer";

const dir = process.argv[2] ?? "data/production";
const d = loadDataset(dir);
const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
const recs = flatten(d);
const issues = check(d, recs, await vocabulary(sql));
await sql.end();
for (const i of issues) console.log(`${i.level.padEnd(8)}${i.code.padEnd(18)}${i.record}: ${i.message}`);
const n = (l: string) => issues.filter((i) => i.level === l).length;
console.log(`\n${d.entities.length} entries, ${recs.length} records — ${n("error")} errors, ${n("review")} held for review, ${n("warning")} warnings`);
process.exit(n("error") ? 1 : 0);
