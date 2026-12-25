import "./env";
import postgres from "postgres";
import { migrate } from "./migrator";
const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
const applied = await migrate(sql);
console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Database is up to date.");
await sql.end();
