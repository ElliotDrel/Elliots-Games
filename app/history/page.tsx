import type { Metadata } from "next";
import History from "@/components/hub/History";
import Shell from "@/components/hub/Shell";

export const metadata: Metadata = { title: "History | Elliot’s games", robots: { index: false } };

export default function Page() {
  return (
    <Shell view="history">
      <History />
    </Shell>
  );
}
