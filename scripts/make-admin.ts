import "./env";
import postgres from "postgres";
const [email, role = "admin"] = process.argv.slice(2);
if (!email || !["reader", "moderator", "editor", "admin"].includes(role)) { console.error("Usage: npm run db:admin -- you@example.com [admin|editor|moderator|reader]"); process.exit(1); }
const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
const r = await sql`update users set role = ${role} where email = ${email.toLowerCase()} and not is_guest returning id`;
console.log(r.length ? `${email} is now ${role}.` : "No registered account has that e-mail. Register in the app first.");
await sql.end();
