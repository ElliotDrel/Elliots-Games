import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import GameBar from "@/components/hub/GameBar";

export const metadata: Metadata = {
  title: "Elliot’s games",
  description: "My favorite games to play with friends in person.",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>
        <GameBar>{children}</GameBar>
      </body>
    </html>
  );
}
