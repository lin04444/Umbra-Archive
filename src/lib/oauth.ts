type Profile = { id: string; email: string | null; name: string };
interface Provider {
  label: string; authorize: string; token: string; scope: string;
  profile: (accessToken: string) => Promise<Profile>;
}
const get = async (url: string, token: string) => {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "User-Agent": "umbra" } });
  if (!r.ok) throw new Error(`Profile request failed (${r.status})`);
  return r.json();
};
export const PROVIDERS: Record<string, Provider> = {
  github: {
    label: "GitHub", authorize: "https://github.com/login/oauth/authorize", token: "https://github.com/login/oauth/access_token",
    scope: "read:user user:email",
    async profile(t) {
      const u = await get("https://api.github.com/user", t);
      const mails: { email: string; primary: boolean; verified: boolean }[] = await get("https://api.github.com/user/emails", t);
      return { id: String(u.id), name: u.name ?? u.login, email: mails.find((m) => m.primary && m.verified)?.email ?? null };
    },
  },
  google: {
    label: "Google", authorize: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token",
    scope: "openid email profile",
    async profile(t) {
      const u = await get("https://openidconnect.googleapis.com/v1/userinfo", t);
      return { id: u.sub, name: u.name ?? "Reader", email: u.email_verified ? u.email : null };
    },
  },
  discord: {
    label: "Discord", authorize: "https://discord.com/oauth2/authorize", token: "https://discord.com/api/oauth2/token", scope: "identify email",
    async profile(t) {
      const u = await get("https://discord.com/api/users/@me", t);
      return { id: u.id, name: u.global_name ?? u.username, email: u.verified ? u.email : null };
    },
  },
};
export function credentials(p: string) {
  const id = process.env[`${p.toUpperCase()}_CLIENT_ID`], secret = process.env[`${p.toUpperCase()}_CLIENT_SECRET`];
  return PROVIDERS[p] && id && secret ? { id, secret } : null;
}
export const enabledProviders = () => Object.keys(PROVIDERS).filter(credentials).map((id) => ({ id, label: PROVIDERS[id].label }));
export const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
