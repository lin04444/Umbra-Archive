import postgres from "postgres";
import { migrate } from "../../scripts/migrator";
/** Integration tests need a disposable database. They wipe it, so its name must contain "test". */
export const TEST_URL = process.env.TEST_DATABASE_URL ?? "postgres://umbra:umbra@localhost:5432/umbra_test";
if (!new URL(TEST_URL).pathname.includes("test")) throw new Error("TEST_DATABASE_URL must name a test database.");
process.env.DATABASE_URL = TEST_URL;
export async function freshDatabase() {
  const sql = postgres(TEST_URL, { max: 3, onnotice: () => {} });
  await sql.unsafe("drop schema if exists reader cascade; drop schema public cascade; create schema public;");
  await migrate(sql);
  return sql;
}
