import type { Mode, Settings as Rules } from "@/games/impostor/engine";

// Shared with the browser. The one-phone engine owns the rules both versions use.
export type Settings = Pick<Rules, "mode" | "impostors" | "blind">;
export type Phase = "lobby" | "answer" | "talk" | "vote" | "guess" | "judge" | "results";
export type Named = { id: string; name: string };
export type Seat = Named & { score: number };
export type Winner = "Crew" | "Impostors";
export type Replay = {
  round: number;
  matchId: string;
  startedAt: number;
  endedAt: number;
  players: { name: string; role: "Crew" | "Impostor"; team: Winner; won: boolean; score: number }[];
  events: { at: number; label: string; detail: string }[];
};
export type View = {
  id: string;
  code: string;
  version: number;
  canTakeHost: boolean;
  me: string;
  host: string;
  seats: Seat[];
  settings: Settings;
  phase: Phase;
  round: number;
  /** Everyone dealt into this round. Late arrivals watch until the next one. */
  players: Named[];
  /** How many impostors were dealt, or would be if the round started now. */
  impostors: number;
  /** Who gives the first clue. */
  first: string | null;
  /** This player's own card. It never says whether a different question was dealt. */
  card: { impostor: boolean; text: string | null; hint: string | null } | null;
  answer: string | null;
  votes: string[];
  /** Who has answered so far, never what they sent. */
  sent: string[];
  /** Votes come as a bare count. Names beside an outcome could give a vote away. */
  voted: number;
  /** Enough votes are in to count them without exposing anyone's. */
  canCount: boolean;
  /** The crew's word or question, once everyone may see it. */
  secret: string | null;
  answers: { id: string; text: string | null }[];
  /** The impostors, once the table has caught them all or the round is over. */
  caught: string[] | null;
  result: {
    winner: Winner;
    accused: string[];
    guessed: boolean | null;
    /** What impostors were asked instead. */
    decoy: string | null;
  } | null;
  /** Rounds this player finished and hasn't saved yet, oldest first. */
  replays: Replay[];
  /** The newest request the server took from this player. */
  order: number;
};
export type Action =
  | { type: "settings"; settings: Settings }
  | { type: "remove"; id: string }
  | { type: "answer"; text: string }
  | { type: "vote"; ids: string[] }
  | { type: "judge"; guessed: boolean }
  | { type: "start" }
  | { type: "advance" }
  | { type: "lobby" }
  | { type: "leave" }
  | { type: "takeHost" };

export type { Mode };
