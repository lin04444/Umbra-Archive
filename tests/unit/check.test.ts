import { describe, expect, it } from "vitest";
import { check, SECTIONS, type Vocabulary } from "../../pipeline/lib/check";
import { DatasetInput, flatten } from "../../pipeline/lib/format";
import { csvToDataset, parseCsv, toCsv } from "../../src/lib/csv";
import { contextFor, EVERYTHING } from "../../src/lib/spoiler";
import { shortestPath } from "../../src/lib/layout";

const vocab: Vocabulary = { attributes: [{ kind: "character", key: "rank", allowed: ["Dormant", "Awakened"], multi: false }], types: ["friend_of"], sections: SECTIONS };
const source = { id: "s", title: "S", kind: "editorial", license: "x", permission: "x", availability: "available", attribution: "x" };
const person = (id: string, name: string, ch: number, extra = {}) => ({ id, kind: "character", ch, basis: "cited", src: "s", names: [{ name }], facts: [{ s: "overview", b: "A person of note in this test." }], ...extra });
const run = (entities: unknown[], more = {}) => { const d = DatasetInput.parse({ version: "t", sources: [source], entities, ...more }); return check(d, flatten(d), vocab).map((i) => `${i.level}:${i.code}`); };

describe("dataset checks", () => {
  it("accepts a clean dataset", () => expect(run([person("ann", "Ann", 1)])).toEqual([]));
  it("catches an address that gives away a later name", () => expect(run([{ ...person("queen-ann", "Mask", 1), names: [{ name: "Mask" }, { name: "Queen Ann", ch: 90 }] }])).toContain("error:slug-leak"));
  it("catches later names in text, whole words only", () => {
    expect(run([person("ann", "Ann", 1, { facts: [{ s: "overview", b: "Ann is related to Boris somehow." }] }), person("boris", "Boris", 50)])).toContain("review:spoiler-mention");
    expect(run([person("ann", "Ann", 1, { facts: [{ s: "overview", b: "The Borisov family is unrelated." }] }), person("boris", "Boris", 50)])).toEqual([]);
  });
  it("catches later names in quiz choices", () => expect(run([person("ann", "Ann", 1), person("boris", "Boris", 50)], { quiz: [{ id: "q", category: "characters", difficulty: 1, prompt: "Who?", choices: ["Ann", "Boris"], answer: 0, explanation: "Ann.", ch: 5, src: "s" }] })).toContain("review:spoiler-mention"));
  it("catches contradictions, duplicates, dangling links and early links", () => {
    expect(run([person("ann", "Ann", 1, { states: { rank: [{ v: "Dormant" }, { v: "Awakened" }] } })])).toContain("review:contradiction");
    expect(run([person("ann", "Ann", 1), person("ann-2", "Ann", 5)])).toContain("review:duplicate-entity");
    expect(run([person("ann", "Ann", 1, { links: [{ to: "zed", type: "friend_of" }] })])).toContain("error:dangling");
    expect(run([person("ann", "Ann", 1, { links: [{ to: "boris", type: "friend_of" }] }), person("boris", "Boris", 50)])).toContain("error:threshold");
  });
});
describe("spoiler limit", () => {
  const p = { current_chapter: 100, furthest_chapter: 900, spoiler_mode: "strict" as const, keep_unlocked: false };
  it("follows the current chapter unless the reader says otherwise", () => {
    expect(contextFor("u", p).limit).toBe(100);
    expect(contextFor("u", { ...p, keep_unlocked: true }).limit).toBe(900);
    expect(contextFor("u", { ...p, spoiler_mode: "full" }).limit).toBe(EVERYTHING);
    expect(contextFor(null, null)).toEqual({ userId: null, limit: 1, mode: "strict" });
    expect(contextFor("u", { ...p, spoiler_mode: "full" }, 40)).toMatchObject({ limit: 40, mode: "strict" });
  });
});
describe("csv", () => {
  it("round-trips awkward cells and defuses formulas", () => {
    expect(parseCsv(toCsv([{ a: 'say "hi", ok\nnext', b: "" }]))).toEqual([{ a: 'say "hi", ok\nnext', b: "" }]);
    expect(toCsv([{ a: "=1+1" }])).toContain("'=1+1");
  });
  it("builds a dataset", () => {
    const d = csvToDataset("record,entity,key,value,chapter,until,basis,source,locator\nentity,ann,character,Ann,3,,cited,s,\nstate,ann,rank,Dormant,3,9,,,\nfact,ann,overview,\"Someone, somewhere, in a test.\",3,,,,");
    expect(DatasetInput.parse(d).entities[0]).toMatchObject({ id: "ann", ch: 3, states: { rank: [{ v: "Dormant", until: 9 }] } });
  });
});
it("finds the shortest path", () => expect(shortestPath([{ id: "1", a: "a", b: "b" }, { id: "2", a: "c", b: "b" }, { id: "3", a: "c", b: "d" }], "a", "d")).toEqual({ nodes: ["a", "b", "c", "d"], edges: ["1", "2", "3"] }));
