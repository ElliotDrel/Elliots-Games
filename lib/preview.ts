import { localGames } from "../games/local";
import { guides } from "./discovery/guides";
import type { Metadata } from "next";

export const origin = "https://games.elliotdrel.com";

// Only public, editorial copy belongs on a card. A room URL must never become image input.
type Card = readonly [title: string, subtitle: string, bg: string, ink: string, accent: string];
const guideKey = (path: string) => path.split("/").slice(2).join("-");
export const cards: Record<string, Card> = {
  ...Object.fromEntries(
    localGames.map(({ game, name, tagline }) => [
      game,
      [name, tagline, "#c9eee2", "#1b2350", "#ffc22e"] as const,
    ]),
  ),
  ...Object.fromEntries(
    guides.map(({ path, label, group }) => [
      guideKey(path),
      [
        group === "Games you know" ? "Like " + label + "?" : label,
        group === "Games you know"
          ? "Try something new at your next party."
          : "Find a game for your group.",
        "#ffe6ab",
        "#182841",
        "#f65b40",
      ] as const,
    ]),
  ),
  home: ["Elliot’s Games", "Bring friends. One phone is enough.", "#98d9d5", "#142532", "#ff6738"],
  games: ["Pick a game", "Find one that fits your table.", "#ffe6ab", "#182841", "#f65b40"],
  create: [
    "Make a game",
    "Start with an idea. Bring it to the table.",
    "#c8b4ff",
    "#24173c",
    "#fd7642",
  ],
  groups: ["Game night", "Get your group together.", "#98d9d5", "#142532", "#ff6738"],
  history: ["Game history", "Revisit a night at the table.", "#98d9d5", "#142532", "#ff6738"],
  settings: ["Your account", "Take your games to another device.", "#98d9d5", "#142532", "#ff6738"],
  privacy: ["Privacy", "What stays on your phone and what syncs.", "#98d9d5", "#142532", "#ff6738"],
  "manic-minute": [
    "Manic Minute",
    "One topic. Sixty seconds. Don’t slip up.",
    "#ffe600",
    "#141414",
    "#ff5440",
  ],
  mafia: ["Mafia", "The town sleeps. Who’s still awake?", "#111629", "#fff1d8", "#e55555"],
  "night-shift": [
    "Night Shift",
    "A museum heist with a traitor inside.",
    "#10254a",
    "#f6e9c9",
    "#5ae2ce",
  ],
  paircast: ["Paircast", "Give a clue. Find your team’s words.", "#e5edfc", "#15233f", "#ff745f"],
  impostor: ["Impostor", "Everyone knows the secret. Almost.", "#17745a", "#fff1da", "#ff834d"],
} as const;

export function preview(path: string, title: string, description: string, game?: string): Metadata {
  const key = game || (path.startsWith("/games/") ? guideKey(path) : path.split("/")[1]) || "home";
  const card = Object.hasOwn(cards, key) ? key : "games";
  const url = new URL(path, origin).href;
  const image = {
    url: origin + "/share/" + card,
    width: 1200,
    height: 630,
    alt: cards[card].slice(0, 2).join(" — "),
  };
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "Elliot’s Games",
      url,
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
