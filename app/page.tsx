import type { Metadata, Viewport } from "next";
import BoxStack from "@/components/home/BoxStack";
import { Top } from "@/components/hub/Shell";

const title = "Elliot’s games";
const description =
  "My favorite games to play with friends in person: Manic Minute, Mafia, Night Shift and Paircast. Free to play on your phone.";
const url = "https://games.elliotdrel.com";

export const metadata: Metadata = {
  title: `${title} to play with friends in person`,
  description,
  alternates: { canonical: url },
  icons: { icon: "/home/icon.svg" },
  openGraph: { type: "website", siteName: title, title, description, url },
  twitter: { card: "summary", title, description },
};
export const viewport: Viewport = { themeColor: "#8ecbd0" };

export default function Page() {
  return (
    <div className="hub" style={{ overflowX: "clip", isolation: "isolate" }}>
      <Top />
      <BoxStack />
      <footer style={{ maxWidth: 1080, margin: "12px auto 0" }}>
        <a
          href="/privacy"
          style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 800 }}
        >
          Privacy
        </a>
      </footer>
    </div>
  );
}
