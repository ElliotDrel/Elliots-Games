import { type Match, validMatch } from "./model";
import { storageKey } from "./scope";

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
