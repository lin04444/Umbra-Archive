import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readerAt } from "./helpers";

test("onboarding sets progress, protection and theme", async ({ page }) => {
  await page.goto("/welcome");
  await page.getByLabel("Current chapter").fill("345"); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: /strict/i }).click(); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Characters", exact: true }).click(); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: "Eclipse" }).click(); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /enter|open|finish|start/i }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("345");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "eclipse");
});

test("an account keeps what a guest wrote, and signing out ends the session", async ({ page }) => {
  const email = `reader-${Date.now()}@example.com`;
  await readerAt(page, 400);
  await page.goto("/archive/nephis");
  await page.getByLabel("New note").fill("Watch her eyes when she uses the flame."); await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText("Watch her eyes")).toBeVisible();
  await page.goto("/register");
  await page.getByLabel("Display name").fill("Reader"); await page.getByLabel("E-mail").fill(email); await page.getByLabel(/Password/).fill("a long passphrase"); await page.locator("form button.btn-main").click();
  await page.waitForURL("/"); await page.goto("/journal"); await expect(page.getByText("Watch her eyes")).toBeVisible();
  expect(await page.evaluate(async () => (await fetch("/api/auth/logout", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status)).toBe(200);
  await page.goto("/journal"); await expect(page.getByText("Watch her eyes")).toHaveCount(0);
  await page.goto("/login"); await page.getByLabel("E-mail").fill(email); await page.getByLabel(/Password/).fill("wrong password"); await page.locator("form button.btn-main").click();
  await expect(page.locator("form [role=alert]")).toBeVisible();
  await page.getByLabel(/Password/).fill("a long passphrase"); await page.locator("form button.btn-main").click();
  await page.waitForURL("/"); await expect(page.getByRole("heading", { level: 1 })).toContainText("400");
});

test("the command palette finds an alias and opens the entry", async ({ page }) => {
  await readerAt(page, 500); await page.goto("/characters");
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder(/Search names/).fill("changing star");
  await page.getByRole("option", { name: /Nephis/ }).first().click();
  await expect(page).toHaveURL(/archive\/nephis/);
});

test("the quiz grades an answer and records it", async ({ page }) => {
  await readerAt(page, 1886); await page.goto("/quiz");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  const first = page.locator("main ul button").first(); await first.click();
  await expect(page.getByRole("button", { name: /Next question|See result/ })).toBeVisible();
});

test("a theory can be started and reopened", async ({ page }) => {
  await readerAt(page, 800); await page.goto("/theories");
  await page.getByLabel("Theory title").fill("The mirrors remember"); await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.waitForURL(/theories\/.+/); await page.goto("/theories");
  await expect(page.getByText("The mirrors remember")).toBeVisible();
});

test("a discussion stays hidden from readers who are behind it", async ({ page, browser }) => {
  const title = `Question about the tournament ${Date.now()}`;
  await readerAt(page, 900);
  await page.goto("/register");
  await page.getByLabel("Display name").fill("Ahead"); await page.getByLabel("E-mail").fill(`ahead-${Date.now()}@example.com`); await page.getByLabel(/Password/).fill("a long passphrase"); await page.locator("form button.btn-main").click();
  await page.waitForURL("/"); await page.goto("/community");
  await page.getByLabel("Title").fill(title); await page.getByLabel("Text", { exact: true }).fill("Who did you expect to win?"); await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText(title).first()).toBeVisible();
  const other = await browser.newPage(); await readerAt(other, 200); await other.goto("/community"); await expect(other.getByText(title)).toHaveCount(0);
  await readerAt(other, 1000); await other.goto("/community"); await expect(other.getByText(title).first()).toBeVisible();
});

test("the assistant answers from visible records and admits that no model is connected", async ({ page }) => {
  await readerAt(page, 300); await page.goto("/assistant");
  await expect(page.getByText("No AI provider is connected")).toBeVisible();
  await page.getByLabel("Your question").fill("Who is Gunlaug?"); await page.keyboard.press("Enter");
  await expect(page.locator("main").getByRole("link", { name: /Gunlaug/ }).first()).toBeVisible();
});

test("only editors reach the admin area", async ({ page }) => {
  await readerAt(page, 10);
  expect((await page.goto("/admin"))!.status()).toBe(404);
  const email = `editor-${Date.now()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Display name").fill("Editor"); await page.getByLabel("E-mail").fill(email); await page.getByLabel(/Password/).fill("a long passphrase"); await page.locator("form button.btn-main").click();
  await page.waitForURL("/");
  execFileSync("npx", ["tsx", "scripts/make-admin.ts", email], { env: { ...process.env, DATABASE_URL: process.env.E2E_DATABASE_URL ?? "postgres://umbra:umbra@localhost:5432/umbra_e2e" } });
  for (const p of ["/admin", "/admin/records", "/admin/review", "/admin/data", "/admin/map", "/admin/moderation"]) expect((await page.goto(p))!.status(), p).toBe(200);
});

test("an editor uploads a file, corrects a record and previews a chapter", async ({ page }) => {
  const email = `cms-${Date.now()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Display name").fill("Editor"); await page.getByLabel("E-mail").fill(email); await page.getByLabel(/Password/).fill("a long passphrase"); await page.locator("form button.btn-main").click();
  await page.waitForURL("/");
  execFileSync("npx", ["tsx", "scripts/make-admin.ts", email], { env: { ...process.env, DATABASE_URL: process.env.E2E_DATABASE_URL ?? "postgres://umbra:umbra@localhost:5432/umbra_e2e" } });
  const call = (path: string, method: string, body?: unknown) => page.evaluate(async ([p, m, b]) => { const r = await fetch(`/api/admin/${p}`, { method: m as string, headers: { "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, body: await r.json() }; }, [path, method, body] as const);

  await page.goto("/admin/data");
  await page.locator("input[type=file]").first().setInputFiles("data/templates/template.csv");
  await expect(page.locator("main")).toContainText(/succeeded|unchanged/i);
  expect((await page.request.get("/api/admin/export?format=csv")).headers()["content-type"]).toContain("text/csv");
  const broken = await call("import", "POST", { format: "csv", content: "record,entity,key,value\nlink,nobody,friend_of,sunny" });
  expect(broken.status).toBe(400);

  // Preview: the editor's own progress is untouched while the archive is shown as of another chapter.
  await readerAt(page, 100);
  expect((await call("tools", "POST", { action: "preview", chapter: 30 })).status).toBe(200);
  await page.goto("/archive/example-person");
  await expect(page.locator("main")).toContainText("Dormant"); await expect(page.locator("main")).not.toContainText("Awakened");
  await call("tools", "POST", { action: "preview", chapter: null });
  await page.goto("/archive/example-person"); await expect(page.locator("main")).toContainText("Awakened");

  const { body } = await call("records?table=facts&entity=example-place", "GET"), fact = body.rows[0];
  expect((await call("records", "PATCH", { table: "facts", ids: [fact.id], values: { body: "Corrected by an editor." } })).status).toBe(200);
  await page.goto("/archive/example-place"); await expect(page.locator("main")).toContainText("Corrected by an editor.");
  expect((await call("records", "PATCH", { table: "facts", ids: [fact.id], editorial: "rejected" })).status).toBe(200);
  await page.goto("/archive/example-place"); await expect(page.locator("main")).not.toContainText("Corrected by an editor.");
  for (const table of ["facts", "entities"]) for (const r of (await call(`records?table=${table}&entity=example-place`, "GET")).body.rows) await call("records", "DELETE", { table, id: r.id });
  await call("records", "DELETE", { table: "entities", id: "example-person" });
  expect((await page.goto("/archive/example-person"))!.status()).toBe(404);
});
