import type { Metadata } from "next";
import Groups from "@/components/hub/Groups";
import Shell from "@/components/hub/Shell";

export const metadata: Metadata = { title: "Groups | Elliot’s games", robots: { index: false } };

export default function Page() {
  return (
    <Shell view="groups">
      <Groups />
    </Shell>
  );
}
