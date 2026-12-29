/** The rules behind the samples on the game pages, kept apart from the screens. */

export interface Line {
  text: string;
  /** Why a bell is right. Missing when the speaker did nothing wrong. */
  slip?: string;
}
export const speeches: Record<string, readonly Line[]> = {
  "Hot tubs": [
    { text: "Hot tubs are the only bath you share on purpose." },
    { text: "You get in cold, you get out wrinkly, and everyone agrees it was great." },
    { text: "There’s always one person who won’t stop playing with the jets." },
    { text: "And the jets, um… the, uh… the jets…", slip: "They were stuttering." },
    { text: "Nobody has ever left a hot tub in a hurry." },
    { text: "You get in cold, you get out wrinkly…", slip: "They’d already said that." },
    { text: "A hot tub is soup, and you’re the vegetables." },
    { text: "Anyway, I need a new phone charger.", slip: "That’s not about hot tubs." },
  ],
  "The best U.S. state": [
    { text: "The best U.S. state is Hawaii, and I won’t hear otherwise." },
    { text: "It has volcanoes. Your state has a nice mall." },
    { text: "And the beaches are, um… they’re, uh…", slip: "They were stuttering." },
    { text: "You can surf before breakfast and nap before lunch." },
    { text: "Alaska’s bigger, but try wearing flip-flops there." },
    { text: "It has volcanoes. Your state has a nice mall.", slip: "They’d already said that." },
    { text: "Hawaii even wins at pizza arguments." },
    { text: "My cousin just got a dog named Kevin.", slip: "That’s not about the best state." },
  ],
};
export const sampleSeconds = 24;
/** Each line lasts three seconds, so the sample covers the last 24 of a minute. */
export function lineAt(topic: string, secondsLeft: number): Line {
  const lines = speeches[topic];
  const index = Math.floor((sampleSeconds - secondsLeft) / 3);
  return lines[Math.max(0, Math.min(lines.length - 1, index))];
}

export interface Board {
  clue: string;
  otherClue: string;
  red: readonly string[];
  blue: readonly string[];
  /** What Blue guesses at the same time. All of them are Blue words. */
  bluePicks: readonly string[];
  hazard: string;
  neutral: readonly string[];
}
export const boards: readonly Board[] = [
  {
    clue: "fishing, 3",
    otherClue: "space, 3",
    red: ["Bait", "Hook", "Reel", "Piano", "Crown"],
    blue: ["Rocket", "Star", "Orbit", "Camel", "Glove"],
    bluePicks: ["Rocket", "Star", "Orbit"],
    hazard: "Anchor",
    neutral: ["Boat", "Lemon", "Candle", "Clock", "Bridge"],
  },
  {
    clue: "wedding, 3",
    otherClue: "night, 2",
    red: ["Ring", "Veil", "Cake", "Tiger", "Cactus"],
    blue: ["Owl", "Moon", "Train", "Garden", "Robot"],
    bluePicks: ["Moon", "Owl"],
    hazard: "Bow",
    neutral: ["Bed", "Honey", "Spider", "Ladder", "Window"],
  },
];
export type Tile = "red" | "blue" | "hazard" | "neutral";
export const tile = (board: Board, word: string): Tile =>
  board.red.includes(word)
    ? "red"
    : board.blue.includes(word)
      ? "blue"
      : word === board.hazard
        ? "hazard"
        : "neutral";
export const words = (board: Board) =>
  [...board.red, ...board.blue, board.hazard, ...board.neutral].sort();

/** Same order of play as resolve() in games/paircast/lib/game.ts. */
export function openBoard(board: Board, picks: readonly string[]) {
  const shown = new Set(board.bluePicks);
  if (picks.includes(board.hazard)) {
    shown.add(board.hazard);
    return {
      red: 0,
      blue: board.bluePicks.length,
      shown,
      note: `${board.hazard} was the hazard, so your whole list is cancelled.`,
    };
  }
  let red = 0;
  let note = "Every pick was yours.";
  for (const word of picks) {
    shown.add(word);
    const kind = tile(board, word);
    if (kind === "red") {
      red++;
      continue;
    }
    note = `${word} was ${kind === "blue" ? "a Blue word" : "neutral"}, so your list stopped there.`;
    break;
  }
  // Every Blue word on show scores for Blue, whoever uncovered it.
  const blue = [...shown].filter((word) => tile(board, word) === "blue").length;
  return { red, blue, shown, note };
}

export const table = ["You", "Ava", "Ben", "Cleo", "Dev"] as const;
export const names = (seats: readonly number[]) => seats.map((seat) => table[seat]).join(" and ");
/** The next player copies Crew A and swaps one person. */
export function swapCrew(crew: readonly number[], random = Math.random) {
  const out = crew[Math.floor(random() * crew.length)];
  const free = table.map((_, seat) => seat).filter((seat) => !crew.includes(seat));
  const into = free[Math.floor(random() * free.length)];
  return { out, into, crew: crew.map((seat) => (seat === out ? into : seat)) };
}
/** Your vote plus four others. Crew B needs a majority. */
export function vote(yours: "A" | "B", random = Math.random) {
  const forB = Number(yours === "B") + [1, 2, 3, 4].filter(() => random() < 0.5).length;
  return forB > 2 ? { crew: "B", votes: forB } : { crew: "A", votes: 5 - forB };
}

export interface Mystery {
  mode: "Words" | "Questions";
  secret: string;
  /** What the impostor saw instead. */
  fake: string;
  said: readonly (readonly [name: string, clue: string])[];
  impostor: string;
  why: string;
}
export const mysteries: readonly Mystery[] = [
  {
    mode: "Words",
    secret: "Beach",
    fake: "Places",
    said: [
      ["Ava", "Towel"],
      ["Ben", "Waves"],
      ["Cleo", "Tickets"],
    ],
    impostor: "Cleo",
    why: "Cleo only knew the category was Places, so “Tickets” was a guess.",
  },
  {
    mode: "Questions",
    secret: "What would you bring camping?",
    fake: "What would you bring to the beach?",
    said: [
      ["Ava", "A tent"],
      ["Ben", "Sunglasses and a towel"],
      ["Cleo", "Bug spray"],
    ],
    impostor: "Ben",
    why: "Ben was asked what to bring to the beach.",
  },
  {
    mode: "Words",
    secret: "Pizza",
    fake: "Food",
    said: [
      ["Ava", "Spoon"],
      ["Ben", "Slice"],
      ["Cleo", "Friday night"],
    ],
    impostor: "Ava",
    why: "Ava only knew the category was Food. Nobody eats pizza with a spoon.",
  },
];
