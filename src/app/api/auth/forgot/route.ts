import { z } from "zod";
import { HttpError, rateLimit, route } from "@/lib/api";
import { hashToken, newToken } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { mailConfigured, sendMail } from "@/lib/mail";
import { appUrl } from "@/lib/oauth";

export const POST = route(z.object({ email: z.string().max(254).transform((s) => s.toLowerCase().trim()) }), async ({ email }) => {
  if (!mailConfigured()) throw new HttpError(503, "Recovery e-mail is not configured on this server. Ask the administrator to set SMTP_URL.");
  await rateLimit("forgot", 5, 3600);
  await rateLimit("forgot-mail", 3, 3600, email);
  const [u] = await sql`select id from users where email = ${email}`;
  if (u) {
    const token = newToken();
    await sql`delete from password_resets where user_id = ${u.id} or expires_at < now()`;
    await sql`insert into password_resets values (${hashToken(token)}, ${u.id}, now() + interval '1 hour')`;
    // Not awaited: response time must not tell whether the account exists.
    void sendMail(email, "Reset your UMBRA password",
      `Open this link within one hour to choose a new password:\n\n${appUrl()}/reset?token=${token}\n\nIf you did not ask for this, ignore this message.`,
    ).catch((e) => console.error("mail", e));
  }
});
