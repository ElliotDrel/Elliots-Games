import { preview } from "@/lib/preview";
import type { Metadata } from "next";
import Groups from "@/components/hub/Groups";
import Shell from "@/components/hub/Shell";

export const metadata: Metadata = {
  ...preview(
    "/groups",
    "Groups | Elliot’s Games",
    "Get your friends together and reuse your group across games.",
  ),
  robots: { index: false },
};

export default function Page() {
  return (
    <Shell view="groups">
      <Groups />
    </Shell>
  );
}
