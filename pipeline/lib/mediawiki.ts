import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

export interface WikiPage { title: string; pageid: number; revid: number; timestamp: string; categories: string[]; text: string; redirects: string[] }
const AGENT = "umbra-archive-importer/1.0 (fan encyclopedia; API only; 1 request at a time)";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One request at a time with a pause, and stops at the first refusal instead of working around it. */
export class MediaWiki {
  private last = 0;
  constructor(private endpoint: string, private pause = 1200) {}
  async call(params: Record<string, string>) {
    for (let attempt = 0; attempt < 4; attempt++) {
      await wait(Math.max(0, this.last + this.pause - Date.now()));
      this.last = Date.now();
      const url = `${this.endpoint}?${new URLSearchParams({ format: "json", formatversion: "2", maxlag: "5", ...params })}`;
      // curl honours the system proxy and certificate settings on every platform; fetch in Node does not.
      const out = execFileSync("curl", ["-sS", "-m", "60", "-A", AGENT, "-w", "\n%{http_code}", url], { maxBuffer: 1 << 28, encoding: "utf8" });
      const cut = out.lastIndexOf("\n"), status = Number(out.slice(cut + 1));
      if (status === 429 || status === 503) { await wait(5000 * (attempt + 1)); continue; }
      if (status !== 200) throw new Error(`${new URL(url).host} answered ${status}. Access is not permitted, so acquisition stops here.`);
      const j = JSON.parse(out.slice(0, cut));
      if (j.error?.code === "maxlag") { await wait(5000); continue; }
      if (j.error) throw new Error(`API error: ${j.error.info}`);
      return j;
    }
    throw new Error("The source is rate limiting. Try again later.");
  }
  async licence() { return (await this.call({ action: "query", meta: "siteinfo", siprop: "rightsinfo" })).query.rightsinfo as { url: string; text: string }; }
  /** Every content page with its current revision id. */
  async index() {
    const pages: { pageid: number; title: string; lastrevid: number }[] = [];
    let cont: Record<string, string> = {};
    do {
      const j: any = await this.call({ action: "query", generator: "allpages", gapnamespace: "0", gapfilterredir: "nonredirects", gaplimit: "500", prop: "info", ...cont });
      pages.push(...(j.query?.pages ?? [])); cont = j.continue ?? {};
    } while (Object.keys(cont).length);
    return pages;
  }
  async pages(ids: number[]): Promise<WikiPage[]> {
    const got = new Map<number, WikiPage>();
    let cont: Record<string, string> = {};
    do {
      const j = await this.call({ action: "query", pageids: ids.join("|"), prop: "revisions|categories|redirects", rvprop: "ids|timestamp|content", rvslots: "main", cllimit: "500", rdlimit: "500", ...cont });
      for (const p of j.query.pages) {
        const o: WikiPage = got.get(p.pageid) ?? { title: p.title, pageid: p.pageid, revid: 0, timestamp: "", categories: [], text: "", redirects: [] };
        if (p.revisions) { o.revid = p.revisions[0].revid; o.timestamp = p.revisions[0].timestamp; o.text = p.revisions[0].slots.main.content; }
        o.categories.push(...(p.categories ?? []).map((c: { title: string }) => c.title.replace(/^Category:/, "")));
        o.redirects.push(...(p.redirects ?? []).map((r: { title: string }) => r.title));
        got.set(p.pageid, o);
      }
      cont = j.continue ?? {};
    } while (Object.keys(cont).length);
    return [...got.values()];
  }
}
export const CACHE = ".cache/acquire";
export const readCache = (name: string): Record<string, WikiPage> => (existsSync(`${CACHE}/${name}.json`) ? JSON.parse(readFileSync(`${CACHE}/${name}.json`, "utf8")) : {});
export const writeCache = (name: string, v: Record<string, WikiPage>) => { mkdirSync(CACHE, { recursive: true }); writeFileSync(`${CACHE}/${name}.json`, JSON.stringify(v)); };
