/** Chat provider abstraction. Keys stay on the server; no provider means no answer, never a simulated one. */
export interface Turn { role: "user" | "assistant"; content: string }
type Provider = "anthropic" | "openai" | "ollama";
const BASE: Record<Provider, string> = { anthropic: "https://api.anthropic.com", openai: "https://api.openai.com/v1", ollama: "http://localhost:11434" };

export function aiConfig() {
  const provider = process.env.AI_PROVIDER as Provider | undefined;
  const model = process.env.AI_MODEL;
  if (!provider || !(provider in BASE) || !model) return null;
  if (provider === "anthropic" && !process.env.AI_API_KEY) return null;
  return { provider, model, key: process.env.AI_API_KEY ?? "", base: (process.env.AI_BASE_URL || BASE[provider]).replace(/\/$/, "") };
}

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(90_000) });
  if (!r.ok) {
    console.error("AI provider", r.status, (await r.text()).slice(0, 500));
    throw new Error(`The AI provider answered with status ${r.status}.`);
  }
  return r.json();
}

export async function complete(system: string, turns: Turn[]): Promise<string> {
  const c = aiConfig();
  if (!c) throw new Error("No AI provider is configured.");
  if (c.provider === "anthropic") {
    const r = await post(`${c.base}/v1/messages`, { "x-api-key": c.key, "anthropic-version": "2023-06-01" }, { model: c.model, max_tokens: 4096, system, messages: turns });
    const text = (r.content ?? []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
    if (!text) throw new Error("The model returned no answer.");
    return text;
  }
  const messages = [{ role: "system", content: system }, ...turns];
  if (c.provider === "openai") {
    const r = await post(`${c.base}/chat/completions`, c.key ? { Authorization: `Bearer ${c.key}` } : {}, { model: c.model, messages });
    return r.choices[0].message.content;
  }
  const r = await post(`${c.base}/api/chat`, {}, { model: c.model, messages, stream: false });
  return r.message.content;
}
