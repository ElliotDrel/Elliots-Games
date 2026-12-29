import { enqueue, type Library, type Shelf } from "./model";

export interface Picked {
  groups: string[];
  /** Games without a group. A group always brings its own games. */
  games: string[];
}

export const hasProgress = ({ groups, sessions }: Library) =>
  groups.length > 0 || sessions.length > 0;

// Guest saves belong to a browser, not a person. Only move what the signed-in
// player picked, and only by ID: two friends can share a name. Roster players
// stay unlinked, so claiming one still takes another member's approval.
export function moveProgress(guest: Shelf, account: Shelf, user: string, picked: Picked) {
  const available = new Set(guest.groups.map((g) => g.id));
  const groups = guest.groups.filter((g) => picked.groups.includes(g.id));
  const groupIds = new Set(groups.map((g) => g.id));
  const sessions = guest.sessions.filter((s) =>
    s.groupId && available.has(s.groupId) ? groupIds.has(s.groupId) : picked.games.includes(s.id),
  );
  if (!groups.length && !sessions.length)
    throw new Error("Those games have already moved. Reload to see what’s left.");
  for (const group of groups) {
    if (!account.groups.some((g) => g.id === group.id))
      enqueue(account, { kind: "create", group: { ...group, members: [], claims: [] } });
  }
  // Shelves list the newest game first and each save goes on top.
  for (const result of [...sessions].reverse()) {
    if (account.sessions.some((s) => s.id === result.id)) continue;
    const groupId = result.groupId && groupIds.has(result.groupId) ? result.groupId : null;
    enqueue(account, { kind: "save", result: { ...result, ownerId: user, groupId } });
  }
  const moved = new Set(sessions.map((s) => s.id));
  guest.groups = guest.groups.filter((g) => !groupIds.has(g.id));
  guest.sessions = guest.sessions.filter((s) => !moved.has(s.id));
  guest.pending = guest.pending.filter((change) => {
    if (change.kind === "create") return !groupIds.has(change.group.id);
    if (change.kind === "player") return !groupIds.has(change.groupId);
    return !moved.has(change.kind === "save" ? change.result.id : change.id);
  });
  // A game can retry a result it saved just before the move.
  guest.moved = [...(guest.moved ?? []), ...moved];
}
