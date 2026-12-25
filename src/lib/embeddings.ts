import { asReader, type ReaderContext } from "./db";
import type { SearchHit } from "./archive";

export function embeddingConfig() {
  const provider = process.env.EMBEDDING_PROVIDER, model = process.env.EMBEDDING_MODEL;
  if (!model || (provider !== "openai" && provider !== "ollama")) return null;
  const base = (process.env.EMBEDDING_BASE_URL || (provider === "openai" ? "https://api.openai.com/v1" : "http://localhost:11434")).replace(/\/$/, "");
  return { provider, model, base, key: process.env.EMBEDDING_API_KEY ?? "" };
}

export async function embed(input: string[]): Promise<number[][]> {
  const c = embeddingConfig();
  if (!c) throw new Error("No embedding provider is configured.");
  const r = await fetch(c.provider === "openai" ? `${c.base}/embeddings` : `${c.base}/api/embed`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(c.key ? { Authorization: `Bearer ${c.key}` } : {}) },
    body: JSON.stringify({ model: c.model, input }), signal: AbortSignal.timeout(60_000),
  });
  if (!r.ok) throw new Error(`Embedding provider answered ${r.status}`);
  const j = await r.json();
  return c.provider === "openai" ? j.data.map((d: { embedding: number[] }) => d.embedding) : j.embeddings;
}

/** Cosine ranking over visible facts only. Exact scan: fast at archive scale, needs no pgvector. */
export async function semanticFacts(ctx: ReaderContext, q: string, limit: number) {
  const c = embeddingConfig();
  if (!c) return [];
  try {
    const [v] = await embed([q]);
    return await asReader(ctx, (tx) => tx<{ fact_id: string; score: number }[]>`
      select m.fact_id, s.dot / nullif(sqrt(s.a) * sqrt(s.b), 0) as score from reader.embeddings m
      cross join lateral (select sum(x * y) as dot, sum(x * x) as a, sum(y * y) as b from unnest(m.embedding, ${v}::real[]) u(x, y)) s
      where m.model = ${c.model} order by score desc nulls last limit ${limit}`);
  } catch (e) {
    console.error("semantic search", e);
    return [];
  }
}

export async function semanticSearch(ctx: ReaderContext, q: string, limit: number): Promise<SearchHit[]> {
  const facts = (await semanticFacts(ctx, q, limit)).filter((f) => f.score > 0.35);
  if (!facts.length) return [];
  return asReader(ctx, (tx) => tx<SearchHit[]>`
    select distinct on (e.id) e.slug, e.name, e.kind, null as matched, left(f.body, 140) as snippet, 0::real as score
    from reader.facts f join reader.entities e on e.id = f.entity_id where f.id = any(${facts.map((f) => f.fact_id)})`);
}
