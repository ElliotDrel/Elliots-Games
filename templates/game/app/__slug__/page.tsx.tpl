import type { Metadata } from "next";
import { GameHelp } from "@/components/game-help/GameHelp";
import Game from "@/games/__slug__/Game";
import definition from "@/games/__slug__/definition";
import { preview } from "@/lib/preview";

const { name: title, tagline: description } = definition;
export const metadata: Metadata = preview("/__slug__", title, description, "__slug__");

export default function Page() {
  return <Game help={<GameHelp game="__slug__" />} />;
}
