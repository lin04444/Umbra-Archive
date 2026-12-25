import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { newToken } from "@/lib/crypto";
import { HttpError, route } from "@/lib/api";
import { appUrl, credentials, PROVIDERS } from "@/lib/oauth";

export const GET = route(null, async (_, { params }) => {
  const c = credentials(params.provider);
  if (!c) throw new HttpError(404, "This sign-in provider is not configured.");
  const state = newToken();
  (await cookies()).set("umbra_oauth", `${params.provider}:${state}`, { httpOnly: true, sameSite: "lax", path: "/api/auth/oauth", maxAge: 600, secure: appUrl().startsWith("https:") });
  const p = PROVIDERS[params.provider];
  const url = new URL(p.authorize);
  url.search = new URLSearchParams({ client_id: c.id, redirect_uri: `${appUrl()}/api/auth/oauth/${params.provider}/callback`, response_type: "code", scope: p.scope, state }).toString();
  return NextResponse.redirect(url);
});
