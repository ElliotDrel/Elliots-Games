import type { Metadata } from "next";
import Account from "@/components/hub/Account";
import Shell from "@/components/hub/Shell";

export const metadata: Metadata = { title: "Account | Elliot’s games", robots: { index: false } };

export default function Page() {
  return (
    <Shell view="settings">
      <Account />
    </Shell>
  );
}
