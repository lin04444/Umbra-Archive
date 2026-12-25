/** Fetches changed pages from the community wiki into a local working cache. Page text is never committed or imported. */
import { MediaWiki, readCache, writeCache } from "./lib/mediawiki";

const wiki = new MediaWiki("https://shadowslave.fandom.com/api.php");
const rights = await wiki.licence();
if (!/CC-BY-SA/i.test(rights.text)) throw new Error(`Unexpected licence "${rights.text}". Check it before importing.`);
const cache = readCache("fandom"), index = await wiki.index();
const stale = index.filter((p) => cache[p.pageid]?.revid !== p.lastrevid);
console.log(`${index.length} pages under ${rights.text}; ${stale.length} new or changed.`);
for (let i = 0; i < stale.length; i += 50) {
  for (const p of await wiki.pages(stale.slice(i, i + 50).map((p) => p.pageid))) if (p.revid) cache[p.pageid] = p;
  writeCache("fandom", cache);
  console.log(`${Math.min(i + 50, stale.length)}/${stale.length}`);
}
const live = new Set(index.map((p) => String(p.pageid)));
for (const id of Object.keys(cache)) if (!live.has(id)) delete cache[id];
writeCache("fandom", cache);
