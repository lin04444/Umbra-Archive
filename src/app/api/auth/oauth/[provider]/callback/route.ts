import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, route } from "@/lib/api";
import { signIn, upgradeGuest } from "@/lib/accounts";
import { sql } from "@/lib/db";
import { appUrl, credentials, PROVIDERS } from "@/lib/oauth";

export const GET = route(z.object({ code: z.string().optional(), state: z.string().optional() }), async ({ code, state }, { params }) => {
  const c = credentials(params.provider);
  const jar = await cookies();
  if (!c || !code || !state || jar.get("umbra_oauth")?.value !== `${params.provider}:${state}`) throw new HttpError(400, "Sign-in could not be verified. Please try again.");
  jar.delete({ name: "umbra_oauth", path: "/api/auth/oauth" });
  const p = PROVIDERS[params.provider];
  const res = await fetch(p.token, {
    method: "POST", headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, code, grant_type: "authorization_code", redirect_uri: `${appUrl()}/api/auth/oauth/${params.provider}/callback` }),
  });
  const { access_token } = await res.json();
  if (!access_token) throw new HttpError(502, "The provider did not complete the sign-in.");
  const profile = await p.profile(access_token);
  const [known] = await sql`select user_id from oauth_accounts where provider = ${params.provider} and provider_id = ${profile.id}`;
  if (known) await signIn(known.user_id);
  else {
    if (!profile.email) throw new HttpError(400, "The provider account has no verified e-mail address.");
    const email = profile.email.toLowerCase();
    // Local addresses are not verified, so an existing account is never linked silently.
    if ((await sql`select 1 from users where email = ${email}`).length) throw new HttpError(409, "An account with this e-mail exists. Sign in with your password.");
    const id = await upgradeGuest({ email, password_hash: null, display_name: profile.name.slice(0, 40) || "Reader" });
    await sql`insert into oauth_accounts values (${params.provider}, ${profile.id}, ${id})`;
  }
  return NextResponse.redirect(`${appUrl()}/`);
});
