import { localGames } from "@/games/local";
import type { Game } from "@/lib/hub/model";

// Everything the homepage says about a game. Facts match components/game-help/content.ts.
export interface Entry {
  game: Game;
  name: string;
  tagline: string;
  people: string;
  needs: string;
  min: number;
  max: number;
  /** Fewest phones the table needs. */
  phones: number;
  separatePlay?: string;
  /** Extra words people might search for, including similar games they already know. */
  words: string;
}

export const catalog: Entry[] = [
  {
    game: "manic-minute",
    name: "Manic Minute",
    tagline: "Talk about anything for sixty seconds.",
    people: "3 or more people",
    needs: "One phone in the middle of the table.",
    min: 3,
    max: Number.POSITIVE_INFINITY,
    phones: 1,
    words:
      "maniac minute talk talking loud fast quick speak speaking timer bell topic cards party funny silly icebreaker score sixty seconds interrupt offline",
  },
  {
    game: "mafia",
    name: "Mafia",
    tagline: "Someone at this table is lying.",
    people: "5 to 50 people",
    needs: "One phone with the volume up.",
    min: 5,
    max: 50,
    phones: 1,
    words:
      "werewolf lie lying liar bluff bluffing secret roles deduction murder detective doctor night town vote argue narrator dramatic big group offline",
  },
  {
    game: "night-shift",
    name: "Night Shift",
    tagline: "Guard the museum. Some of the guards are thieves.",
    people: "5 to 10 people",
    needs: "One phone and seats in a circle.",
    min: 5,
    max: 10,
    phones: 1,
    words:
      "resistance avalon heist gallery steal lie lying liar bluff bluffing secret roles deduction sabotage crew team trust vote voting strategy offline",
  },
  {
    game: "impostor",
    separatePlay: "/impostor/room",
    name: "Impostor",
    tagline: "Everyone knows the secret except one of you.",
    people: "3 to 12 people",
    needs: "One phone offline or a phone each online.",
    min: 3,
    max: 12,
    phones: 1,
    words:
      "imposter multiplayer online qr undercover spyfall chameleon fake artist odd one out spy secret word question answer clue lie lying liar bluff bluffing vote voting quick easy small group offline",
  },
  {
    game: "paircast",
    name: "Paircast",
    tagline: "Two teams, one clue each, everyone picks at once.",
    people: "4 or more people",
    needs: "At least 3 phones and an internet connection.",
    min: 4,
    max: 32,
    phones: 3,
    words:
      "codenames word words clue clues teams guess guessing spy operator smart quiet brainy multiplayer online tv laptop screen vocabulary",
  },
  ...localGames,
];

const filler = new Set(
  "a an and the of us we with for to in on game games play something someone we're were are is it that i want each other people person player players friend friends have has got only just there my at least or can some more".split(
    " ",
  ),
);
const spelled = "one two three four five six seven eight nine ten eleven twelve".split(" ");

/** Understands “6 people”, “one phone”, “bluffing” and combinations. Best match first. */
export function searchGames(input: string): Entry[] {
  let pool = catalog;
  let query = input
    .toLowerCase()
    .replaceAll("’", "'")
    .replace(/\bsingle\b/g, "one")
    .replace(new RegExp(`\\b(${spelled.join("|")})\\b`, "g"), (word) =>
      String(spelled.indexOf(word) + 1),
    );
  const take = (pattern: RegExp, keep: (entry: Entry, count: number) => boolean) => {
    query = query.replace(pattern, (_, count) => {
      pool = pool.filter((entry) => keep(entry, Number(count)));
      return " ";
    });
  };
  take(/\b(?:\d+ )?(?:phones? each|own phones?)\b/g, (e) => e.phones > 1 || !!e.separatePlay);
  take(/\b(\d+)(?:\+ |[+\s-])?phones?\b/g, (e, count) => count >= e.phones);
  take(/\b(\d+)\b/g, (e, count) => count >= e.min && count <= e.max);

  const terms = query.split(/[^a-z']+/).filter((word) => word && !filler.has(word));
  if (!terms.length) return pool;
  const score = (entry: Entry) => {
    const name = entry.name.toLowerCase();
    const words = `${entry.words} ${entry.tagline.toLowerCase()}`.split(/[^a-z]+/);
    return terms.reduce((sum, term) => {
      if (name.includes(term)) return sum + 5;
      if (words.some((word) => word.startsWith(term))) return sum + 2;
      const stem =
        term.length > 4 && words.some((word) => word.length > 3 && term.startsWith(word));
      return sum + (stem ? 1 : 0);
    }, 0);
  };
  return pool
    .map((entry) => ({ entry, points: score(entry) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points)
    .map(({ entry }) => entry);
}
