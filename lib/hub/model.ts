import { localFields } from "../../games/local";

export const gameNames = {
  "manic-minute": "Manic Minute",
  mafia: "Mafia",
  "night-shift": "Night Shift",
  impostor: "Impostor",
  paircast: "Paircast",
  ...localFields("name"),
} as const;
export type Game = keyof typeof gameNames;

export interface Player {
  id: string;
  name: string;
  userId: string | null;
}
export interface Group {
  id: string;
  name: string;
  players: Player[];
  members: string[];
  claims: { playerId: string; userId: string }[];
}
export interface Match {
  id: string;
  matchId?: string;
  game: Game;
  startedAt: number;
  endedAt: number;
  players: {
    playerId?: string;
    name: string;
    score?: number;
    won?: boolean;
    team?: string;
    role?: string;
  }[];
  events: { at: number; label: string; detail?: string }[];
}
export interface Result {
  id: string;
  ownerId: string | null;
  groupId: string | null;
  data: Match;
}
export interface Library {
  groups: Group[];
  sessions: Result[];
}
export type Change =
  | { kind: "create"; group: Group }
  | { kind: "player"; groupId: string; player: Player }
  | { kind: "save"; result: Result }
  | { kind: "assign"; id: string; groupId: string };
export interface Shelf extends Library {
  pending: Change[];
  generation: number;
  /** Names this browser's guest profile. It never leaves the device or identifies a player. */
  guestId?: string;
  /** Guest games that already moved to an account, so a late retry can't bring one back. */
  moved?: string[];
}
export function empty(): Shelf {
  return { groups: [], sessions: [], pending: [], generation: 0 };
}

export function checkedName(input: string) {
  const name = input.trim();
  if (!name || Array.from(name).length > 100) throw new Error("Choose a name of 1–100 characters.");
  return name;
}
export function newGroup(name: string, names: string[]): Group {
  if (names.length > 128) throw new Error("Choose up to 128 players.");
  return {
    id: crypto.randomUUID(),
    name: checkedName(name),
    members: [],
    claims: [],
    players: names.map((n) => ({ id: crypto.randomUUID(), name: checkedName(n), userId: null })),
  };
}
const text = (s: unknown) => typeof s === "string";
const optionalText = (s: unknown) => s === undefined || text(s);
export const isUuid = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);

// Construct the durable replay explicitly. A game may carry additional data
// on its live objects, such as a seat credential or a private room link.
export function replayData(m: Match): Match {
  return {
    id: m.id.toLowerCase(),
    matchId: m.matchId,
    game: m.game,
    startedAt: m.startedAt,
    endedAt: m.endedAt,
    players: m.players.map(({ playerId, name, team, role, score, won }) => ({
      playerId,
      name,
      team,
      role,
      score,
      won,
    })),
    events: m.events.map(({ at, label, detail }) => ({ at, label, detail })),
  };
}
export function validMatch(m: Match) {
  const roster = new Set<string>();
  return Boolean(
    m &&
      isUuid(m.id) &&
      text(m.game) &&
      Object.hasOwn(gameNames, m.game) &&
      optionalText(m.matchId) &&
      Number.isSafeInteger(m.startedAt) &&
      Number.isSafeInteger(m.endedAt) &&
      m.endedAt >= m.startedAt &&
      m.startedAt >= 0 &&
      m.endedAt < 8.64e15 &&
      Array.isArray(m.players) &&
      m.players.every((p) => {
        if (!p) return false;
        if (p.playerId !== undefined) {
          if (!p.playerId || roster.has(p.playerId)) return false;
          roster.add(p.playerId);
        }
        return (
          text(p.name) &&
          p.name.trim().length > 0 &&
          Array.from(p.name.trim()).length <= 100 &&
          optionalText(p.playerId) &&
          optionalText(p.team) &&
          optionalText(p.role) &&
          (p.score === undefined || Number.isFinite(p.score)) &&
          (p.won === undefined || typeof p.won === "boolean")
        );
      }) &&
      Array.isArray(m.events) &&
      m.events.every(
        (e) =>
          e &&
          Number.isSafeInteger(e.at) &&
          e.at >= 0 &&
          e.at < 8.64e15 &&
          text(e.label) &&
          optionalText(e.detail),
      ),
  );
}

// Reapply edits made offline or during a fetch to a fresh copy of the account.
export function apply(data: Library, change: Change) {
  switch (change.kind) {
    case "create":
      if (!data.groups.some((g) => g.id === change.group.id))
        data.groups.push(structuredClone(change.group));
      break;
    case "player": {
      const group = data.groups.find((g) => g.id === change.groupId);
      if (group && !group.players.some((p) => p.id === change.player.id))
        group.players.push(change.player);
      break;
    }
    case "save":
      if (!data.sessions.some((s) => s.id === change.result.id))
        data.sessions.unshift(structuredClone(change.result));
      break;
    case "assign": {
      const session = data.sessions.find((s) => s.id === change.id);
      if (session && !session.groupId && data.groups.some((g) => g.id === change.groupId))
        session.groupId = change.groupId;
      break;
    }
  }
}
export function enqueue(shelf: Shelf, change: Change) {
  apply(shelf, change);
  shelf.pending.push(change);
}

// A single Paircast match can be saved by several seats. Keep each personal
// copy but count the match only once inside the same shared group.
export function results(sessions: Result[], groups: Group[] = []): Result[] {
  const unique = new Map<string, Result>();
  const byGroup = new Map(groups.map((g) => [g.id, g]));
  for (const result of sessions) {
    const { groupId, data } = result;
    const group = groupId && byGroup.get(groupId);
    const merged = group ? { ...result, data: withRoster(data, group) } : result;
    // The board, outcomes and events are the same for all phones. Locally
    // attached roster IDs can differ when one device has not synced yet.
    const key =
      groupId && data.matchId
        ? JSON.stringify([
            groupId,
            data.game,
            data.matchId,
            data.startedAt,
            data.endedAt,
            data.players
              .map((p) => JSON.stringify([p.name, p.team, p.role, p.score, p.won]))
              .sort(),
            data.events.map((e) => [e.at, e.label, e.detail]),
          ])
        : result.id;
    const previous = unique.get(key);
    const linked = (row: Result) => row.data.players.filter((p) => p.playerId).length;
    if (!previous || linked(merged) > linked(previous)) unique.set(key, merged);
  }
  return Array.from(unique.values()).sort((a, b) => b.data.endedAt - a.data.endedAt);
}

// Matching the selected roster is local to one group. It never links an
// account; only another member's approval can do that.
export function withRoster(data: Match, group: Group): Match {
  const reserved = new Set(data.players.map((p) => p.playerId));
  const available = group.players.filter((player) => !reserved.has(player.id));
  return {
    ...data,
    players: data.players.map((p) => {
      if (p.playerId && group.players.some((player) => player.id === p.playerId)) return p;
      const index = available.findIndex((player) => player.name === p.name);
      if (index < 0) {
        const { playerId: _old, ...unlinked } = p;
        return unlinked;
      }
      const [seat] = available.splice(index, 1);
      return { ...p, playerId: seat.id };
    }),
  };
}

export function standings(sessions: Result[], game?: Game) {
  const rows = new Map<
    string,
    { id: string; name: string; played: number; wins: number; scored: number; points: number }
  >();
  for (const { data, groupId } of results(sessions)) {
    if (game && data.game !== game) continue;
    const occurrences = new Map<string, number>();
    for (const p of data.players) {
      const count = occurrences.get(p.name) ?? 0;
      occurrences.set(p.name, count + 1);
      const id = JSON.stringify([
        groupId,
        p.playerId ? ["player", p.playerId] : ["guest", p.name, count],
      ]);
      const row = rows.get(id) ?? { id, name: p.name, played: 0, wins: 0, scored: 0, points: 0 };
      row.played++;
      if (p.won !== undefined) row.scored++;
      if (p.won) row.wins++;
      if (game) row.points += p.score ?? 0;
      rows.set(id, row);
    }
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.wins - a.wins || b.points - a.points || b.played - a.played || a.name.localeCompare(b.name),
  );
}
