import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, expect, it } from "vitest";
import { aiConfig, complete } from "@/lib/ai";

const keep = { ...process.env };
afterEach(() => { process.env = { ...keep }; });

it("reports no provider when none is configured", async () => {
  delete process.env.AI_PROVIDER;
  expect(aiConfig()).toBeNull();
  await expect(complete("s", [])).rejects.toThrow("No AI provider");
});
it.each([
  ["anthropic", "/v1/messages", { content: [{ type: "text", text: "answer" }] }],
  ["openai", "/chat/completions", { choices: [{ message: { content: "answer" } }] }],
  ["ollama", "/api/chat", { message: { content: "answer" } }],
])("speaks the %s format and sends the system prompt", async (provider, path, reply) => {
  let seen = { url: "", body: "" };
  const server = createServer((req, res) => { let body = ""; req.on("data", (c) => (body += c)).on("end", () => { seen = { url: req.url!, body }; res.setHeader("content-type", "application/json"); res.end(JSON.stringify(reply)); }); });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  Object.assign(process.env, { AI_PROVIDER: provider, AI_MODEL: "m", AI_API_KEY: "k", AI_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` });
  expect(await complete("only known passages", [{ role: "user", content: "who?" }])).toBe("answer");
  expect(seen.url).toBe(path); expect(seen.body).toContain("only known passages");
  server.close();
});
