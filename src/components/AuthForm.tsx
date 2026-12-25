"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
type Mode = "login" | "register" | "forgot" | "reset";
const TEXT: Record<Mode, [string, string, string]> = { login: ["Welcome back", "Your archive opens where you left it.", "Sign in"], register: ["Create an account", "Everything you saved as a guest comes with you.", "Create account"], forgot: ["Reset your password", "We send a link that works for one hour.", "Send link"], reset: ["Choose a new password", "This signs you out on every other device.", "Save password"] };
export function AuthForm({ mode, providers = [], token, unavailable }: { mode: Mode; providers?: { id: string; label: string }[]; token?: string; unavailable?: boolean }) {
  const [f, setF] = useState({ email: "", password: "", display_name: "" }), [error, setError] = useState(""), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  const router = useRouter(), [title, hint, action] = TEXT[mode];
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await api(`auth/${mode}`, "POST", mode === "reset" ? { token, password: f.password } : mode === "forgot" ? { email: f.email } : mode === "login" ? { email: f.email, password: f.password } : f);
      if (mode === "forgot") setSent(true); else { router.push("/"); router.refresh(); return; }
    } catch (x) { setError((x as Error).message); }
    setBusy(false);
  };
  return (
    <div className="mx-auto max-w-md py-14"><h1 className="display text-5xl">{title}</h1><p className="mt-2 text-mute">{hint}</p>
      {unavailable ? <p className="panel mt-8 p-5 text-sm">This server has no outgoing e-mail, so it cannot send recovery links. Ask its administrator to set SMTP_URL.</p> : sent ? <p className="panel mt-8 p-5 text-sm">If an account uses that address, a link is on its way.</p> :
        <form onSubmit={submit} className="mt-8 space-y-4">
          {mode === "register" && <label className="block text-sm text-mute">Display name<input className="field mt-1" autoComplete="nickname" required maxLength={40} value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} /></label>}
          {mode !== "reset" && <label className="block text-sm text-mute">E-mail<input className="field mt-1" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>}
          {mode !== "forgot" && <label className="block text-sm text-mute">Password{mode !== "login" && " (at least 10 characters)"}<input className="field mt-1" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "login" ? 1 : 10} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>}
          {error && <p role="alert" className="text-sm text-[#d6a59b]">{error}</p>}<button className="btn btn-main w-full !min-h-12" disabled={busy}>{action}</button>
          {providers.map((p) => <a key={p.id} className="btn w-full !min-h-12" href={`/api/auth/oauth/${p.id}`}>Continue with {p.label}</a>)}
        </form>}
      <p className="mt-6 flex justify-between text-sm text-mute">{mode === "login" ? <><Link className="link" href="/register">Create an account</Link><Link className="link" href="/forgot">Forgot password</Link></> : <Link className="link" href="/login">Back to sign in</Link>}</p></div>
  );
}
