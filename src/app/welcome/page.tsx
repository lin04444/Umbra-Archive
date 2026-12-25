import type { Metadata } from "next";
import { Onboarding } from "@/components/Onboarding";
import { getSession } from "@/lib/session";
export const metadata: Metadata = { title: "Set up your archive" };
export default async function Page({ searchParams }: { searchParams: Promise<{ chapter?: string }> }) {
  const { prefs } = await getSession(), n = Number((await searchParams).chapter);
  return <Onboarding prefs={prefs} chapter={Number.isInteger(n) && n > 0 && n <= 10_000 ? n : prefs.current_chapter} />;
}
