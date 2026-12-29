import { help } from "@/components/game-help/content";
import { catalog, type Entry } from "@/components/home/games";
import { playLink } from "@/components/hub/links";

export type Kind = "secret-roles" | "talking" | "words";
export type Pair = readonly [title: string, text: string];

export const kinds: Record<Kind, string> = {
  "secret-roles": "Secret roles",
  talking: "Talking",
  words: "Words",
};

/** One complete way to set a game up. Some games have more than one. */
export interface Setup {
  phones: "one" | "several";
  net: "offline" | "online";
}

/** What a game page adds to the homepage catalog. Every field has a fallback, so all are optional. */
export interface Details {
  /** Shortest session worth sitting down for, in minutes. Our estimate. Null when nobody has timed it. */
  minutes: number | null;
  time: string | null;
  needs: string;
  connection: string;
  setups: readonly Setup[];
  /** Works with a TV or laptop as a shared screen. */
  tv: boolean;
  kinds: readonly Kind[];
  lead: string;
  steps: readonly Pair[];
  faqs: readonly Pair[];
  /** Heading and introduction for the sample in components/discovery/demos. */
  demo: Pair | null;
  related: readonly (readonly [slug: string, why: string])[];
}

export interface Listing extends Details {
  slug: string;
  /** Where Play goes. */
  play: string;
  separatePlay?: string;
  name: string;
  tagline: string;
  people: string;
  min: number;
  max: number;
}

const onePhone: Setup = { phones: "one", net: "offline" };
const ownPhones: Setup = { phones: "several", net: "online" };

const details: Partial<Record<string, Partial<Details>>> = {
  "manic-minute": {
    minutes: 5,
    time: "One minute a round. Stop whenever you like.",
    needs: "One phone in the middle of the table",
    connection: "Works offline once you’ve opened it online",
    setups: [onePhone],
    tv: false,
    kinds: ["talking"],
    lead: "You pick a topic and try to keep talking for a minute while everyone else listens for a chance to take over.",
    steps: [
      ["Pick a topic", "Someone goes first and chooses one of the two topics on the card."],
      [
        "Start talking",
        "Put the phone where everyone can reach it, tap Start and talk about your topic for a minute.",
      ],
      [
        "Ring the bell",
        "Catch the speaker stuttering, repeating themselves or going off topic? Tap the timer and vote on it. A tie goes to the speaker.",
      ],
      [
        "Win the card",
        "If the call was right, whoever rang takes over for the time that’s left. Whoever’s talking when time runs out wins the card.",
      ],
    ],
    demo: [
      "Catch them slipping",
      "Someone’s mid-minute. Tap the clock when they stutter, repeat themselves or wander off topic.",
    ],
    related: [
      ["paircast", "Also about words, but you play in two teams."],
      ["mafia", "Also needs just one phone, with secret roles on top."],
    ],
  },
  mafia: {
    minutes: 20,
    time: "About 20 minutes with a small group. Big groups take longer.",
    needs: "One phone with the volume up",
    connection: "Works offline once the game is saved on the phone",
    setups: [onePhone],
    tv: false,
    kinds: ["secret-roles"],
    lead: "A few of you are secretly Mafia. Everyone else has to work out who before it’s too late.",
    demo: [
      "Take a secret role",
      "Three cards from a seven-player game. Hold to look, let go to hide, then pass the phone.",
    ],
    related: [
      ["night-shift", "Also hides traitors at the table, but nobody gets knocked out."],
      ["impostor", "Also has a liar to find, but one round is over in minutes."],
    ],
  },
  "night-shift": {
    minutes: 20,
    time: "3 to 5 rounds, about 20 to 40 minutes",
    needs: "One phone and seats in a circle",
    connection: "Works offline once you’ve opened it online",
    setups: [onePhone],
    tv: false,
    kinds: ["secret-roles"],
    lead: "Guards are protecting a museum. Some of them are thieves. The first side to take three galleries wins.",
    demo: [
      "Run one job",
      "You’re a thief. Pick a crew, win the vote and decide what happens to the gallery.",
    ],
    related: [
      ["mafia", "Also full of liars, and it seats up to 50."],
      ["paircast", "Also one side against another, but the teams are out in the open."],
    ],
  },
  paircast: {
    minutes: 10,
    time: "Up to two minutes a round, first to five points",
    needs: "At least 3 phones",
    connection: "Needs an internet connection",
    setups: [ownPhones],
    tv: true,
    kinds: ["words"],
    lead: "Two teams share one board of words. Each team’s operator knows which words belong to whom and has one clue to point the way.",
    demo: [
      "Guess from one clue",
      "You’re on Red. Tap the words you think your operator means, surest first.",
    ],
    related: [
      ["manic-minute", "Also about words, and it only needs one phone."],
      ["night-shift", "Also one side against another, but you don’t know who’s on yours."],
    ],
  },
  impostor: {
    minutes: 5,
    time: "A few minutes a round. Play as many as you like.",
    needs: "One phone to pass around, or a phone each",
    connection: "One phone works offline. Separate phones need internet",
    setups: [onePhone, ownPhones],
    kinds: ["secret-roles", "words"],
    demo: [
      "Spot the fake",
      "You’re not the impostor. Hold to see your secret, read what the others said, then vote.",
    ],
    related: [
      ["mafia", "Also about finding the liar, with a story and up to 50 people."],
      ["paircast", "Also about one-word clues, but your team is on your side."],
    ],
  },
};

type Listed = Pick<
  Entry,
  "name" | "tagline" | "people" | "needs" | "min" | "max" | "phones" | "separatePlay"
> & {
  game: string;
  /** A new game can bring its own details instead of adding them here. */
  discovery?: Partial<Details>;
};
const answers: Partial<
  Record<string, { lead?: string; steps?: readonly Pair[]; faqs: readonly Pair[] }>
> = help;

/** Builds a complete listing, so a game nobody has written about still gets a working page. */
export function listingFrom(entry: Listed, play: string): Listing {
  const { game: slug, name, tagline, people, min, max } = entry;
  const guide = answers[slug];
  const setup = entry.phones > 1 ? ownPhones : onePhone;
  const written = { ...details[slug], ...entry.discovery };
  return {
    slug,
    play,
    separatePlay: entry.separatePlay,
    name,
    tagline,
    people,
    min,
    max,
    minutes: null,
    time: null,
    needs: entry.needs.replace(/\.$/, ""),
    connection:
      setup.net === "online"
        ? "Needs an internet connection"
        : "Works offline once you’ve opened it online",
    setups: [setup],
    tv: false,
    kinds: [],
    lead: guide?.lead ?? tagline,
    steps: guide?.steps ?? [],
    faqs: guide?.faqs ?? [],
    demo: null,
    related: [],
    ...written,
  };
}

export const listings: readonly Listing[] = catalog.map((entry) =>
  listingFrom(entry, playLink(entry.game)),
);

export const bySlug = (slug: string) => listings.find((game) => game.slug === slug);

export function listing(slug: string): Listing {
  const game = bySlug(slug);
  if (!game) throw new Error(`Unknown game: ${slug}`);
  return game;
}

/** Games to suggest next. Falls back to others that suit the smallest group this one takes. */
export function relatedTo(game: Listing): readonly (readonly [Listing, string])[] {
  const chosen = game.related.flatMap(([slug, why]) => {
    const other = bySlug(slug);
    return other ? [[other, why] as const] : [];
  });
  if (chosen.length) return chosen;
  return listings
    .filter((other) => other.slug !== game.slug)
    .sort((a, b) => Math.abs(a.min - game.min) - Math.abs(b.min - game.min))
    .slice(0, 2)
    .map((other) => [other, `${other.tagline} ${other.people}.`] as const);
}
