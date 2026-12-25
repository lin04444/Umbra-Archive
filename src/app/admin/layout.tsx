import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession, isEditor, isModerator } from "@/lib/session";
export const metadata = { title: "Archive desk", robots: { index: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { user } = await getSession();
  if (!isEditor(user) && !isModerator(user)) notFound();
  const tabs = isEditor(user) ? [["/admin", "Coverage"], ["/admin/review", "Review queue"], ["/admin/records", "Records"], ["/admin/map", "Map markers"], ["/admin/data", "Import and export"], ["/admin/moderation", "Moderation"]] : [["/admin/moderation", "Moderation"]];
  return <><h1 className="display pt-4 text-5xl">Archive desk</h1><nav aria-label="Archive desk" className="mb-8 mt-4 flex gap-1 overflow-x-auto border-b border-line pb-2">{tabs.map(([h, l]) => <Link key={h} href={h} className="tab whitespace-nowrap">{l}</Link>)}</nav>{children}</>;
}
