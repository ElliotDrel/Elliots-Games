import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { designScript } from "@/components/hub/design";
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
    <html lang="en" data-design="1" suppressHydrationWarning>
      <body style={{ margin: 0 }}>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a constant script with no user input */}
        <script dangerouslySetInnerHTML={{ __html: designScript }} />
        <GameBar>{children}</GameBar>
      </body>
    </html>
  );
}
