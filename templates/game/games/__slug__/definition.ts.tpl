import type { Definition } from "@/games/local";

const name = "__title__";
const tagline = "Take one or two tokens. Whoever takes the last one wins.";
const needs = "One phone between you.";

export default {
  game: "__slug__",
  name,
  tagline,
  people: "2 people",
  needs,
  min: 2,
  max: 2,
  phones: 1,
  words: "strategy quick duel tokens offline",
  discovery: { minutes: 2, time: "About two minutes" },
  help: {
    title: `How to play ${name}`,
    players: "2",
    equipment: needs,
    lead: tagline,
    steps: [
      ["Start with nine", "Put the phone where you can both reach it."],
      ["Take turns", "Tap Take 1 or Take 2, then let the other player choose."],
      ["Take the last token", "You win the round. Swap who goes first for the rematch."],
    ],
    faqs: [
      ["Can I skip my turn?", "No. You always have to take at least one token."],
      ["Can we play offline?", "Yes. Open the game online first and wait for the offline message."],
    ],
  },
} as const satisfies Definition;
