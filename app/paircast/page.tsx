import type { Metadata } from "next";
import { GameHelp } from "@/components/game-help/GameHelp";
import Paircast from "./Paircast";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const index = Object.keys(await searchParams).length === 0;
  return {
    robots: { index, follow: index },
    alternates: { canonical: "https://games.elliotdrel.com/paircast" },
  };
}

export default async function Page({ searchParams }: Props) {
  const { room } = await searchParams;
  return <Paircast help={<GameHelp game="paircast" />} invited={!!room} />;
}
