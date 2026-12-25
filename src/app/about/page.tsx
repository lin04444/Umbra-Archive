import type { Metadata } from "next";
import { PageHead } from "@/components/bits";
import { load } from "@/lib/load";
export const metadata: Metadata = { title: "Sources and guidelines" };
export default async function Page() {
  const { data } = await load((tx) => tx<{ id: string; title: string; url: string | null; license: string; attribution: string }[]>`select * from reader.sources order by title`);
  const h = "font-serif text-3xl", p = "prose-lore mt-3";
  return (
    <div className="mx-auto max-w-3xl space-y-12"><PageHead title="Sources and guidelines">What UMBRA is, where its records come from, and how to behave here.</PageHead>
      <section><h2 className={h}>An unofficial fan project</h2><p className={p}>UMBRA is made by fans. It is not affiliated with, endorsed by or sponsored by Guiltythree, Webnovel or any publisher. Shadow Slave, its characters and its world belong to their rights holders. UMBRA does not host the novel or quote its chapters. Descriptions are original summaries, and the emblems are generated for this site.</p></section>
      <section><h2 className={h}>Where the facts come from</h2><ul className="mt-3 divide-y divide-line">{data.map((s) => <li key={s.id} className="py-4"><p>{s.url ? <a className="link" href={s.url} rel="noreferrer noopener" target="_blank">{s.title}</a> : s.title}</p><p className="text-sm text-mute">{s.attribution}</p><p className="text-sm text-mute">{s.license}</p></li>)}</ul></section>
      <section><h2 className={h}>How spoiler protection works</h2><p className={p}>Each fact, name, relationship and place has the chapter that first establishes it. The database itself refuses to return anything later than your chapter, so it never reaches your browser, the search box or the assistant. Where a source gives only a volume, the record waits until the end of that volume.</p></section>
      <section id="community"><h2 className={h}>Community guidelines</h2><ul className="prose-lore mt-3 list-disc space-y-2 pl-5"><li>Set the chapter of your post to the latest event it touches. Keep titles free of spoilers.</li><li>Argue with ideas, not with people. Harassment and hate lead to suspension.</li><li>Do not paste chapters, translations or artwork that is not yours to share.</li><li>Mark theories as theories.</li><li>Report what breaks these rules. Mute or block anyone you would rather not read.</li></ul></section>
      <section><h2 className={h}>Privacy</h2><p className={p}>Your chapter, notes, theories and reading history are visible only to you. UMBRA uses one cookie to keep you signed in and no tracking or third-party scripts. You can export or delete everything in Settings. If this server has an AI provider, your question and the matching archive records are sent to it when you use the Lore Assistant.</p></section></div>
  );
}
