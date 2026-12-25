import type { Metadata } from "next";
import { Assistant, type Msg } from "@/components/Assistant";
import { PageHead } from "@/components/bits";
import { aiConfig } from "@/lib/ai";
import { chapterLabel, load } from "@/lib/load";
export const metadata: Metadata = { title: "Lore Assistant" };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams, id = c && /^[0-9a-f-]{36}$/.test(c) ? c : null;
  const s = await load(async (tx, s) => {
    const names = await tx<{ kind: string; name: string }[]>`select distinct on (kind) kind::text, name from reader.entities where kind in ('character','location','faction','concept') order by kind, featured desc, revealed_at desc`;
    const n = (k: string) => names.find((x) => x.kind === k)?.name;
    return {
      list: await tx<{ id: string; title: string }[]>`select id, title from conversations where chapter_limit <= ${s.ctx.limit} order by created_at desc limit 20`,
      messages: id ? await tx<Msg[]>`select m.role, m.content, m.citations from messages m join conversations c on c.id = m.conversation_id where c.id = ${id} and c.chapter_limit <= ${s.ctx.limit} order by m.id` : [],
      suggestions: [n("character") && `What do I know about ${n("character")}?`, n("faction") && `Who is connected to ${n("faction")}?`, n("location") && `What do I know about ${n("location")}?`, n("concept") && `How does this work: ${n("concept")}?`].filter(Boolean) as string[],
    };
  });
  const cfg = aiConfig();
  return (
    <>
      <PageHead title="Lore Assistant">Answers come from archive records visible at {chapterLabel(s)}. Later records are removed before the question reaches any model.</PageHead>
      <Assistant key={id ?? "new"} configured={!!cfg} id={s.data.messages.length ? id : null} initial={[...s.data.messages]} list={[...s.data.list]} suggestions={s.data.suggestions} />
    </>
  );
}
