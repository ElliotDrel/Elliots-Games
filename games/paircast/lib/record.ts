import { recordMatch } from "@/lib/hub/bridge";
import type { Replay } from "./types";

const pending = new Map<string, Promise<void>>();
const ids = new Map<string, string>();

async function save(replay: Replay) {
  const key = "paircast:match:" + replay.matchId;
  let id = ids.get(key);
  try {
    const stored = localStorage.getItem(key);
    if (stored === "saved") return;
    id = stored || id || crypto.randomUUID();
    localStorage.setItem(key, id);
  } catch {
    id ??= crypto.randomUUID();
  }
  ids.set(key, id);
  await recordMatch({ ...replay, id, game: "paircast" });
  try {
    localStorage.setItem(key, "saved");
  } catch {
    /* Keep the in-memory result. */
  }
}

export function recordReplay(replay: Replay) {
  const existing = pending.get(replay.matchId);
  if (existing) return existing;
  const task = saveOnce(replay).catch((error) => {
    pending.delete(replay.matchId);
    throw error;
  });
  pending.set(replay.matchId, task);
  return task;
}

async function saveOnce(replay: Replay) {
  if (navigator.locks)
    await navigator.locks.request("paircast:" + replay.matchId, () =>
      save(replay),
    );
  else await save(replay);
}
