import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/bits";
import { Quiz } from "@/components/Quiz";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Lore Quiz" };
export default async function Page() {
  const { data } = await load(async (tx) => ({
    available: await tx<{ category: string; difficulty: number; n: number }[]>`select category, difficulty, count(*)::int as n from reader.quiz group by 1, 2`,
    stats: await tx<{ category: string; n: number; ok: number }[]>`select q.category, count(*)::int as n, count(*) filter (where a.correct)::int as ok from quiz_attempts a join reader.quiz q on q.id = a.question_id group by 1 order by 1`,
    best: (await tx`select coalesce(max(c), 0)::int as best from (select count(*) as c from (select correct, id - row_number() over (partition by correct order by id) as run from (select row_number() over (order by id) as id, correct from quiz_attempts) y) x where correct group by run) z`)[0].best as number,
    daily: (await tx`select count(*)::int as n, count(*) filter (where correct)::int as ok from quiz_attempts where daily = (now() at time zone 'utc')::date`)[0] as unknown as { n: number; ok: number },
  }));
  return (
    <>
      <PageHead title="Lore Quiz">Every question can be answered from what you have already read.</PageHead>
      {data.available.length ? <Quiz available={[...data.available]} stats={[...data.stats]} best={data.best} daily={data.daily} /> : <Empty title="No questions yet">Read a little further and the first questions unlock.</Empty>}
    </>
  );
}
