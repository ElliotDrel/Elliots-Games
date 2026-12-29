import { preview } from "@/lib/preview";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  ...preview(
    "/night-shift",
    "Play Night Shift | A museum heist game for 5–10 players",
    "Pass one phone around the table. Protect three galleries or bluff your way through a museum heist.",
  ),
  manifest: "/night-shift/manifest.webmanifest",
  icons: { icon: "/night-shift/icon.svg", apple: "/night-shift/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Night Shift", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f1a38",
};

export default function NightShiftLayout({ children }: { children: ReactNode }) {
  return <div className="night-shift">{children}</div>;
}
