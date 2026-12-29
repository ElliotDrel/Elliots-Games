import { preview } from "@/lib/preview";
import type { Metadata } from "next";
import History from "@/components/hub/History";
import Shell from "@/components/hub/Shell";

export const metadata: Metadata = {
  ...preview(
    "/history",
    "History | Elliot’s Games",
    "See the games you played together and revisit your results.",
  ),
  robots: { index: false },
};

export default function Page() {
  return (
    <Shell view="history">
      <History />
    </Shell>
  );
}
