import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 2 ** 15;
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) =>
    scrypt(password.normalize("NFKC"), salt, 64, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))),
  );

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await derive(password, salt)).toString("base64")}`;
}
export async function verifyPassword(password: string, stored: string | null) {
  // Spend the same time when no account exists, so timing does not reveal it.
  const [, salt, key] = (stored ?? `scrypt$${"A".repeat(22)}==$${"A".repeat(86)}==`).split("$");
  const expected = Buffer.from(key, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"));
  return timingSafeEqual(actual, expected) && stored !== null;
}
export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
