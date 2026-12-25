import { expect, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";

/** Starts a guest at a chapter without going through the onboarding pages. */
export async function readerAt(page: Page, current_chapter: number, spoiler_mode = "strict") {
  if (page.url() === "about:blank") await page.goto("/about");
  const status = await page.evaluate(async (b) => (await fetch("/api/prefs", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })).status, { current_chapter, spoiler_mode, onboarded: true });
  expect(status).toBe(200);
}
type Entity = { id: string; kind: string; ch: number; names: { name: string; ch?: number; type: string; review?: string }[]; facts: { b: string; ch?: number; review?: string }[] };
export const entities: Entity[] = readdirSync("data/production/entities").flatMap((f) => JSON.parse(readFileSync(`data/production/entities/${f}`, "utf8")));

const arcs: { title: string; chapter_start: number }[] = JSON.parse(readFileSync("data/production/arcs.json", "utf8"));
const text = (e: Entity) => [...e.names.map((n) => ({ t: n.name, ch: n.ch ?? e.ch })), ...e.facts.map((f) => ({ t: f.b, ch: f.ch ?? e.ch }))];
/** Every multi-word name and every sentence that must not be sent to a reader at this chapter. */
export function forbidden(chapter: number) {
  const open = entities.flatMap(text).filter((x) => x.ch <= chapter).map((x) => x.t).concat(arcs.filter((a) => a.chapter_start <= chapter).map((a) => a.title)).join("\n"); // a volume title is known once the volume begins
  return [...new Set(entities.flatMap(text).filter((x) => x.ch > chapter && (/\s/.test(x.t) || x.t.length > 8)).map((x) => x.t))].filter((t) => !open.includes(t));
}
export const PAGES = ["/", "/world", "/characters", "/power", "/memories", "/echoes", "/bestiary", "/factions", "/timeline", "/graph", "/assistant", "/theories", "/journal", "/community", "/settings", "/chapters", "/quiz", "/return", "/compare", "/about"];
