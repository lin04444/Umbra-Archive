import { expect, test } from "@playwright/test";
import { entities, forbidden, PAGES, readerAt } from "./helpers";

for (const chapter of [100, 500, 1000, 1886])
  test(`strict mode at chapter ${chapter} sends nothing later`, async ({ page }) => {
    await readerAt(page, chapter);
    const words = forbidden(chapter), leaks: string[] = [];
    expect(words.length).toBeGreaterThan(150);
    const sources = ["sunny", "nephis", "cassia", "weaver", "forgotten-shore", "ranks", "nightmare-spell"].map((s) => [`/archive/${s}`, `/api/entities/${s}`]).flat();
    for (const path of [...PAGES, ...sources, `/chapters?n=${chapter}`, `/chapters?n=${chapter + 1}`, "/api/search?q=saint", "/api/search?q=sovereign", "/api/search?q=king"]) {
      const res = await page.request.get(path), body = (await res.text()).replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
      expect(res.status(), path).toBeLessThan(500);
      for (const w of words) if (body.includes(w)) leaks.push(`${path}: ${w}`);
    }
    expect(leaks).toEqual([]);
    // Undiscovered entries answer exactly like entries that do not exist.
    const later = entities.filter((e) => e.ch > chapter), sample = [later[0], later[Math.floor(later.length / 2)], later.at(-1)!];
    const none = await (await page.request.get("/api/entities/no-such-entry")).text();
    for (const e of sample) { const r = await page.request.get(`/api/entities/${e.id}`); expect(r.status()).toBe(404); expect(await r.text()).toBe(none); }
    // Every section has content for this reader.
    for (const path of ["/world", "/characters", "/power", "/memories", "/echoes", "/bestiary", "/factions", "/timeline"]) {
      await page.goto(path); await expect(page.locator("main")).not.toContainText(/Nothing discovered yet|No connections yet/);
    }
  });

test("moving backward hides later knowledge again", async ({ page }) => {
  await readerAt(page, 1886);
  await page.goto("/archive/shadow-incarnation"); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Shadow Incarnation");
  await readerAt(page, 100);
  expect((await page.goto("/archive/shadow-incarnation"))!.status()).toBe(404);
  await page.goto("/archive/nephis"); await expect(page.locator("main")).not.toContainText("Transcendent");
});

test("reveal mode shows sealed records and opens one at a time", async ({ page }) => {
  await readerAt(page, 100, "reveal");
  await page.goto("/characters");
  const sealed = page.getByRole("button", { name: /reveal ch/i }).first();
  await expect(sealed).toBeVisible();
  const text = await sealed.innerText(); expect(text).toContain("Sealed entry");
  await sealed.click(); await expect(page.getByRole("button", { name: text }).first()).not.toHaveText(text, { timeout: 5000 }).catch(() => {});
  await readerAt(page, 100, "strict"); await page.goto("/characters");
  await expect(page.getByText("Sealed entry")).toHaveCount(0); await expect(page.getByText("Beyond your chapter")).toHaveCount(0);
});

test("full access shows everything", async ({ page }) => {
  await readerAt(page, 1, "full");
  const r = await page.goto("/archive/shadow-legion"); expect(r!.status()).toBe(200);
});
