import { preview } from "@/lib/preview";
import type { Metadata, Viewport } from "next";
import BoxStack from "@/components/home/BoxStack";
import { repository } from "@/components/hub/links";
import { Top } from "@/components/hub/Shell";

export const metadata: Metadata = {
  ...preview(
    "/",
    "Elliot’s Games | Free party games to play in person",
    "Find a free game for your group. Share one phone or join from your own devices. Play in person without an account.",
  ),
  icons: { icon: "/home/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#8ecbd0" };

export default function Page() {
  return (
    <div className="hub" style={{ overflowX: "clip", isolation: "isolate" }}>
      <Top />
      <BoxStack />
      <footer
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0 24px",
          maxWidth: 1080,
          margin: "12px auto 0",
        }}
      >
        <a
          href="/privacy"
          style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 800 }}
        >
          Privacy
        </a>
        <a
          href={repository}
          style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 800 }}
        >
          Open source on GitHub
        </a>
      </footer>
    </div>
  );
}
