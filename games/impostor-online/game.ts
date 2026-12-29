import { randomInt, randomUUID } from "node:crypto";
import {
  ANSWER_MAX,
  drawPrompt,
  impostorCount,
  MAX,
  MIN,
  type Mode,
  maxImpostors,
  type Prompt,
  type Settings as Rules,
  tally,
} from "@/games/impostor/engine";
import type { Action, Named, Phase, Replay, Seat, Settings, View, Winner } from "./types";

type Deal = {
  matchId: string;
  startedAt: number;
  endedAt: number | null;
  mode: Mode;
  blind: Rules["blind"];
  prompt: Prompt;
  players: Named[];
  impostors: string[];
  first: string;
  answers: Record<string, string>;
  votes: Record<string, string[]>;
  guessed: boolean | null;
};
/** The complete room, secrets included. Only `view` may produce data for a phone. */
export type Game = {
  host: string;
  seats: Seat[];
  settings: Settings;
  phase: Phase;
  round: number;
  /** Prompts this room has seen, so another round stays fresh. */
  used: string[];
  deal: Deal | null;
  /** Recent rounds, kept for phones that were away when one ended. */
  finished: { ids: string[]; replay: Replay }[];
  /** Each seat's newest request, so one that arrives late can't undo it. */
  order: Record<string, number>;
};
/** An evening's break for a phone that dropped out, without growing the room forever. */
const keptRounds = 10;

export class Rejected extends Error {}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Rejected(message);
}

const tidy = (value: string) => value.trim().replace(/\s+/g, " ");
function clean(value: unknown, limit: number, empty: string) {
  check(typeof value === "string", empty);
  const text = tidy(value);
  check(text, empty);
  check(
    text.length <= limit && !/[\p{Cc}\p{Bidi_Control}]/u.test(text),
    `Use up to ${limit} ordinary characters.`,
  );
  return text;
}

export function create(id: string, name: string): Game {
  const game: Game = {
    host: id,
    seats: [],
    settings: { mode: "word", impostors: null, blind: "different" },
    phase: "lobby",
    round: 0,
    used: [],
    deal: null,
    finished: [],
    order: {},
  };
  join(game, id, name);
  return game;
}

export function join(g: Game, id: string, input: string) {
  const name = clean(input, 16, "Enter your name.");
  check(g.seats.length < MAX, `This room is full. It holds ${MAX} players.`);
  check(
    !g.seats.some((s) => s.name.toLowerCase() === name.toLowerCase()),
    "That name is taken. Try another.",
  );
  g.seats.push({ id, name, score: 0 });
  if (!g.host) g.host = id;
}

function start(g: Game, now: number) {
  const { mode, blind, impostors } = g.settings;
  const { prompt: drawn, used } = drawPrompt(
    {
      used: g.used,
      custom: { word: [], question: [] },
      settings: { mode, blind, impostors, vote: "ballot", seconds: 0, onlyCustom: false },
    },
    randomInt,
  );
  // The deck is public and always lists a pair in the same order. Flip some, so
  // knowing the deck doesn't tell anyone which question is the impostor's.
  const prompt = drawn.alt && randomInt(2) ? { ...drawn, text: drawn.alt, alt: drawn.text } : drawn;
  const pool = g.seats.map((s) => s.id);
  const count = impostorCount(pool.length, impostors);
  g.used = used;
  g.round++;
  // Clues are spoken around the table. Only answers go through the phone.
  g.phase = mode === "word" ? "talk" : "answer";
  g.deal = {
    matchId: randomUUID(),
    startedAt: now,
    endedAt: null,
    mode,
    blind,
    prompt,
    players: g.seats.map(({ id, name }) => ({ id, name })),
    first: pool[randomInt(pool.length)],
    impostors: Array.from({ length: count }, () => pool.splice(randomInt(pool.length), 1)[0]),
    answers: {},
    votes: {},
    guessed: null,
  };
}

/** Uses the one-phone game's count, where a tie for the last place spares everyone in it. */
function accusedIn({ players, votes, impostors }: Deal) {
  const seat = (id: string) => players.findIndex((p) => p.id === id);
  const ballots = Object.values(votes).map((ids) => ids.map(seat));
  return tally(ballots, players.length, impostors.length).map((at) => players[at].id);
}
function allCaught(deal: Deal) {
  const accused = accusedIn(deal);
  return deal.impostors.every((id) => accused.includes(id));
}
const winnerOf = (deal: Deal): Winner => (allCaught(deal) && !deal.guessed ? "Crew" : "Impostors");
function points(deal: Deal, id: string) {
  const impostor = deal.impostors.includes(id);
  if (impostor !== (winnerOf(deal) === "Impostors")) return 0;
  return impostor ? 2 : 1;
}

function finish(g: Game, deal: Deal, now: number) {
  g.phase = "results";
  deal.endedAt = Math.max(now, deal.startedAt);
  for (const seat of g.seats)
    if (deal.players.some((p) => p.id === seat.id)) seat.score += points(deal, seat.id);
  // Settle the replay now. A rematch replaces the deal before every phone has seen it.
  g.finished.push({ ids: deal.players.map((p) => p.id), replay: replayOf(deal, g.round) });
  g.finished = g.finished.slice(-keptRounds);
}
/**
 * With fewer votes the outcome says exactly who was picked by whom. Three is also
 * the whole of the smallest table, which therefore always waits for everyone.
 */
function canCount({ players, votes }: Deal) {
  const cast = Object.keys(votes).length;
  return cast >= 3 && cast * 2 > players.length;
}
function closeVote(g: Game, deal: Deal, now: number) {
  // A caught impostor can still win by naming the word.
  if (deal.mode === "word" && allCaught(deal)) g.phase = "guess";
  else finish(g, deal, now);
}

export function act(g: Game, id: string, action: Action, now: number) {
  check(
    g.seats.some((s) => s.id === id),
    "Seat not found.",
  );
  const host = id === g.host;
  const idle = g.phase === "lobby" || g.phase === "results";
  const { deal } = g;
  const playing = deal?.players.some((p) => p.id === id);
  switch (action.type) {
    case "settings": {
      check(host && g.phase === "lobby", "Only the host can change the rules, before a round.");
      const s = action.settings;
      check(
        s &&
          (s.mode === "word" || s.mode === "question") &&
          (s.blind === "different" || s.blind === "none") &&
          (s.impostors === null ||
            (Number.isInteger(s.impostors) &&
              s.impostors >= 1 &&
              s.impostors <= maxImpostors(MAX))),
        "Check the rules.",
      );
      g.settings = { mode: s.mode, blind: s.blind, impostors: s.impostors };
      return;
    }
    case "start":
      check(host && idle, "Only the host can start a round.");
      check(g.seats.length >= MIN, `You need at least ${MIN} players.`);
      start(g, now);
      return;
    case "answer":
      check(g.phase === "answer" && deal && playing, "Answers are closed.");
      deal.answers[id] = clean(action.text, ANSWER_MAX, "Write an answer first.");
      if (deal.players.every((p) => p.id in deal.answers)) g.phase = "talk";
      return;
    case "vote": {
      check(g.phase === "vote" && deal && playing, "Voting is closed.");
      const { ids } = action;
      const count = deal.impostors.length;
      check(
        Array.isArray(ids) &&
          ids.length === count &&
          new Set(ids).size === count &&
          ids.every((v) => v !== id && deal.players.some((p) => p.id === v)),
        count === 1 ? "Choose one other player." : `Choose ${count} other players.`,
      );
      deal.votes[id] = [...ids];
      if (deal.players.every((p) => p.id in deal.votes)) closeVote(g, deal, now);
      return;
    }
    case "advance":
      check(host && deal, "Only the host can move the round on.");
      if (g.phase === "answer") {
        check(Object.keys(deal.answers).length, "Wait for at least one answer.");
        g.phase = "talk";
      } else if (g.phase === "talk") g.phase = "vote";
      else if (g.phase === "vote") {
        check(canCount(deal), "Wait for more votes, so nobody’s can be worked out.");
        closeVote(g, deal, now);
      } else if (g.phase === "guess") g.phase = "judge";
      else throw new Rejected("The round is already over.");
      return;
    case "judge":
      check(host && deal && g.phase === "judge", "Only the host can settle the guess.");
      check(typeof action.guessed === "boolean", "Choose whether they got it.");
      deal.guessed = action.guessed;
      finish(g, deal, now);
      return;
    case "lobby":
      check(host, "Only the host can end the round.");
      g.phase = "lobby";
      g.deal = null;
      return;
    case "takeHost": // The API checks that the host has gone quiet.
      g.host = id;
      return;
    case "leave":
    case "remove": {
      const target = action.type === "remove" ? action.id : id;
      check(idle, "Finish or end the round first.");
      check(target === id || host, "Only the host can remove someone.");
      check(
        g.seats.some((s) => s.id === target),
        "That player already left.",
      );
      g.seats = g.seats.filter((s) => s.id !== target);
      delete g.order[target];
      if (target === g.host) g.host = g.seats[0]?.id ?? "";
      return;
    }
    default:
      throw new Rejected("Invalid action.");
  }
}

function replayOf(deal: Deal, round: number): Replay {
  const { startedAt, players, impostors, answers, matchId, prompt, mode, blind, guessed } = deal;
  const endedAt = deal.endedAt ?? startedAt;
  const winner = winnerOf(deal);
  const names = (ids: string[]) =>
    players
      .filter((p) => ids.includes(p.id))
      .map((p) => p.name)
      .join(", ");
  const event = (label: string, detail: string, at = endedAt) => ({ at, label, detail });
  const asked = mode === "question" && blind === "different" ? ` Impostors got: ${prompt.alt}` : "";
  return {
    round,
    matchId,
    startedAt,
    endedAt,
    players: players.map(({ id, name }) => {
      const impostor = impostors.includes(id);
      return {
        name,
        role: impostor ? "Impostor" : "Crew",
        team: impostor ? "Impostors" : "Crew",
        won: impostor === (winner === "Impostors"),
        score: points(deal, id),
      };
    }),
    events: [
      event(mode === "word" ? "Secret word" : "Question", prompt.text + asked, startedAt),
      event(impostors.length > 1 ? "Impostors" : "Impostor", names(impostors), startedAt),
      ...(mode === "question"
        ? players.map((p) => event(`${p.name} answered`, answers[p.id] ?? "Nothing"))
        : []),
      event("Accused", names(accusedIn(deal)) || "Nobody"),
      ...(guessed === null ? [] : [event("Last guess", guessed ? "Right" : "Wrong")]),
      event("Result", `${winner} won`),
    ],
  };
}

/**
 * Everything one player may know. `since` is the last round their phone has saved. Build it field by field from an empty view:
 * a new secret on `Game` stays private until someone adds it here on purpose.
 */
export function view(
  g: Game,
  id: string,
  since = 0,
): Omit<View, "id" | "code" | "version" | "canTakeHost"> {
  const { phase, deal } = g;
  const result: ReturnType<typeof view> = {
    me: id,
    host: g.host,
    seats: g.seats.map(({ id, name, score }) => ({ id, name, score })),
    settings: { ...g.settings },
    phase,
    round: g.round,
    players: [],
    impostors: deal?.impostors.length ?? impostorCount(g.seats.length, g.settings.impostors),
    first: null,
    card: null,
    answer: null,
    votes: [],
    sent: [],
    voted: 0,
    canCount: false,
    secret: null,
    answers: [],
    caught: null,
    result: null,
    replays: g.finished
      .filter(({ ids, replay }) => ids.includes(id) && replay.round > since)
      .map(({ replay }) => structuredClone(replay)),
    order: g.order[id] ?? 0,
  };
  if (!deal || phase === "lobby") return result;
  const question = deal.mode === "question";
  const over = phase === "results";
  const playing = deal.players.some((p) => p.id === id);
  result.players = deal.players.map(({ id, name }) => ({ id, name }));
  if (!question) result.first = deal.first;

  if (playing) {
    const impostor = deal.impostors.includes(id);
    const decoy = question && deal.blind === "different";
    result.card = {
      // This player isn't told, so their card has to look like everyone else's.
      impostor: impostor && !decoy,
      text: impostor ? (decoy ? (deal.prompt.alt ?? null) : null) : deal.prompt.text,
      hint: deal.prompt.hint ?? null,
    };
    result.answer = deal.answers[id] ?? null;
    result.votes = [...(deal.votes[id] ?? [])];
  }
  if (phase === "answer")
    result.sent = deal.players.filter((p) => p.id in deal.answers).map((p) => p.id);
  if (phase === "vote") {
    result.voted = Object.keys(deal.votes).length;
    result.canCount = canCount(deal);
  }

  if (question && phase !== "answer") {
    result.secret = deal.prompt.text;
    result.answers = deal.players.map((p) => ({ id: p.id, text: deal.answers[p.id] ?? null }));
  }
  if (phase === "judge" || over) result.secret = deal.prompt.text;
  if (phase === "guess" || phase === "judge" || over) result.caught = [...deal.impostors];
  if (over) {
    result.result = {
      winner: winnerOf(deal),
      accused: accusedIn(deal),
      guessed: deal.guessed,
      decoy: question && deal.blind === "different" ? (deal.prompt.alt ?? null) : null,
    };
  }
  return result;
}
