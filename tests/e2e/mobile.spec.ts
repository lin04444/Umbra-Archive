import { expect, test } from "@playwright/test";
import { PAGES, readerAt } from "./helpers";

test("no page scrolls sideways, and the menu works", async ({ page }) => {
  await readerAt(page, 1000);
  for (const path of [...PAGES, "/archive/sunny"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  await page.goto("/");
  const menu = page.getByRole("button", { name: /menu|navigation/i }).first();
  if (await menu.isVisible()) { await menu.click(); await page.getByRole("link", { name: "Bestiary" }).last().click(); await expect(page).toHaveURL(/bestiary/); }
});
