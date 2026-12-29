import { isUuid, type Match } from "@/lib/hub/model";
import definition from "./definition";

export const tokens = 9;
export type Seat = { name: string; playerId?: string };
export type Round = {
  id: string;
  startedAt: number;
  players: Seat[];
  moves: { at: number; count: 1 | 2 }[];
};

export function seats(roster: { id: string; name: string }[]): Seat[] {
  return [0, 1].map((index) => {
    const player = roster[index];
    return player ? { name: player.name, playerId: player.id } : { name: `Player ${index + 1}` };
  });
}

export function start(players: Seat[]): Round {
  return { id: crypto.randomUUID(), startedAt: Date.now(), players, moves: [] };
}

export function remaining(round: Round) {
  return tokens - round.moves.reduce((sum, move) => sum + move.count, 0);
}

export function take(round: Round, count: 1 | 2): Round {
  if (count > remaining(round)) return round;
  const at = Math.max(Date.now(), round.moves.at(-1)?.at ?? round.startedAt);
  return { ...round, moves: [...round.moves, { count, at }] };
}

export function result(round: Round): Match | null {
  const last = round.moves.at(-1);
  if (!last || remaining(round) !== 0) return null;
  return {
    id: round.id,
    game: definition.game,
    startedAt: round.startedAt,
    endedAt: last.at,
    players: round.players.map(({ name, playerId }, index) => ({
      name,
      playerId,
      won: (round.moves.length - 1) % 2 === index,
    })),
    events: round.moves.map(({ at, count }, index) => ({
      at,
      label: `${round.players[index % 2].name} took ${count}`,
    })),
  };
}

// Ignore malformed saves instead of treating them as fresh results.
export function restore(raw: string): Round | null {
  try {
    const round: Round = JSON.parse(raw);
    if (
      !isUuid(round.id) ||
      !Number.isSafeInteger(round.startedAt) ||
      round.startedAt < 0 ||
      round.startedAt >= 8.64e15 ||
      !Array.isArray(round.players) ||
      round.players.length !== 2 ||
      !round.players.every(
        (p) =>
          typeof p.name === "string" &&
          p.name.trim() &&
          Array.from(p.name.trim()).length <= 100 &&
          (p.playerId === undefined || (typeof p.playerId === "string" && p.playerId.trim())),
      ) ||
      (round.players[0].playerId !== undefined && round.players[0].playerId === round.players[1].playerId) ||
      !Array.isArray(round.moves) ||
      round.moves.length > tokens ||
      !round.moves.every(
        (m, index) =>
          (m.count === 1 || m.count === 2) &&
          Number.isSafeInteger(m.at) &&
          m.at < 8.64e15 &&
          m.at >= (round.moves[index - 1]?.at ?? round.startedAt),
      ) ||
      remaining(round) < 0
    )
      return null;
    return round;
  } catch {
    return null;
  }
}
