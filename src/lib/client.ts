"use client";
export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(`/api/${path}`, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? `Request failed (${r.status})`);
  return data as T;
}
export const toast = (message: string, tone: "ok" | "error" = "ok") => window.dispatchEvent(new CustomEvent("umbra:toast", { detail: { message, tone } }));
export const attempt = async (run: () => Promise<unknown>, done?: string) => {
  try { await run(); if (done) toast(done); return true; } catch (e) { toast((e as Error).message, "error"); return false; }
};
