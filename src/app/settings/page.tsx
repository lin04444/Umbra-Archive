import type { Metadata } from "next";
import { SettingsForm } from "@/components/SettingsForm";
import { PageHead } from "@/components/bits";
import { getSession } from "@/lib/session";
export const metadata: Metadata = { title: "Settings" };
export default async function Page() {
  const { user, prefs } = await getSession();
  return <div className="mx-auto max-w-4xl"><PageHead title="Settings">Changes apply at once.</PageHead><SettingsForm prefs={prefs} user={user && { name: user.display_name, email: user.email, bio: user.bio, guest: user.is_guest, password: user.has_password }} /></div>;
}
