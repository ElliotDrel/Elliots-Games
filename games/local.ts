import type { Help } from "@/components/game-help/content";
import type { Entry } from "@/components/home/games";
import type { Details } from "@/lib/discovery/games";
import * as registry from "./registry";

/** Only public information belongs here. Loading the directory must never load a game. */
export interface Definition extends Omit<Entry, "game"> {
  game: string;
  help: Help;
  discovery?: Partial<Details>;
}

export type LocalGame = (typeof registry)[keyof typeof registry]["game"];
export const localGames = Object.values<Definition & { game: LocalGame }>(registry);

export function localFields<K extends "name" | "help">(key: K) {
  return Object.fromEntries(localGames.map((entry) => [entry.game, entry[key]])) as Record<
    LocalGame,
    Definition[K]
  >;
}
