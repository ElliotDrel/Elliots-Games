import { isUuid, type Match, validMatch } from "./model";
import { gameAccount, scopedKey, storageKey } from "./scope";

// A hard navigation can stop the old document before IndexedDB commits or
// before it clears the backup. Pass only the final result's address to the
// next page in this tab. Other tabs can still be editing their own winners.
const leaving = (user: string | null) => `games:leaving-mafia:${user ?? "guest"}/`;
export function handOffVictory(id: string) {
  try {
    const group = new URLSearchParams(location.search).get("group");
    if (gameAccount !== undefined)
      sessionStorage.setItem(leaving(gameAccount) + id, group ?? "");
  } catch {
    // The original group can still retry its local backup on the next visit.
  }
}

export function resumeVictory(
  user: string | null,
  save: (match: Match, group: string | null) => Promise<void>,
) {
  const prefix = leaving(user);
  try {
    for (const marker of Object.keys(sessionStorage)) {
      if (!marker.startsWith(prefix)) continue;
      const id = marker.slice(prefix.length);
      const raw = sessionStorage.getItem(marker);
      if (!isUuid(id) || raw === null) continue;
      const group = raw || null;
      if (group !== null && !isUuid(group)) continue;
      const key = scopedKey("mafia-pending-v1", user ?? "", group) + "/" + id;
      const retry = async () => {
        const stored = localStorage.getItem(key);
        if (stored !== null) {
          const match = JSON.parse(stored);
          if (!validMatch(match) || match.id !== id || match.game !== "mafia") return;
          await save(match, group);
          localStorage.removeItem(key);
        }
        sessionStorage.removeItem(marker);
      };
      // Wait for the winner screen to release its lock before reading the
      // final choice. Preserve both keys on failure for the next foreground.
      void (navigator.locks ? navigator.locks.request(key, retry) : retry()).catch(() => {});
    }
  } catch {
    // Leave the scoped backup alone if storage is unavailable or corrupted.
  }
}

// A rematch can replace the game's own save before IndexedDB accepts the
// previous result. Keep each *completed* replay separately in its own scope.
const outstanding = new Map<string, Match>();
const prefix = (game: string) => `${storageKey(`games:result:${game}`)}/`;

export function stageResult(match: Match) {
  const key = prefix(match.game) + match.id;
  outstanding.set(key, match);
  try {
    localStorage.setItem(key, JSON.stringify(match));
  } catch {
    // Still try IndexedDB and retain a copy for this tab if both writes fail.
  }
  return () => {
    outstanding.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {
      // Replaying a stable ID is idempotent.
    }
  };
}

export function retryResults(save: (match: Match) => Promise<void>) {
  const game = location.pathname.split("/")[1];
  const keyPrefix = prefix(game);
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(keyPrefix) || outstanding.has(key)) continue;
      try {
        const result = JSON.parse(localStorage.getItem(key) ?? "null");
        if (validMatch(result) && result.game === game && key === keyPrefix + result.id)
          outstanding.set(key, result);
      } catch {
        // A damaged entry must not prevent recovery of other games.
      }
    }
  } catch {
    // Private browsing can disable localStorage.
  }
  for (const [key, match] of outstanding)
    if (key.startsWith(keyPrefix)) void save(match).catch(() => {});
}
