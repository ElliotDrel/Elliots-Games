import { recordMatch } from "@/lib/hub/bridge";
import { storageKey } from "@/lib/hub/scope";
import type { Replay } from "./types";

const pending = new Map<string, Promise<void>>();
const ids = new Map<string, string>();

async function save(replay: Replay, key: string) {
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
  const key = storageKey("paircast:match:" + replay.matchId, "account");
  const existing = pending.get(key);
  if (existing) return existing;
  const task = saveOnce(replay, key).catch((error) => {
    pending.delete(key);
    throw error;
  });
  pending.set(key, task);
  return task;
}

async function saveOnce(replay: Replay, key: string) {
  if (navigator.locks)
    await navigator.locks.request(key, () => save(replay, key));
  else await save(replay, key);
}
