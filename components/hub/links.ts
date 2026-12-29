import type { Game } from "@/lib/hub/model";

export const groupLink = (id: string) => `/groups?group=${encodeURIComponent(id)}`;
export const matchLink = (id: string) => `/history?match=${encodeURIComponent(id)}`;
// /mafia redirects on the server and would drop the group, so go straight to its first screen.
export const playLink = (game: Game, group?: string | null) =>
  `/${game}${game === "mafia" ? "/home" : ""}${group ? `?group=${encodeURIComponent(group)}` : ""}`;
export const learnLink = (game: Game) => `/games/${game}`;

export const repository = "https://github.com/ElliotDrel/Elliots-Games";
export const ideaLink = `${repository}/issues/new?title=${encodeURIComponent("Game idea: ")}`;
