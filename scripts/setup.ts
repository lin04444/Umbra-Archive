import "./env";
import postgres from "postgres";
import { migrate } from "./migrator";
import { loadDataset } from "../pipeline/lib/format";
import { importDataset } from "../pipeline/lib/importer";

const url = new URL(process.env.DATABASE_URL!);
const name = url.pathname.slice(1);
let sql = postgres(url.href, { max: 2, onnotice: () => {} });
try { await sql`select 1`; }
catch (e) {
  if ((e as { code?: string }).code !== "3D000") { console.error(`Cannot reach PostgreSQL at ${url.host}: ${(e as Error).message}`); process.exit(1); }
  const admin = postgres(Object.assign(new URL(url), { pathname: "/postgres" }).href, { max: 1 });
  await admin`create database ${admin(name)}`;
  await admin.end();
  sql = postgres(url.href, { max: 2, onnotice: () => {} });
  console.log(`Created database "${name}".`);
}
const applied = await migrate(sql);
console.log(applied.length ? `Migrations applied: ${applied.join(", ")}` : "Migrations are up to date.");
const r = await importDataset(sql, loadDataset("data/production"), { origin: "setup", prune: true });
for (const i of r.issues.filter((i) => i.level === "error")) console.error(`error  ${i.record}: ${i.message}`);
console.log(`Dataset import ${r.status}: ${r.inserted} added, ${r.updated} updated, ${r.unchanged} unchanged, ${r.withheld} held for review.`);
await sql.end();
if (r.status !== "succeeded") process.exit(1);
console.log("Ready. Start with `npm run dev`, or `npm run build && npm start`.");
