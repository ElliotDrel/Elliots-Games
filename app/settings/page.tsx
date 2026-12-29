import { preview } from "@/lib/preview";
import type { Metadata } from "next";
import Account from "@/components/hub/Account";
import Shell from "@/components/hub/Shell";

export const metadata: Metadata = {
  ...preview(
    "/settings",
    "Account | Elliot’s Games",
    "Sign in to choose what to sync across devices.",
  ),
  robots: { index: false },
};

export default function Page() {
  return (
    <Shell view="settings">
      <Account />
    </Shell>
  );
}
