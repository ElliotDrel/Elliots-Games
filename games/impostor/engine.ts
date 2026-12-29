import type { Match } from "@/lib/hub/model";
import { questions, words } from "./deck";

// Rules only, with no browser APIs, so a server can deal and score with the same code.
export const MIN = 3;
export const MAX = 12;
export const NAME_MAX = 100;
export const ANSWER_MAX = 80;
export const PROMPT_MAX = 160;
export const TIMERS = [0, 60, 120, 180, 300];

export type Mode = "word" | "question";
export interface Prompt {
  text: string;
  /** What impostors are asked instead. Only questions have one. */
  alt?: string;
  /** A word's category, or the kind of answer a question wants. Everyone sees it. */
  hint?: string;
}
export interface Player {
  id: string;
  name: string;
  playing: boolean;
  score: number;
  /** The id belongs to the selected hub group. */
  linked: boolean;
}
export interface Settings {
  mode: Mode;
  /** null follows the size of the table. */
  impostors: number | null;
  /** What impostors get in question mode. */
  blind: "different" | "none";
  vote: "point" | "ballot";
  seconds: number;
  onlyCustom: boolean;
}
export type Phase =
  "deal" | "ready" | "talk" | "vote" | "ballot" | "sealed" | "guess" | "judge" | "result";
export interface Round {
  /** Also the match id in history. */
  id: string;
  startedAt: number;
  mode: Mode;
  blind: Settings["blind"];
  vote: Settings["vote"];
  seconds: number;
  prompt: Prompt;
  players: { id: string; name: string; linked: boolean }[];
  /** Seats, as positions in players. */
  impostors: number[];
  first: number;
  phase: Phase;
  /** Whose private turn it is while dealing or voting. */
  seat: number;
  answers: string[];
  ballots: number[][];
  accused: number[];
  winner: "Crew" | "Impostors" | null;
  timer: { left: number; endsAt: number | null };
  events: Match["events"];
}
export interface Save {
  version: 1;
  players: Player[];
  settings: Settings;
  custom: { word: Prompt[]; question: Prompt[] };
  used: string[];
  round: Round | null;
}
/** Private moves name their seat, so a repeated tap or a second tab can't act for the next player. */
export type Move =
  | { type: "seen"; seat: number; answer?: string }
  | { type: "ballot"; seat: number; votes: number[] }
  | { type: "accuse"; seats: number[] }
  | { type: "judge"; guessed: boolean }
  | { type: "timer"; run: boolean }
  | { type: "next" };
/** Returns a whole number from 0 up to, but not including, max. */
export type Random = (max: number) => number;

export const secureRandom: Random = (max) => {
  const limit = Math.floor(2 ** 32 / max) * max;
  const draw = new Uint32Array(1);
  do crypto.getRandomValues(draw);
  while (draw[0] >= limit);
  return draw[0] % max;
};

export function fresh(): Save {
  return {
    version: 1,
    players: [],
    settings: {
      mode: "word",
      impostors: null,
      blind: "different",
      vote: "point",
      seconds: 0,
      onlyCustom: false,
    },
    custom: { word: [], question: [] },
    used: [],
    round: null,
  };
}

/** Impostors are always outnumbered. */
export const maxImpostors = (players: number) => Math.max(1, Math.floor((players - 1) / 2));
export const impostorCount = (players: number, chosen: number | null) =>
  Math.min(chosen ?? (players < 7 ? 1 : 2), maxImpostors(players));

export const promptKey = (mode: Mode, text: string) => `${mode}:${text.toLowerCase()}`;
const builtIn: Record<Mode, Prompt[]> = {
  word: Object.entries(words).flatMap(([hint, list]) =>
    list.split(", ").map((text) => ({ text, hint })),
  ),
  question: Object.entries(questions).flatMap(([hint, pairs]) =>
    pairs.map(([text, alt]) => ({ text, alt, hint })),
  ),
};
/** The group's own prompts that work with the current rules. */
export const usableCustom = ({ custom, settings }: Pick<Save, "custom" | "settings">) =>
  custom[settings.mode].filter(
    (p) => settings.mode === "word" || settings.blind === "none" || p.alt,
  );

export function drawPrompt(
  save: Pick<Save, "custom" | "settings" | "used">,
  random: Random = secureRandom,
): { prompt: Prompt; used: string[] } {
  const { mode, onlyCustom } = save.settings;
  const custom = usableCustom(save);
  const pool = onlyCustom && custom.length ? custom : [...custom, ...builtIn[mode]];
  const key = (p: Prompt) => promptKey(mode, p.text);
  let used = save.used;
  let open = pool.filter((p) => !used.includes(key(p)));
  if (!open.length) {
    // Everything has been played. Start this pool over and leave the other mode's list alone.
    const again = new Set(pool.map(key));
    used = used.filter((k) => !again.has(k));
    open = pool;
  }
  const prompt = open[random(open.length)];
  return { prompt, used: [...used, key(prompt)] };
}

export function deal(save: Save, now = Date.now(), random: Random = secureRandom): Save {
  const table = save.players.filter((p) => p.playing);
  if (table.length < MIN || table.length > MAX) throw new Error("Choose 3 to 12 players.");
  const { mode, blind, vote, seconds, impostors } = save.settings;
  const { prompt, used } = drawPrompt(save, random);
  const seats = table.map((_, seat) => seat);
  const picked = Array.from(
    { length: impostorCount(table.length, impostors) },
    () => seats.splice(random(seats.length), 1)[0],
  ).sort((a, b) => a - b);
  const names = picked.map((seat) => table[seat].name).join(", ");
  const asked = mode === "question" && blind === "different" ? ` Impostors got: ${prompt.alt}` : "";
  return {
    ...save,
    used,
    round: {
      id: crypto.randomUUID(),
      startedAt: now,
      mode,
      blind,
      vote,
      seconds,
      prompt,
      players: table.map(({ id, name, linked }) => ({ id, name, linked })),
      impostors: picked,
      first: random(table.length),
      phase: "deal",
      seat: 0,
      answers: [],
      ballots: [],
      accused: [],
      winner: null,
      timer: { left: seconds, endsAt: null },
      events: [
        {
          at: now,
          label: mode === "word" ? "Secret word" : "Question",
          detail: prompt.text + asked,
        },
        { at: now, label: picked.length > 1 ? "Impostors" : "Impostor", detail: names },
      ],
    },
  };
}

/** Everything one player may see. An online seat should receive this and never the round itself. */
export function cardFor(round: Round, seat: number): { impostor: boolean; text: string | null } {
  const impostor = round.impostors.includes(seat);
  if (!impostor) return { impostor, text: round.prompt.text };
  // This player isn't told, so their card has to look like everyone else's.
  if (round.mode === "question" && round.blind === "different")
    return { impostor: false, text: round.prompt.alt ?? null };
  return { impostor, text: null };
}

/** The most-voted players, up to the number of impostors. A tie for the last place spares them all. */
export function tally(ballots: number[][], players: number, places: number) {
  const counts = Array<number>(players).fill(0);
  for (const seat of ballots.flat()) counts[seat]++;
  return counts.flatMap((votes, seat) =>
    votes && counts.filter((other) => other >= votes).length <= places ? [seat] : [],
  );
}

export function secondsLeft({ timer, seconds }: Pick<Round, "timer" | "seconds">, now: number) {
  if (timer.endsAt === null) return timer.left;
  return Math.min(seconds, Math.max(0, Math.ceil((timer.endsAt - now) / 1000)));
}

const distinctSeats = (seats: number[], round: Round) =>
  new Set(seats).size === seats.length &&
  seats.every((s) => Number.isInteger(s) && s >= 0 && s < round.players.length);

/** Returns the same round when a move doesn't apply. */
export function advance(round: Round, move: Move, now = Date.now()): Round {
  const { phase, players, impostors } = round;
  const name = (seat: number) => players[seat].name;
  const names = (seats: number[]) => seats.map(name).join(", ") || "nobody";
  const log = (next: Partial<Round>, ...entries: [label: string, detail: string][]): Round => {
    const at = Math.max(now, round.events.at(-1)?.at ?? 0);
    const added = entries.map(([label, detail]) => ({ at, label, detail }));
    return { ...round, ...next, events: [...round.events, ...added] };
  };
  const end = (
    winner: "Crew" | "Impostors",
    next: Partial<Round>,
    ...entries: [string, string][]
  ) => log({ ...next, phase: "result", winner }, ...entries, ["Result", `${winner} won`]);
  const accuse = (accused: number[], entry: [string, string]) => {
    const caught = impostors.every((seat) => accused.includes(seat));
    if (!caught) return end("Impostors", { accused }, entry);
    if (round.mode === "word") return log({ accused, phase: "guess" }, entry);
    return end("Crew", { accused }, entry);
  };

  switch (move.type) {
    case "seen": {
      if (phase !== "deal" || move.seat !== round.seat) return round;
      const last = round.seat === players.length - 1;
      const seat = last ? 0 : round.seat + 1;
      if (round.mode === "word") return { ...round, seat, phase: last ? "talk" : "deal" };
      const answer = move.answer?.trim().slice(0, ANSWER_MAX);
      if (!answer) return round;
      const answers = [...round.answers, answer];
      return log({ answers, seat, phase: last ? "ready" : "deal" }, [
        `${name(round.seat)} answered`,
        answer,
      ]);
    }
    case "timer": {
      if (phase !== "talk" || !round.seconds) return round;
      const left = secondsLeft(round, now);
      if (!move.run) return { ...round, timer: { left, endsAt: null } };
      const from = left || round.seconds;
      return { ...round, timer: { left: from, endsAt: now + from * 1000 } };
    }
    case "accuse":
      if (phase !== "vote" || move.seats.length > impostors.length) return round;
      if (!distinctSeats(move.seats, round)) return round;
      return accuse(move.seats, ["The table pointed", `Accused ${names(move.seats)}`]);
    case "ballot": {
      const { seat, votes } = move;
      if (phase !== "ballot" || seat !== round.seat || votes.length !== impostors.length)
        return round;
      if (votes.includes(seat) || !distinctSeats(votes, round)) return round;
      const last = seat === players.length - 1;
      const ballots = [...round.ballots, votes];
      return { ...round, ballots, seat: last ? 0 : seat + 1, phase: last ? "sealed" : "ballot" };
    }
    case "judge":
      if (phase !== "judge") return round;
      return end(move.guessed ? "Impostors" : "Crew", {}, [
        "Last guess",
        move.guessed ? "Right" : "Wrong",
      ]);
    case "next":
      if (phase === "ready") return { ...round, phase: "talk" };
      if (phase === "talk")
        return {
          ...round,
          phase: round.vote === "point" ? "vote" : "ballot",
          timer: { left: secondsLeft(round, now), endsAt: null },
        };
      if (phase === "sealed") {
        const accused = tally(round.ballots, players.length, impostors.length);
        return accuse(accused, ["Secret vote", `Accused ${names(accused)}`]);
      }
      if (phase === "guess") return { ...round, phase: "judge" };
      return round;
  }
}

/** Points for one seat once the round is over. */
export function points(round: Round, seat: number) {
  const impostor = round.impostors.includes(seat);
  if (!round.winner || impostor !== (round.winner === "Impostors")) return 0;
  return impostor ? 2 : 1;
}

export function play(save: Save, move: Move, now = Date.now()): Save {
  const { round } = save;
  if (!round) return save;
  const next = advance(round, move, now);
  if (next === round) return save;
  if (next.phase !== "result") return { ...save, round: next };
  const players = save.players.map((p) => {
    const seat = next.players.findIndex(({ id }) => id === p.id);
    return seat < 0 ? p : { ...p, score: p.score + points(next, seat) };
  });
  return { ...save, players, round: next };
}

/** Each round is its own history entry, so group standings add up the points. */
export function completedMatch(round: Round): Match | undefined {
  if (round.phase !== "result" || !round.winner) return;
  return {
    id: round.id,
    game: "impostor",
    startedAt: round.startedAt,
    endedAt: Math.max(round.startedAt, round.events.at(-1)?.at ?? 0),
    players: round.players.map(({ id, name, linked }, seat) => {
      const impostor = round.impostors.includes(seat);
      return {
        playerId: linked ? id : undefined,
        name,
        team: impostor ? "Impostors" : "Crew",
        role: impostor ? "Impostor" : "Crew",
        won: impostor === (round.winner === "Impostors"),
        score: points(round, seat),
      };
    }),
    // Older saves can contain individual ballots in the vote event.
    events: round.events.map((event) =>
      event.label === "Secret vote"
        ? {
            ...event,
            detail: `Accused ${round.accused.map((s) => round.players[s].name).join(", ") || "nobody"}`,
          }
        : event,
    ),
  };
}

export const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Adds names that aren't listed yet and seats them while there's room. */
export function addPlayers(save: Save, names: string[]): Save {
  const players = [...save.players];
  for (const raw of names) {
    const name = raw.trim().slice(0, NAME_MAX);
    const at = players.findIndex((p) => sameName(p.name, name));
    const playing = players.filter((p) => p.playing).length < MAX;
    if (!name) continue;
    if (at >= 0) players[at] = { ...players[at], playing: players[at].playing || playing };
    else players.push({ id: crypto.randomUUID(), name, playing, score: 0, linked: false });
  }
  return { ...save, players };
}

/** Follows the selected hub group. People already here keep their score and seat. */
export function mergeRoster(save: Save, roster: { id: string; name: string }[]): Save {
  if (!roster.length || (save.round && save.round.phase !== "result")) return save;
  const players = save.players.map((p) => ({ ...p, linked: roster.some((r) => r.id === p.id) }));
  for (const { id, name } of roster) {
    const known = players.find((p) => p.id === id);
    const taken = (n: string) => players.some((p) => p !== known && sameName(p.name, n));
    let label = name.trim();
    // Two friends can share a name, but the table has to know who gets the phone.
    const guest = players.find((p) => !known && !p.linked && sameName(p.name, label));
    if (guest) {
      guest.id = id;
      guest.linked = true;
      continue;
    }
    if (known && (sameName(known.name, label) || known.name.startsWith(`${label} (`))) continue;
    for (let n = 2; taken(label); n++) label = `${name.trim().slice(0, NAME_MAX - 5)} (${n})`;
    if (known) known.name = label;
    else {
      const playing = players.filter((p) => p.playing).length < MAX;
      players.push({ id, name: label, playing, score: 0, linked: true });
    }
  }
  return { ...save, players };
}
