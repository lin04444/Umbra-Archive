import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Sql } from "postgres";
import { freshDatabase } from "./db";
import { loadDataset } from "../../pipeline/lib/format";
import { importDataset } from "../../pipeline/lib/importer";
import type { ReaderContext } from "../../src/lib/db";

let owner: Sql, db: typeof import("../../src/lib/db"), archive: typeof import("../../src/lib/archive"), retrieval: typeof import("../../src/lib/retrieval");
const at = (limit: number, mode: ReaderContext["mode"] = "strict", userId: string | null = null): ReaderContext => ({ limit, mode, userId });

beforeAll(async () => {
  owner = await freshDatabase();
  [db, archive, retrieval] = await Promise.all([import("../../src/lib/db"), import("../../src/lib/archive"), import("../../src/lib/retrieval")]);
  const r = await importDataset(owner, loadDataset("data/demo"), { origin: "test" });
  expect(r.issues.filter((i) => i.level === "error")).toEqual([]);
});
afterAll(async () => { await owner.end(); await db.sql.end(); });

describe("spoiler engine", () => {
  it("shows nothing when no limit is set", async () => {
    const n = await db.sql.begin(async (tx) => { await tx`set local role umbra_reader`; return (await tx`select count(*)::int as n from reader.entities`)[0].n; });
    expect(n).toBe(0);
  });
  it("gives the reader role no access to the base tables", async () => {
    for (const t of ["entities", "facts", "entity_names", "entity_states", "connections", "quiz_questions", "chapters", "narrative_arcs", "review_items", "users", "sessions", "record_revisions"])
      await expect(db.asReader(at(9999, "full"), (tx) => tx`select * from ${tx(t)} limit 1`), t).rejects.toMatchObject({ code: "42501" });
  });
  it("filters entries, facts, names, states and relationships independently", async () => {
    const view = async (limit: number) => db.asReader(at(limit), async (tx) => { const e = (await archive.entityHead(tx, "demo-wanderer"))!; return { e, ...(await archive.entityProfile(tx, e)) }; });
    const early = await view(45), mid = await view(100), late = await view(250);
    expect(early.e.states.rank).toEqual(["Dormant"]);
    expect(mid.e.states.rank).toEqual(["Awakened"]);
    expect(late.e.states.rank).toEqual(["Ascended"]);
    expect(early.connections.map((c) => c.name)).toEqual(["Demo Compass"]);
    expect(mid.connections.map((c) => c.name).sort()).toEqual(["Demo Compass", "Demo Order"]);
    expect(mid.e.aliases).toEqual([]);
    expect(late.e.aliases).toEqual(["Keeper of Tests"]);
  });
  it("does not disclose that something will change", async () => {
    const p = await db.asReader(at(100), async (tx) => archive.entityProfile(tx, (await archive.entityHead(tx, "demo-wanderer"))!));
    expect(p.facts.find((f) => f.body.includes("last of the invented"))!.superseded_at).toBeNull();
    expect(p.connections.find((c) => c.type === "member_of")!.superseded_at).toBeNull();
    const [arc] = await db.asReader(at(50), (tx) => archive.listArcs(tx));
    expect(arc.chapter_end).toBeNull();
    const [event] = await db.asReader(at(125), (tx) => archive.listEvents(tx));
    expect([event.chapter_start, event.chapter_end]).toEqual([120, null]);
  });
  it("hides again when the reader moves back", async () => {
    const names = async (n: number) => (await db.asReader(at(n), (tx) => archive.listEntities(tx, ["character"]))).map((e) => e.name);
    expect(await names(250)).toEqual(["Demo Wanderer", "Unmasked Demo Rival"]);
    expect(await names(249)).toEqual(["Demo Rival", "Demo Wanderer"]);
    expect(await names(119)).toEqual(["Demo Wanderer"]);
  });
  it("keeps later names and text out of search and AI retrieval", async () => {
    expect(await db.asReader(at(119), (tx) => archive.searchArchive(tx, "Demo Rival"))).not.toContainEqual(expect.objectContaining({ slug: "demo-rival" }));
    expect(await db.asReader(at(199), (tx) => archive.searchArchive(tx, "SECRET-TWO-HUNDRED"))).toEqual([]);
    expect(JSON.stringify(await retrieval.retrieve(at(199), "What did the Demo Wanderer learn about the order?"))).not.toContain("SECRET");
    expect(JSON.stringify(await retrieval.retrieve(at(200), "What did the Demo Wanderer learn about the order?"))).toContain("SECRET");
  });
  it("reports sealed records only in reveal mode, and never their text", async () => {
    const sealed = (mode: ReaderContext["mode"]) => db.asReader(at(100, mode), async (tx) => ({ r: await tx`select * from reader.sealed_records('demo-wanderer')`, e: await tx`select * from reader.sealed_entities('character')` }));
    const strict = await sealed("strict");
    expect([strict.r.length, strict.e.length]).toEqual([0, 0]);
    const open = await sealed("reveal");
    expect(open.r.length).toBeGreaterThan(0);
    expect(open.e).toHaveLength(1);
    expect(JSON.stringify(open)).not.toMatch(/SECRET|demo-rival|Rival/);
    const token = open.e[0].token;
    expect(await db.asReader(at(100, "strict"), (tx) => tx`select * from reader.unseal(${token})`)).toHaveLength(0);
    expect((await db.asReader(at(100, "reveal"), (tx) => tx`select * from reader.unseal(${token})`))[0].title).toBe("Demo Rival");
  });
  it("grades quiz answers without publishing them", async () => {
    const [q] = await db.asReader(at(40), (tx) => tx`select * from reader.quiz`);
    expect(q).not.toHaveProperty("answer");
    expect(await db.asReader(at(39), (tx) => tx`select * from reader.grade(${q.id}, 0)`)).toHaveLength(0);
    expect((await db.asReader(at(40), (tx) => tx`select * from reader.grade(${q.id}, 0)`))[0].correct).toBe(true);
  });
  it("refuses a record that would be visible before its subject", async () => {
    await expect(owner`insert into facts (id, entity_id, section, body, revealed_at, basis, source_id) values ('x', 'demo-rival', 'overview', 'Too early by far.', 5, 'cited', 'demo')`).rejects.toThrow(/earlier than its subject/);
    await expect(owner`insert into connections (id, from_id, to_id, type, revealed_at, basis, source_id) values ('x', 'demo-wanderer', 'demo-rival', 'friend_of', 119, 'cited', 'demo')`).rejects.toThrow(/earlier than its subject/);
  });
  it("hides unpublished records at any chapter", async () => {
    await owner`update entities set editorial = 'unverified' where id = 'demo-order'`;
    const p = await db.asReader(at(9999, "full"), async (tx) => archive.entityProfile(tx, (await archive.entityHead(tx, "demo-wanderer"))!));
    expect(p.connections.map((c) => c.slug)).not.toContain("demo-order");
    await owner`update entities set editorial = 'published' where id = 'demo-order'`;
  });
});

describe("private data and community", () => {
  let a: string, b: string, guest: string;
  beforeAll(async () => {
    const add = async (email: string | null) => { const [u] = await owner`insert into users (email, is_guest, display_name) values (${email}, ${!email}, 'T') returning id`; await owner`insert into preferences (user_id) values (${u.id})`; return u.id as string; };
    [a, b, guest] = [await add("a@test.invalid"), await add("b@test.invalid"), await add(null)];
  });
  it("isolates notes between readers", async () => {
    await db.asReader(at(10, "strict", a), (tx) => tx`insert into notes (user_id, body, written_at_chapter) values (${a}, 'private', 10)`);
    expect(await db.asReader(at(10, "strict", b), (tx) => tx`select * from notes`)).toHaveLength(0);
    expect(await db.asReader(at(10), (tx) => tx`select * from notes`)).toHaveLength(0);
    await expect(db.asReader(at(10, "strict", b), (tx) => tx`insert into notes (user_id, body, written_at_chapter) values (${a}, 'forged', 10)`)).rejects.toMatchObject({ code: "42501" });
  });
  it("shows discussions only up to the reader's chapter and honours blocks", async () => {
    const [p] = await db.asReader(at(200, "strict", a), (tx) => tx`insert into posts (user_id, kind, title, body, chapter) values (${a}, 'lore', 'Late talk', 'text', 200) returning id`);
    const seen = (limit: number, u: string | null) => db.asReader(at(limit, "strict", u), (tx) => tx`select id from posts`);
    expect(await seen(199, b)).toHaveLength(0);
    expect(await seen(200, b)).toHaveLength(1);
    await db.asReader(at(200, "strict", a), (tx) => tx`insert into user_blocks values (${a}, ${b}, 'block')`);
    expect(await seen(200, b)).toHaveLength(0);
    await expect(db.asReader(at(200, "strict", guest), (tx) => tx`insert into posts (user_id, kind, title, body, chapter) values (${guest}, 'lore', 'Guest post', 'x', 1)`)).rejects.toMatchObject({ code: "42501" });
    expect(await db.asReader(at(200, "strict", b), (tx) => tx`delete from posts where id = ${p.id} returning id`)).toHaveLength(0);
  });
});

describe("import", () => {
  it("is incremental, versioned and leaves CMS edits alone", async () => {
    const d = loadDataset("data/demo");
    const again = await importDataset(owner, d, { origin: "test" });
    expect([again.inserted, again.updated]).toEqual([0, 0]);
    d.entities[0].states.rank[0].until = 49;
    const changed = await importDataset(owner, d, { origin: "test" });
    expect([changed.inserted, changed.updated]).toEqual([0, 1]);
    expect(await owner`select 1 from record_revisions where record_type = 'entity_states' and record_id like 'demo-wanderer%'`).not.toHaveLength(0);
    await owner`update facts set body = 'Edited by a person in the CMS.', content_hash = null where entity_id = 'demo-harbour'`;
    const kept = await importDataset(owner, d, { origin: "test" });
    expect(kept.protected).toBe(1);
    expect((await owner`select body from facts where entity_id = 'demo-harbour'`)[0].body).toMatch(/Edited/);
  });
  it("holds back text that names something later, and rejects broken files", async () => {
    const d = loadDataset("data/demo");
    d.entities[0].facts.push({ s: "biography", b: "Will one day face Demo Rival in the harbour.", ch: 30 });
    const r = await importDataset(owner, d, { origin: "test" });
    expect(r.withheld).toBe(1);
    expect(r.issues.find((i) => i.code === "spoiler-mention")!.message).toContain("Demo Rival");
    expect(JSON.stringify(await db.asReader(at(9999, "full"), (tx) => tx`select body from reader.facts`))).not.toContain("one day face");
    d.entities[0].links.push({ to: "nobody", type: "friend_of" });
    expect((await importDataset(owner, d, { origin: "test" })).status).toBe("rejected");
  });
  it("moves markers with the dataset, but not one an administrator placed", async () => {
    const d = loadDataset("data/demo"), e = d.entities.find((x) => x.map)!;
    const x = async () => (await owner`select x from map_placements where entity_id = ${e.id}`)[0].x;
    await importDataset(owner, d, { origin: "test" });
    e.map!.x += 40; await importDataset(owner, d, { origin: "test" });
    expect(await x()).toBe(e.map!.x);
    await owner`update map_placements set x = 7, edited = true where entity_id = ${e.id}`;
    await importDataset(owner, d, { origin: "test" });
    expect(await x()).toBe(7);
  });
});
