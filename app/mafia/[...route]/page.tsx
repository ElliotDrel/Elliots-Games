import { preview } from "@/lib/preview";
import type { Metadata } from "next";
import Page from "@/games/mafia/Page";
import { paths } from "@/games/mafia/paths";

export const dynamicParams = false;
export function generateStaticParams() {
  return paths.map((path) => ({ route: path.slice(1).split("/") }));
}
// /mafia redirects, so the home screen is the canonical page. Only the two guides stand on their own.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ route: string[] }>;
}): Promise<Metadata> {
  const path = (await params).route.join("/");
  const page = path === "how-to-play" || path === "learn" ? path : "home";
  const title =
    page === "home"
      ? "Play Mafia | Free narrated party game on one phone"
      : page === "learn"
        ? "Mafia roles and strategies | Elliot’s Games"
        : "How to play Mafia | Elliot’s Games";
  return {
    ...preview(
      "/mafia/" + page,
      title,
      "Pass one phone to deal secret roles. Follow the narrator, debate with friends and vote to uncover the Mafia.",
      "mafia",
    ),
    robots: { index: path === page },
  };
}
export default function Route() {
  return <Page />;
}
