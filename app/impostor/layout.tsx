import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { preview } from "@/lib/preview";
import "@/games/impostor/style.css";

export const metadata: Metadata = {
  ...preview(
    "/impostor",
    "Play Impostor | Free bluffing game for 3–12 friends",
    "Pass one phone offline or join by QR code on separate phones. Trade clues, compare answers and vote to find the impostor.",
    "impostor",
  ),
  manifest: "/impostor/manifest.webmanifest",
  icons: { icon: "/impostor/icon.svg", apple: "/impostor/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Impostor", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#17745a",
};

export default function Layout({ children }: { children: ReactNode }) {
  return <div className="impostor">{children}</div>;
}
