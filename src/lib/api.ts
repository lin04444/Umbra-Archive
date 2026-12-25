import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z, type ZodType } from "zod";
import { sql } from "./db";
import { getSession } from "./session";
import { hashToken } from "./crypto";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Fixed-window limiter in the database, so it holds across server instances. */
export async function rateLimit(bucket: string, max: number, seconds: number, identity?: string) {
  let who = identity;
  if (!who) {
    const { user } = await getSession();
    const h = await headers();
    who = user?.id ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  }
  const start = new Date(Math.floor(Date.now() / (seconds * 1000)) * seconds * 1000);
  const [{ hits }] = await sql`
    insert into rate_limits (key, window_start) values (${`${bucket}:${hashToken(who).slice(0, 24)}`}, ${start})
    on conflict (key, window_start) do update set hits = rate_limits.hits + 1 returning hits`;
  if (Math.random() < 0.01) await sql`delete from rate_limits where window_start < now() - interval '2 days'`;
  if (hits > max) throw new HttpError(429, "Too many requests. Please wait a moment and try again.");
}

function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  return new URL(origin).host === host || origin === process.env.APP_URL;
}

type Params = Record<string, string>;
export function route<S extends ZodType>(
  schema: S | null,
  run: (input: z.infer<S>, info: { params: Params; req: Request }) => Promise<unknown>,
) {
  return async (req: Request, { params }: { params: Promise<Params> }) => {
    try {
      const mutating = !["GET", "HEAD"].includes(req.method);
      if (mutating && !sameOrigin(req)) throw new HttpError(403, "Cross-origin request refused.");
      let raw: unknown = {};
      if (mutating) {
        const text = await req.text();
        if (text.length > 12_000_000) throw new HttpError(413, "Request is too large.");
        try { raw = text ? JSON.parse(text) : {}; } catch { throw new HttpError(400, "Malformed JSON."); }
      } else raw = Object.fromEntries(new URL(req.url).searchParams);
      const input = schema ? schema.parse(raw) : raw;
      const out = await run(input as z.infer<S>, { params: (await params) as Params, req });
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof z.ZodError)
        return NextResponse.json({ error: e.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ") }, { status: 400 });
      const code = (e as { code?: string }).code;
      if (code === "42501") return NextResponse.json({ error: "Not allowed." }, { status: 403 });
      if (code?.startsWith("23")) return NextResponse.json({ error: `The change breaks a data rule: ${(e as Error).message}` }, { status: 409 });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong on the server." }, { status: 500 });
    }
  };
}
