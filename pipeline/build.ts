/**
 * Turns the cached wiki facts and the hand-written entries in data/curated into data/production.
 * Only names, values, links and chapter numbers are taken from the wiki. No sentence is copied.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { slugify, type EntityInput } from "./lib/format";
import { parseLore, type Lore } from "./lib/lore";
import { readCache, type WikiPage } from "./lib/mediawiki";
import { chapterOf, infoboxes, plain, references, values, type Value } from "./lib/wikitext";

const OUT = "data/production", CURATED = "data/curated";
const pages = new Map(Object.values(readCache("fandom")).map((p) => [p.title, p]));
if (!pages.size) { console.error("No cached pages. Run `npm run data:acquire` first."); process.exit(1); }
const arcs = JSON.parse(readFileSync(`${CURATED}/arcs.json`, "utf8")) as { chapter_start: number; chapter_end: number | null }[];
const skip = JSON.parse(readFileSync(`${CURATED}/skip.json`, "utf8")) as { pages: Record<string, string>; links: Record<string, string> };
const lore = readdirSync(CURATED).filter((f) => f.endsWith(".lore")).sort().flatMap((f) => parseLore(readFileSync(`${CURATED}/${f}`, "utf8"), f));

/** Highest chapter any page cites. The open volume closes there for conservative thresholds. */
const allRefs = [...pages.values()].flatMap((p) => [...p.text.matchAll(/Chapter (\d{1,4})[ ]+([^<\n|{}\][]{2,90})/g)].map((m) => ({ n: Number(m[1]), title: m[2] })));
const cited = [...new Set(allRefs.map((r) => r.n))].sort((a, b) => a - b);
const latest = cited.filter((n, i) => i === 0 || n - cited[i - 1] < 60).at(-1)!;
const arcEnd = (ch: number) => arcs.find((a) => ch >= a.chapter_start && ch <= (a.chapter_end ?? 9999))?.chapter_end ?? latest;

type Draft = EntityInput & { page: string };
const drafts = new Map<string, Draft>(), byPage = new Map<string, string>(), later: (() => void)[] = [];
const NO_CITE = "The source gives this value without a chapter reference.";
const src = "fandom";
const at = (ch: number) => ({ ch, basis: "cited" as const, loc: `Chapter ${ch}` });
const end = (ch: number) => ({ ch: arcEnd(ch), basis: "arc_end" as const, loc: `First appearance in chapter ${ch}` });

// ── Page → kind ─────────────────────────────────────────────────────────────
const boxKind = (p: WikiPage): [EntityInput["kind"], Record<string, string>] | null => {
  const box = infoboxes(p.text).find((b) => /shadowslave/i.test(b.type));
  if (!box) return null;
  const t = box.type.replace(/shadowslave infobox/i, "").trim().toLowerCase(), cats = p.categories.join("|");
  if (t === "location") return ["location", box.fields];
  if (t === "organization") return ["faction", box.fields];
  if (t === "event") return ["event", box.fields];
  if (t === "creature") return ["creature", box.fields];
  if (t === "item") return /Memor/i.test(cats + (box.fields.type ?? "") + (box.fields.memory_rank ?? "")) ? ["memory", box.fields] : ["concept", box.fields];
  if (t === "") return ["character", box.fields];
  return null;
};
const curatedPages = new Map(lore.filter((l) => l.page).map((l) => [l.page!, l]));
const taken = new Set(lore.map((l) => l.id));

function identify(title: string, first: string, suffix = false) {
  const a = slugify(first), b = slugify(title);
  let id = !taken.has(a) && !suffix ? a : b.startsWith(a) && !taken.has(b) ? b : `${a}-2`;
  for (let i = 3; taken.has(id); i++) id = `${a}-${i}`;
  taken.add(id); return id;
}
const clean = (t: string) => t.replace(/ \([^)]*\)$/, "").trim();
const novel = (raw: string | undefined) => {
  const list = values(raw, new Map()).map((v) => {
    const range = /Chapters?\s*(\d+)\s*[-–~]\s*(\d+)/i.exec(v.v), n = chapterOf(v.v);
    return n ? { ch: n, end: range ? Number(range[2]) : undefined, note: v.notes.join(" ") } : null;
  }).filter((x) => x !== null).sort((a, b) => a.ch - b.ch);
  if (!list.length) return null;
  const named = list.find((x) => /named/i.test(x.note)), start = named ?? list[0];
  const seen = list.find((x) => !/mention/i.test(x.note)) ?? list.at(-1)!;
  return { ch: start.ch, seen: Math.max(start.ch, seen.ch), end: Math.max(...list.map((x) => x.end ?? x.ch)) };
};

// ── Values ──────────────────────────────────────────────────────────────────
const RANKS = ["Mundane", "Dormant", "Awakened", "Ascended", "Transcendent", "Supreme", "Sacred", "Divine"];
const CRANKS = ["Dormant", "Awakened", "Fallen", "Corrupted", "Great", "Cursed", "Unholy"], CLASSES = ["Beast", "Monster", "Demon", "Devil", "Tyrant", "Terror", "Titan"];
const humanRank = (s: string) => {
  const m = /\b(mundane|sleeper|dreamer|dormant|awakened|ascended|master|saint|transcendent|supreme|sovereign|sacred|divine)\b/i.exec(s)?.[1].toLowerCase();
  return m ? ({ sleeper: "Dormant", dreamer: "Dormant", master: "Ascended", saint: "Transcendent", sovereign: "Supreme" } as Record<string, string>)[m] ?? m[0].toUpperCase() + m.slice(1) : null;
};
const pick = (list: string[], s: string) => list.find((r) => new RegExp(`\\b${r}\\b`, "i").test(s)) ?? null;

function state(e: Draft, key: string, v: string, ch: number | null, o: { fallback?: "arc_end" | "review"; seen: number }) {
  v = v.replace(/\s+/g, " ").trim();
  if (!v || v.length > 120 || /^[-–?]+$|unknown/i.test(v)) return;
  const list = (e.states[key] ??= []);
  if (list.some((x) => x.v === v)) return;
  if (ch !== null) list.push({ v, ...at(Math.max(ch, e.ch)) });
  else list.push({ v, ...end(o.seen), ch: Math.max(arcEnd(o.seen), e.ch), ...(o.fallback === "review" ? { review: NO_CITE } : {}) });
}
function link(from: Draft, type: string, page: string | null, ch: number | null, seen: number, o: { note?: string; review?: boolean; reverse?: boolean; until?: number; fallback?: number } = {}) {
  if (!page) return;
  later.push(() => {
    const to = byPage.get(skip.links[page] ?? page), a = to && drafts.get(to);
    if (!a || a.id === from.id) return;
    const [s, t] = o.reverse ? [a, from] : [from, a], floor = Math.max(from.ch, a.ch);
    const p = ch !== null ? at(Math.max(ch, floor)) : { ...end(o.fallback ?? seen), ch: Math.max(arcEnd(seen), arcEnd(a.ch), floor) };
    if (o.until && o.until <= p.ch) return;
    if (s.links.some((l) => l.to === t.id && l.type === type)) return;
    s.links.push({ to: t.id, type, ...p, ...(o.until ? { until: o.until } : {}), ...(o.note ? { note: o.note } : {}), ...(ch === null && o.review ? { review: NO_CITE } : {}) });
  });
}
/** Everyday words used as nicknames. As archive names they would only add noise and false spoiler warnings. */
const COMMON = new Set("shadow kid devil lord boss brother sister big brother|little brother|big sister|brat|dad|mom|mother|father|uncle|teacher|master|captain|doofus|old man|princess|prince|king|queen|witch|dog|friend|he|she|it|her|him|girl|boy|spell|god|demon|unknown|crazy|scholar|traitor|murderer|monster|abomination|beast|tyrant|dragon|serpent|bird|slave|hope".split(/[ |](?=\S)/).concat("big brother", "little brother", "big sister", "old man", "crazy kid", "human", "saint", "sleeper"));
const former = (v: Value) => v.struck || v.notes.some((n) => /former|previous|temporary|ex-/i.test(n));

// ── Pages with an infobox ───────────────────────────────────────────────────
const missing: { page: string; reason: string }[] = [];
for (const p of [...pages.values()].sort((a, b) => a.title.localeCompare(b.title))) {
  if (p.title.includes("/") || skip.pages[p.title]) continue;
  const boxed = boxKind(p), own = curatedPages.get(p.title);
  if (!boxed && !own) continue;
  const f = boxed?.[1] ?? {}, kind = own?.kind ?? boxed![0], refs = references(p.text), n = novel(f.novel);
  const nameValues = values(f.name, refs).filter((v) => v.v && v.v.length < 60 && !/[[\]{}|/]/.test(v.v));
  const title = clean(p.title), first = nameValues[0] ?? { v: title, ch: null };
  const ch = own?.ch ?? (n || first.ch ? Math.max(n?.ch ?? 1, nameValues.length ? first.ch ?? 1 : 1) : null);
  if (ch === null) { missing.push({ page: p.title, reason: "No first appearance is recorded." }); continue; }
  if (ch > latest) { missing.push({ page: p.title, reason: `Chapter ${ch} is out of range.` }); continue; }
  const seen = Math.max(ch, n?.seen ?? ch);
  const e: Draft = { page: p.title, id: own?.id ?? identify(p.title, first.v), kind, ch, basis: "cited", src, loc: `Chapter ${ch}`, names: own ? [] : [{ name: first.v, type: "primary", ...(/\(/.test(p.title) ? { allow: [first.v] } : {}) }], states: {}, facts: [], links: [] };
  drafts.set(e.id, e); byPage.set(p.title, e.id); for (const r of p.redirects) if (!byPage.has(r)) byPage.set(r, e.id);
  const st = (key: string, v: string, c: number | null, fallback: "arc_end" | "review" = "review") => state(e, key, v, c, { fallback, seen });
  const all = (k: string) => Object.keys(f).filter((x) => x === k || new RegExp(`^${k}\\d$`).test(x)).flatMap((x) => values(f[x], refs));

  // Names. A name used before the entry's own name could give an identity away, so it waits for it.
  const known = new Set(e.names.map((x) => x.name.toLowerCase()));
  const addName = (v: string, type: "alias" | "title" | "true_name", c: number | null) => {
    v = v.replace(/["“”]/g, "").replace(/\s*\(.*\)$/, "").trim();
    // "Saint X" next to "X" says nothing new, and the rank inside it may come too early.
    const bare = v.replace(/^(?:Saint|Master|Awakened|Ascended|Sleeper|Sir|Lady|Lord|Knight|Queen|King|Prince|Colonel) /, "").toLowerCase();
    if (bare !== v.toLowerCase() && [...known, slugify(own?.names[0].name ?? "")].some((k) => k && (bare.startsWith(k) || k.startsWith(bare)))) return;
    if (!v || v.length > 60 || /[[\]{}|/]|unknown|unnamed/i.test(v) || known.has(v.toLowerCase()) || COMMON.has(v.toLowerCase())) return;
    known.add(v.toLowerCase());
    e.names.push({ name: v, type, ...(c !== null ? at(Math.max(c, ch)) : { ...end(seen), ch: Math.max(arcEnd(seen), ch), review: NO_CITE }) });
  };
  for (const v of nameValues.slice(1)) addName(v.v, "alias", v.ch);
  for (const v of all("true_name")) addName(v.v, "true_name", v.ch ?? chapterOf(f.true_name_mentioned ?? f.true_name_mentioned3 ?? ""));
  for (const v of all("alias")) addName(v.v, "alias", v.ch);
  for (const v of all("title")) if (kind === "character") addName(v.v, "title", v.ch);
  if (!own && kind !== "event") addName(title, "alias", null);

  const death = chapterOf(f.death_chap ?? "");
  const killed = () => { for (const v of values(f.killed_by, refs)) if (v.link && death) link(e, "killed", v.link, Math.max(death, v.ch ?? 0), seen, { reverse: true }); };
  if (kind === "character") {
    for (const v of all("gender")) if (/^(male|female)$/i.test(v.v)) st("gender", v.v, ch);
    const race = all("race").filter((v) => v.v);
    for (const v of race) if (race.length === 1 && v.v === "Human") st("species", "Human", ch); else st("species", v.v, v.ch);
    for (const v of all("title")) { const r = /^(sleeper|dreamer|awakened|ascended|master|saint|sovereign)\b/i.test(v.v) && !/legion/i.test(v.v) ? humanRank(v.v) : null; if (r && v.ch) st("rank", r, v.ch); }
    for (const v of all("rank")) { const r = humanRank(v.v); if (r) st("rank", r, v.ch); }
    for (const v of all("class")) { const c = pick(CLASSES, v.v); if (c) st("class", c, v.ch); }
    for (const v of all("flaw")) st("flaw", v.v, v.ch);
    for (const v of all("aspect")) st("aspect", v.v, v.ch);
    for (const v of all("affiliation")) {
      if (former(v) && v.ch === null) continue;
      if (v.link && !former(v)) link(e, "member_of", v.link, v.ch, seen, { review: true });
      else if (!former(v)) st("affiliation", v.v, v.ch);
    }
    for (const [k, t] of [["friends", "friend_of"], ["spouse", "romance_with"], ["enemies", "opposed_to"], ["allies", "allied_with"], ["master", "mentor_of"]] as const) {
      const type = k === "master" ? "serves" : t;
      for (const v of all(k)) if (v.link && !v.link.startsWith(":")) link(e, type, v.link, v.ch, seen, { review: true });
    }
    for (const v of all("relatives")) if (v.link) {
      const n = v.notes.join(" ").toLowerCase(), rev = /mother|father|parent/.test(n) && !/grand/.test(n), sib = /brother|sister|sibling|twin/.test(n), child = /\b(son|daughter|child)\b/.test(n);
      link(e, rev || child ? "parent_of" : sib ? "sibling_of" : "family_of", v.link, v.ch, seen, { reverse: rev, review: true, note: /adopt|step|half|foster/.test(n) ? n.replace(/\b\w/, (c) => c.toUpperCase()).slice(0, 60) : undefined });
    }
    if (/deceased|dead/i.test(f.vital_status ?? "") && !/alive|<s>|unknown/i.test(f.vital_status!) && !/<s>/.test(f.death_chap!) && death) st("status", "Deceased", death);
    killed();
  }
  if (kind === "creature") {
    for (const v of all("rank")) { const r = pick(CRANKS, v.v); if (r) st("rank", r, v.ch, "arc_end"); }
    for (const v of all("class")) { const c = pick(CLASSES, v.v); if (c) st("class", c, v.ch, "arc_end"); }
    for (const v of all("type")) st("type", v.v.replace(/^Nightmare Creatures$/, "Nightmare Creature"), v.ch, "arc_end");
    for (const v of [...all("region"), ...all("located")]) if (v.link) link(e, "inhabits", v.link, v.ch, seen);
    if (/deceased|dead|destroyed/i.test(f.vital_status ?? "") && !/alive|<s>|unknown/i.test(f.vital_status!) && !/<s>/.test(f.death_chap!) && death) st("status", "Deceased", death);
    killed();
  }
  if (kind === "location") {
    for (const v of all("type")) st("type", v.v, v.ch, "arc_end");
    for (const v of all("realm")) { const r = /dream/i.test(v.v) ? "Dream Realm" : /waking|earth|real/i.test(v.v) ? "Waking World" : /nightmare/i.test(v.v) ? "Nightmare" : null; if (r) st("realm", r, v.ch, "arc_end"); }
    for (const v of all("status")) if (!/^(exists?|active|intact|known)$/i.test(v.v)) st("status", v.v, v.ch);
    const at1 = all("location")[0], reg = all("region")[0];
    if (at1?.link) link(e, "located_in", at1.link, at1.ch, seen);
    if (reg?.link) link(e, at1?.link ? "part_of" : "located_in", reg.link, reg.ch, seen);
    if (reg?.v && !reg.link) st("region", reg.v, reg.ch, "arc_end");
    for (const v of all("affiliation")) if (v.link && !former(v)) link(e, "associated_with", v.link, v.ch, seen, { review: true });
  }
  if (kind === "faction") {
    for (const v of all("type")) st("type", v.v, v.ch, "arc_end");
    for (const v of all("leader")) if (v.link && !former(v)) link(e, "leads", v.link, v.ch, seen, { reverse: true, review: true });
    for (const v of all("founder")) if (v.link) link(e, "founded", v.link, v.ch, seen, { reverse: true, review: true });
    for (const v of all("notable_members")) if (v.link && !former(v)) link(e, "member_of", v.link, v.ch, seen, { reverse: true, review: true });
    for (const v of [...all("seat_of_power"), ...all("controlled_citadel")]) if (v.link && !v.struck) link(e, "rules", v.link, v.ch, seen, { review: true });
  }
  if (kind === "event") {
    const last = n?.end ?? seen;
    e.event = { lane: /nightmare/i.test(p.title) ? "nightmare" : /^Age|^Golden/.test(p.title) ? "world" : "story", start: ch, end: last > ch ? last : undefined, order: ch, certainty: "relative" };
    for (const v of all("type")) st("type", v.v, v.ch ?? ch);
    for (const v of all("outcome")) st("outcome", v.v, v.ch ?? last);
    for (const v of all("location").slice(0, 2)) if (v.link) link(e, "took_place_at", v.link, v.ch ?? ch, seen);
    for (const v of all("antecedent")) if (v.link) link(e, "precedes", v.link, v.ch ?? ch, seen, { reverse: true });
    for (const v of all("subsequent")) if (v.link) link(e, "precedes", v.link, v.ch ?? last, last);
  }
  if (kind === "memory") {
    for (const [k, key] of [["memory_rank", "rank"], ["memory_tier", "tier"], ["memory_type", "type"], ["enchantments", "enchantment"]] as const)
      for (const v of all(k)) { const x = key === "rank" ? pick(RANKS, v.v) : key === "tier" ? /^(I{1,3}|IV|VI{0,2}|V)\b/.exec(v.v)?.[1] ?? null : v.v; if (x) st(key, x, v.ch, "arc_end"); }
    for (const v of all("owned_by")) if (v.link && !former(v)) link(e, "owns", v.link, v.ch, seen, { reverse: true });
    for (const v of all("created_by")) if (v.link) link(e, "created", v.link, v.ch, seen, { reverse: true });
  }
}

// ── Tables ──────────────────────────────────────────────────────────────────
const rows = (text: string) => text.split(/\n\|-[^\n]*/).slice(1).map((r) => r.split(/\n\|\}/)[0].split(/\n\s*\|(?![-}])/).slice(1).map((c) => c.replace(/^\s*(?:(?:id|class|style|data-[\w-]+|rowspan|colspan)\s*=\s*"[^"\n]*"?\s*)+\|/, "").trim()));
/** Chapter of the first reference after a position, which is how these tables cite a group of lines. */
const refAfter = (block: string, i: number, refs: Map<string, string>) => {
  const m = /<ref\s+name\s*=\s*"?([^">/]+?)"?\s*\/>|<ref[^>/]*>([\s\S]*?)<\/ref>/i.exec(block.slice(i));
  return m ? chapterOf(m[1] ? refs.get(m[1]) ?? "" : m[2]) : null;
};
const rune = (block: string, key: RegExp, refs: Map<string, string>) => {
  const m = key.exec(block); if (!m) return null;
  const line = block.slice(m.index + m[0].length).split(/<br\s*\/?>|\n/)[0];
  return { v: plain(line).replace(/[.\s]+$/, ""), raw: line, ch: refAfter(block, m.index + m[0].length, refs) };
};
const nameCell = (c: string) => { const t = /\{\{tooltip\|([^|}]*)/i.exec(c)?.[1]; return plain(t ?? c.replace(/\{\{c\|[^{}]*\}\}/gi, "").split(/<br/i)[0]).replace(/["“”]/g, "").trim(); };
const chapters = (c: string) => {
  const l = [...plain(c.replace(/\{\{s\|([^{}]*)\}\}/gi, " ($1) ").replace(/<sup>([^<]*)<\/sup>/g, " $1 ")).matchAll(/(\d{1,4})\s*(?:\(+([^)]*)\)+)?/g)].map((m) => ({ n: Number(m[1]), note: m[2] ?? "" })).filter((x) => x.n >= 1 && x.n <= latest);
  return { first: l.length ? Math.min(...l.map((x) => x.n)) : null, named: l.find((x) => /named/i.test(x.note))?.n, revealed: l.find((x) => /reveal/i.test(x.note))?.n };
};
const proper = (s: string) => s.length > 2 && s.length < 50 && !/unnamed|unknown|collection|\d/i.test(s) && s.split(/\s+/).every((w) => /^[A-Z(]/.test(w) || /^(of|the|a|an|in|to|and|for|at|on|not|be|it)$/.test(w));

/** Table rows that describe an item instead of naming it. */
const PLAIN = new Set(["Armor", "Longbow", "Long Knife", "Eye", "Sling", "Spear"]);
const owners = ["Sunny", "Nephis", "Cassie", "Kai", "Effie", "Jet", "Rain", "Morgan", "Mordret", "Anvil"];
const memByName = new Map<string, string>();
for (const e of drafts.values()) if (e.kind === "memory") memByName.set(slugify(e.names[0]?.name ?? clean(e.page)), e.id);
for (const l of lore) if (l.kind === "memory") memByName.set(slugify(l.names[0].name), l.id);
let tableRows = 0, unnamed = 0;
for (const owner of owners) {
  const p = pages.get(`${owner}/Memories`); if (!p) continue;
  const refs = references(p.text);
  for (const c of rows(p.text)) {
    if (c.length < 3) continue;
    const name = nameCell(c[0]), when = chapters(c[1]); tableRows++;
    if (!proper(name) || !when.first || PLAIN.has(name)) { unnamed++; continue; }
    const block = c.slice(2).join("\n"), own = lore.find((l) => l.kind === "memory" && l.id === memByName.get(slugify(name)));
    const ch = own?.ch ?? Math.max(when.first, when.named ?? 0);
    let id = memByName.get(slugify(name)), e = id ? drafts.get(id) : undefined;
    const fresh = !e;
    if (!e) {
      id ??= identify(`${name} memory`, name);
      e = { page: p.title, id, kind: "memory", ch, basis: "cited", src, loc: `Chapter ${ch}`, names: own ? [] : [{ name, type: "primary" }], states: {}, facts: [], links: [] };
      drafts.set(id, e); memByName.set(slugify(name), id); byPage.set(name, id);
    }
    const me = e, st = (key: string, v: string | null | undefined, c2: number | null) => { if (v) state(me, key, v, c2 ?? when.revealed ?? null, { fallback: "arc_end", seen: ch }); };
    if (fresh || !Object.keys(e.states).length) {
      const rank = rune(block, /'''Memory Rank:'''/i, refs), tier = rune(block, /'''Memory Tier:'''/i, refs), type = rune(block, /'''Memory Type:'''/i, refs), ench = rune(block, /'''Memory Enchantments?:'''/i, refs);
      st("rank", rank && pick(RANKS, rank.v), rank?.ch ?? null); st("tier", tier && /^(IV|V?I{0,3})\b/.exec(tier.v)?.[1], tier?.ch ?? null); st("type", type?.v, type?.ch ?? null);
      if (ench) for (const m of ench.raw.matchAll(/\[(?!\[)([^[\]]{3,50})\]/g)) st("enchantment", m[1].trim(), refAfter(ench.raw, m.index, refs) ?? ench.ch);
      const got = /(?:received|obtained|dropped|acquired)\b[^.<]{0,60}?\bfrom\b[^.[<]{0,50}\[\[([^\]|#]+)/i.exec(block);
      if (got) link(e, "derived_from", got[1].trim(), refAfter(block, got.index, refs), ch);
    }
    const gone = /(Destroyed|Gone|Lost)\b/i.exec(c[2]), goneAt = gone ? refAfter(c[2], gone.index, refs) : null;
    link(e, "owns", owner, ch, ch, { reverse: true, ...(goneAt && goneAt > ch ? { until: goneAt } : {}) });
    if (gone && goneAt && /destroyed/i.test(gone[1])) st("status", "Destroyed", goneAt);
  }
}
// Echoes, Shadows and Reflections
for (const owner of ["Sunny", "Nephis", "Cassie", "Kai", "Effie", "Jet", "Rain", "Morgan", "Mordret", "Anvil"])
  for (const page of [`${owner}/Echoes`, `${owner}/Echoes & Shadows`, `${owner}/Echoes & Reflections`]) {
    const p = pages.get(page); if (!p) continue;
    const refs = references(p.text), cut = p.text.search(/\n==\s*Shadows\s*==/);
    for (const part of [{ form: "Echo", text: cut > 0 ? p.text.slice(0, cut) : p.text }, ...(cut > 0 ? [{ form: "Shadow", text: p.text.slice(cut) }] : [])])
      for (const c of rows(part.text)) {
        if (c.length < 3) continue;
        const name = nameCell(c[0]), when = chapters(c[1]); tableRows++;
        if (!proper(name) || !when.first) { unnamed++; continue; }
        const own = lore.find((l) => l.kind === "echo" && l.names.some((n) => n.name === name));
        if (own && drafts.has(own.id)) continue;
        const ch = own?.ch ?? Math.max(when.first, when.named ?? 0), block = c.slice(2).join("\n");
        const id = own?.id ?? identify(`${name} ${part.form}`, name, true);
        const e: Draft = { page: p.title, id, kind: "echo", ch, basis: "cited", src, loc: `Chapter ${ch}`, names: own ? [] : [{ name, type: "primary" }], states: {}, facts: [], links: [] };
        drafts.set(id, e);
        const form = page.endsWith("Reflections") ? "Reflection" : part.form;
        state(e, "form", form, ch, { seen: ch });
        const text = rune(block, /'''(?:Echo|Shadow) (?:Rank|Core):'''/i, refs), cls = rune(block, /'''(?:Echo|Shadow) (?:Class|Type):'''/i, refs);
        const r = text && pick(RANKS, text.v), k = cls && pick(CLASSES, cls.v);
        if (r) state(e, "rank", r, text!.ch ?? when.revealed ?? null, { seen: ch, fallback: "arc_end" });
        if (k) state(e, "class", k, cls!.ch ?? when.revealed ?? null, { seen: ch, fallback: "arc_end" });
        const gone = /Destroyed/i.exec(c[2]), g = gone && refAfter(c[2], gone.index, refs);
        if (g) state(e, "status", "Destroyed", g, { seen: ch });
        link(e, "owns", owner, ch, ch, { reverse: true, ...(g && g > ch ? { until: g } : {}) });
        const base = name; later.push(() => { const o = [...drafts.values()].find((x) => x.kind === "creature" && x.id === slugify(base)); if (o) e.links.push({ to: o.id, type: "derived_from", ...at(Math.max(e.ch, o.ch)) }); });
      }
  }
// Creature catalogues
for (const p of pages.values()) {
  if (!p.title.endsWith("/Creature Catalogue")) continue;
  const place = p.title.replace("/Creature Catalogue", ""), refs = references(p.text);
  for (const c of rows(p.text)) {
    if (c.length < 3) continue;
    const name = nameCell(c[0]).replace(/\s*\(.*\)$/, ""), when = chapters(c[1]); tableRows++;
    if (!proper(name) || !when.first) { unnamed++; continue; }
    const rc = /\[\s*(Dormant|Awakened|Fallen|Corrupted|Great|Cursed|Unholy)?\s*(Beast|Monster|Demon|Devil|Tyrant|Terror|Titan)s?\s*\]/i.exec(c[2]);
    const existing = [...drafts.values()].find((x) => x.kind === "creature" && (x.id === slugify(name) || x.page === name)), own = lore.find((l) => l.kind === "creature" && l.id === slugify(name));
    if (byPage.has(name) && !existing) continue;
    let e = existing;
    if (!e) {
      const ch = own?.ch ?? Math.max(when.first, when.named ?? 0), id = own?.id ?? identify(`${name} creature`, name);
      e = { page: p.title, id, kind: "creature", ch, basis: "cited", src, loc: `Chapter ${ch}`, names: own ? [] : [{ name, type: "primary" }], states: {}, facts: [], links: [] };
      drafts.set(id, e); if (!byPage.has(name)) byPage.set(name, id);
    }
    const seen = Math.max(e.ch, when.first);
    if (rc) {
      const ref = refAfter(c[2], rc.index, refs);
      if (rc[1] && !e.states.rank) state(e, "rank", pick(CRANKS, rc[1])!, ref, { seen, fallback: "arc_end" });
      if (!e.states.class) state(e, "class", pick(CLASSES, rc[2])!, ref, { seen, fallback: "arc_end" });
    }
    link(e, "inhabits", place, when.first, seen);
  }
}

// ── Merge the hand-written entries ──────────────────────────────────────────
for (const l of lore) {
  const g = drafts.get(l.id), { page: _p, drop, file: _f, ...own } = l;
  if (!g) { drafts.set(l.id, { ...own, page: l.page ?? "" }); if (l.page) byPage.set(l.page, l.id); continue; }
  const names = [...own.names]; for (const n of g.names) if (!drop.has("names") && !names.some((x) => x.name.toLowerCase() === n.name.toLowerCase())) names.push(n);
  const states: EntityInput["states"] = {};
  for (const [k, v] of Object.entries(g.states)) if (!drop.has(k)) states[k] = v.map((x) => ({ ...x, src: x.src ?? "fandom" }));
  Object.assign(states, own.states);
  drafts.set(l.id, { ...g, ...own, src: "umbra", page: g.page, event: own.event ?? g.event, names: names.map((n) => ("src" in n || own.names.includes(n) ? n : { ...n, src: "fandom" })), states, facts: own.facts, links: own.links });
}
/** Short overviews: "id chapter text" per line. The chapter is the one the wiki cites for the statement. */
const unknownNotes: string[] = [];
for (const f of readdirSync(CURATED).filter((f) => f.endsWith(".notes")).sort())
  for (const line of readFileSync(`${CURATED}/${f}`, "utf8").split("\n")) {
    const m = /^([a-z0-9-]+) (\d+) (.+)$/.exec(line.trim()); if (!m) continue;
    const e = drafts.get(m[1]);
    if (!e) { unknownNotes.push(`${f}: ${m[1]}`); continue; }
    if (lore.some((l) => l.id === m[1])) continue;
    e.facts.push({ s: "overview", b: m[3], src: "umbra", ...at(Math.max(Number(m[2]), e.ch)) });
  }
type Placement = [NonNullable<EntityInput["map"]>["map"], number, number, NonNullable<EntityInput["map"]>["layer"], "approximate" | "schematic", number?];
for (const [id, [map, x, y, layer, precision, r]] of Object.entries((JSON.parse(readFileSync(`${CURATED}/placements.json`, "utf8")) as { places: Record<string, Placement> }).places)) {
  const e = drafts.get(id); if (!e) { unknownNotes.push(`placements.json: ${id}`); continue; }
  e.map = { map, x, y, layer, precision, ...(r ? { r } : {}) };
}
for (const f of later) f();
/** Relationships dated by hand: they replace the undated ones from the infoboxes. */
const relations = readFileSync(`${CURATED}/relations.rel`, "utf8").split("\n").flatMap((line) => {
  const m = /^([a-z0-9-]+) ([a-z_]+) ([a-z0-9-]+) (\d+)(?:-(\d+))?(\?)?$/.exec(line.trim()); return m ? [m] : [];
});
for (const l of lore) if (l.drop.has("links")) { const e = drafts.get(l.id)!; e.links = l.links; }
for (const [, from, type, to, ch, until, soft] of relations) {
  const a = drafts.get(from), b = drafts.get(to); if (!a || !b) { unknownNotes.push(`relations.rel: ${from} ${to}`); continue; }
  for (const [x, y] of [[a, to], [b, from]] as const) x.links = x.links.filter((k) => !(k.to === y && k.type === type && k.review));
  if (a.links.some((k) => k.to === to && k.type === type && !k.review)) continue;
  const from_ch = Math.max(Number(ch), a.ch, b.ch);
  a.links.push({ to, type, ...(soft ? { ch: Math.max(arcEnd(Number(ch)), from_ch), basis: "arc_end" as const } : at(from_ch)), ...(until ? { until: Number(until) } : {}) });
}

// ── Original one-line descriptions, composed from the facts above ───────────
const an = (s: string) => (/^[aeiou]/i.test(s) ? "An" : "A");
const nameOf = (id: string) => { const e = drafts.get(id)!; return [...e.names].filter((n) => n.type === "primary").sort((a, b) => (a.ch ?? e.ch) - (b.ch ?? e.ch))[0].name; };
for (const e of drafts.values()) {
  // single-value attributes: each later value replaces the one before it
  for (const [k, list] of Object.entries(e.states)) {
    if (["attribute", "affiliation", "enchantment", "habitat", "leader", "base"].includes(k)) continue;
    const ok = list.filter((s) => !s.review).sort((a, b) => (a.ch ?? e.ch) - (b.ch ?? e.ch));
    if (k === "rank" && e.kind === "character") {
      let top = -1; const up = ok.filter((s) => { const r = RANKS.indexOf(s.v); if (r <= top) return false; top = r; return true; });
      e.states[k] = [...up, ...list.filter((s) => s.review && RANKS.indexOf(s.v) > top)]; ok.splice(0, ok.length, ...up);
    }
    ok.forEach((s, i) => { const n = ok[i + 1]; if (n && !s.until && (n.ch ?? e.ch) > (s.ch ?? e.ch)) s.until = n.ch ?? e.ch; });
  }
  const overviews = e.facts.filter((f) => f.s === "overview").sort((a, b) => (a.ch ?? e.ch) - (b.ch ?? e.ch)), written = overviews.map((f) => f.ch ?? e.ch);
  // A later overview replaces the one before it.
  overviews.forEach((f, i) => { const next = written[i + 1]; if (!f.until && next > written[i]) f.until = next; });
  if (written.length) {
    // Until the first written overview applies, the entry only says when it appeared.
    const from = Math.min(...written);
    if (from > e.ch) e.facts.push({ s: "overview", b: `Mentioned for the first time in chapter ${e.ch}.`, src: "umbra", until: from, loc: e.loc });
    e.facts.sort((a, b) => (a.ch ?? e.ch) - (b.ch ?? e.ch));
    if (e.kind !== "memory" && e.kind !== "creature") continue;
  }
  const now = (k: string) => e.states[k]?.filter((s) => !s.review)[0], name = nameOf(e.id);
  const rank = now("rank"), cls = now("class"), type = now("type");
  const chOf = (...x: (typeof rank)[]) => Math.max(e.ch, ...x.map((s) => s?.ch ?? e.ch));
  const say = (b: string, ch: number) => e.facts.push({ s: "overview", b, src: "umbra", ...(ch === e.ch ? {} : { ch }), basis: [rank, cls, type].some((s) => s?.basis === "arc_end" && s.ch === ch && ch !== e.ch) ? "arc_end" : "cited", loc: e.loc });
  if (e.kind === "memory") {
    const owner = [...drafts.values()].flatMap((o) => o.links.filter((l) => l.type === "owns" && l.to === e.id && !l.review).map((l) => ({ o, l }))).sort((a, b) => a.l.ch! - b.l.ch!)[0];
    if (!written.length) say(owner ? `A Memory that enters ${nameOf(owner.o.id)}’s arsenal in chapter ${Math.max(owner.l.ch!, e.ch)}.` : `A Memory first seen in chapter ${e.ch}.`, Math.max(e.ch, owner?.l.ch ?? 0));
    if (!written.length && (owner?.l.ch ?? 0) > e.ch) e.facts.push({ s: "overview", b: `A Memory first seen in chapter ${e.ch}.`, src: "umbra", until: owner.l.ch!, loc: e.loc });
    if (rank) { const t = type && /weapon|armor|charm|tool/i.test(type.v) ? type.v.toLowerCase() : "Memory", tier = now("tier");
      e.facts.push({ s: "description", b: `${an(rank.v)} ${rank.v} ${t}${tier ? ` of tier ${tier.v}` : ""}.`, src: "umbra", ch: chOf(rank, type, tier), basis: [rank, type, tier].some((s) => s?.basis === "arc_end") ? "arc_end" : "cited", loc: rank.loc }); }
  } else if (e.kind === "echo") say(`${an(e.states.form?.[0].v ?? "Echo")} ${e.states.form?.[0].v ?? "Echo"} that appears in chapter ${e.ch}${rank && cls && chOf(rank, cls) === e.ch ? `, ${an(rank.v).toLowerCase()} ${rank.v} ${cls.v}` : ""}.`, e.ch);
  else if (e.kind === "creature") {
    const home = e.links.find((l) => l.type === "inhabits" && l.ch === e.ch);
    if (!written.length) say(`A creature first recorded in chapter ${e.ch}${home ? `, in ${nameOf(home.to).replace(/^The /, "the ")}` : ""}.`, e.ch);
    if (rank && cls) e.facts.push({ s: "description", b: `Its strength is measured as ${rank.v} in rank and ${cls.v} in class.`, src: "umbra", ch: chOf(rank, cls), basis: [rank, cls].some((s) => s.basis === "arc_end") ? "arc_end" : "cited", loc: rank.loc });
  } else {
    const word = { character: "Enters the story", location: "First named", faction: "First named", event: "Begins", concept: "Introduced", ability: "Introduced", memory: "", echo: "", creature: "" }[e.kind];
    say(`${word} in chapter ${e.ch}. ${name} is recorded here without a description.`, e.ch);
  }
}

// ── Chapters: titles as cited by the wiki, by majority ──────────────────────
const titles = new Map<number, Map<string, number>>();
for (const { n, title } of allRefs) {
  if (n < 1 || n > latest) continue;
  const t = title.replace(/&nbsp;/g, " ").replace(/'{2,}/g, "").replace(/\s+/g, " ").replace(/[\s,;:.]+$/, (m) => (/\.\.\./.test(m) ? "..." : "")).trim();
  if (t.length < 2 || !/^[A-Z0-9"“'‘…]/.test(t) || t.split(" ").length > 24) continue;
  const m = titles.get(n) ?? titles.set(n, new Map()).get(n)!; m.set(t, (m.get(t) ?? 0) + 1);
}
const chaptersOut = [...titles].sort((a, b) => a[0] - b[0]).flatMap(([number, m]) => {
  // Several spellings of one title count together; a single stray mention is not enough against another title.
  const g = new Map<string, { n: number; best: [string, number] }>();
  for (const [t, c] of m) { const k = t.toLowerCase().replace(/[^a-z0-9]/g, ""), o = g.get(k) ?? { n: 0, best: ["", 0] as [string, number] }; o.n += c; if (c > o.best[1]) o.best = [t, c]; g.set(k, o); }
  const s = [...g.values()].sort((a, b) => b.n - a.n);
  if (s[1] && s[1].n === s[0].n) return [];
  return [{ number, title: s[0].best[0], src: "fandom" }];
});

// ── Write ───────────────────────────────────────────────────────────────────
mkdirSync(`${OUT}/entities`, { recursive: true });
const json = (f: string, v: unknown) => writeFileSync(`${OUT}/${f}`, JSON.stringify(v, null, 1) + "\n");
const kinds = ["character", "location", "faction", "event", "memory", "echo", "creature", "ability", "concept"];
for (const k of kinds) json(`entities/${k}.json`, [...drafts.values()].filter((e) => e.kind === k).sort((a, b) => a.id.localeCompare(b.id)).map(({ page, ...e }) => e));
json("arcs.json", arcs); json("chapters.json", chaptersOut);
json("sources.json", JSON.parse(readFileSync(`${CURATED}/sources.json`, "utf8")));
json("quiz.json", JSON.parse(readFileSync(`${CURATED}/quiz.json`, "utf8")));
const stamp = [...pages.values()].map((p) => p.timestamp).sort().at(-1)!.slice(0, 10);
json("manifest.json", { version: `${stamp}+${lore.length}`, dataset: "production" });
json("omitted.json", { note: "Pages and table rows the build left out, with the reason.", unnamed_table_rows: unnamed, table_rows: tableRows, latest_cited_chapter: latest, skipped: skip.pages, missing });
const count = (k: string) => [...drafts.values()].filter((e) => e.kind === k).length;
console.log(`${drafts.size} entries (${kinds.map((k) => `${count(k)} ${k}`).join(", ")}), ${chaptersOut.length} chapter titles, latest chapter ${latest}. ${missing.length} pages omitted.`);
const bare = [...drafts.values()].filter((e) => e.facts.some((f) => f.b.includes("without a description")));
if (unknownNotes.length) console.log(`Notes without an entry: ${unknownNotes.join(", ")}`);
if (process.argv.includes("--bare")) for (const e of bare) console.log(`${e.kind}\t${e.id}\t${e.ch}\t${e.page}`);
else if (bare.length) console.log(`${bare.length} entries still lack a written description (--bare lists them).`);
