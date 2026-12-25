import { z } from "zod";
import { rateLimit, route } from "@/lib/api";
import { asReader } from "@/lib/db";
import { getSession } from "@/lib/session";
import { searchArchive } from "@/lib/archive";
import { semanticSearch } from "@/lib/embeddings";

export const GET = route(z.object({ q: z.string().trim().max(120), kind: z.string().max(20).optional() }), async ({ q, kind }) => {
  if (q.length < 2) return { hits: [], notes: [], chapters: [] };
  await rateLimit("search", 240, 60);
  const { ctx } = await getSession();
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const out = await asReader(ctx, async (tx) => ({
    hits: await searchArchive(tx, q, { kind }),
    notes: await tx`select n.id, left(n.body, 120) as body, e.slug, e.name, n.chapter from notes n left join reader.entities e on e.id = n.entity_id
      where n.body ilike ${like} and n.written_at_chapter <= reader.chapter_limit() limit 5`,
    chapters: /^\d+$/.test(q)
      ? await tx`select number, title from reader.chapters where number = ${Math.min(Number(q), 2_000_000)}`
      : await tx`select number, title from reader.chapters where title ilike ${like} order by number limit 6`,
  }));
  const extra = out.hits.length < 8 && q.length > 6 ? await semanticSearch(ctx, q, 6) : [];
  const seen = new Set(out.hits.map((h) => h.slug));
  return { ...out, hits: [...out.hits, ...extra.filter((h) => !seen.has(h.slug))] };
});
