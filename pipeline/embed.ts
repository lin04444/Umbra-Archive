import "../scripts/env";
import postgres from "postgres";
import { embed, embeddingConfig } from "../src/lib/embeddings";

const c = embeddingConfig();
if (!c) { console.error("Set EMBEDDING_PROVIDER and EMBEDDING_MODEL first."); process.exit(1); }
const sql = postgres(process.env.DATABASE_URL!, { max: 2 });
const rows = await sql`select f.id, coalesce(f.title || '. ', '') || f.body as text, f.content_hash from facts f left join fact_embeddings m on m.fact_id = f.id and m.model = ${c.model}
  where f.editorial = 'published' and (m.fact_id is null or m.content_hash is distinct from f.content_hash)`;
for (let i = 0; i < rows.length; i += 64) {
  const batch = rows.slice(i, i + 64);
  const vectors = await embed(batch.map((r) => r.text));
  for (const [j, r] of batch.entries())
    await sql`insert into fact_embeddings (fact_id, model, content_hash, embedding) values (${r.id}, ${c.model}, ${r.content_hash}, ${vectors[j]})
      on conflict (fact_id) do update set model = excluded.model, content_hash = excluded.content_hash, embedding = excluded.embedding`;
  console.log(`${Math.min(i + 64, rows.length)}/${rows.length}`);
}
await sql.end();
