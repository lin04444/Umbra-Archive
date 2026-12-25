import { HttpError } from "./api";
import { getSession } from "./session";
export const communityEnabled = () => process.env.COMMUNITY !== "off";
export async function member() {
  if (!communityEnabled()) throw new HttpError(404, "The community module is turned off.");
  const s = await getSession();
  if (!s.user || s.user.is_guest) throw new HttpError(401, "Sign in to take part in discussions.");
  if (s.user.suspended) throw new HttpError(403, "This account is suspended from the community.");
  return { ...s, user: s.user };
}
