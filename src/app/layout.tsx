import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { communityEnabled } from "@/lib/community";
import { getSession, isEditor } from "@/lib/session";

export const metadata: Metadata = {
  title: { default: "UMBRA — The Nightmare Archive", template: "%s · UMBRA" },
  description: "An unofficial, spoiler-safe companion to the web novel Shadow Slave. Every shadow holds a story.",
};
export const viewport: Viewport = { themeColor: "#08090c", colorScheme: "dark" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { user, prefs, preview } = await getSession();
  return (
    <html lang="en" data-theme={prefs.theme} data-density={prefs.density} data-motion={prefs.motion}
      style={{ "--glass": prefs.glass / 100, "--font-scale": prefs.font_scale / 100 } as React.CSSProperties}>
      <body>
        <Shell prefs={prefs} name={user && !user.is_guest ? user.display_name : null} editor={isEditor(user)} preview={preview} community={communityEnabled()}>{children}</Shell>
      </body>
    </html>
  );
}
