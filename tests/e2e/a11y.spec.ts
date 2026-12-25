import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { PAGES, readerAt } from "./helpers";

for (const group of [0, 1, 2])
  test(`pages have no serious accessibility faults (${group + 1}/3)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await readerAt(page, 1000);
    const found: string[] = [];
    for (const path of [...PAGES, "/archive/sunny", "/login", "/welcome"].filter((_, i) => i % 3 === group)) {
      await page.goto(path); await page.waitForTimeout(400);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude(".react-flow").analyze();
      for (const v of r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")) found.push(`${path} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
    }
    expect(found).toEqual([]);
  });
