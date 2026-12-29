import { recordMatch } from "@/lib/hub/bridge";
import { keepGroup, storageKey } from "@/lib/hub/scope";
import type { Action, Replay, View } from "./types";

export type Reply = { room?: View; error?: string; left?: boolean; status: number };

export const roomPath = (code?: string) =>
  keepGroup(`/impostor/room${code ? `?room=${code}` : ""}`);
export const freshToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");

// Invite links never carry a group, so a seat belongs to the account alone.
const seatKey = (code: string) => storageKey(`impostor-room:seat:${code}`, "account");
export function tokenFor(code: string) {
  try {
    return localStorage.getItem(seatKey(code));
  } catch {
    return null;
  }
}
export function saveToken(code: string, token: string | null) {
  try {
    if (token) localStorage.setItem(seatKey(code), token);
    else localStorage.removeItem(seatKey(code));
    return true;
  } catch {
    return false;
  }
}

/** Every request is safe to repeat: the server ignores one it already handled or has moved past. */
export async function request(body: {
  token: string;
  code?: string;
  name?: string;
  version?: number;
  action?: Action;
  order?: number;
  since?: number;
}): Promise<Reply> {
  const tries = body.action || body.name ? 3 : 1;
  let reply: Reply = { status: 503 };
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((done) => setTimeout(done, 500 * i));
    try {
      const res = await fetch("/api/impostor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      reply = { ...(await res.json()), status: res.status };
    } catch {
      reply = { status: 503, error: "Lost connection. Check your network and try again." };
    }
    if (reply.status !== 503 && reply.status !== 409) break;
  }
  return reply;
}

const saving = new Map<string, Promise<void>>();
const ids = new Map<string, string>();
async function save({ round: _round, ...match }: Replay, key: string) {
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
  await recordMatch({ ...match, id, game: "impostor" });
  try {
    localStorage.setItem(key, "saved");
  } catch {
    /* The in-memory result still prevents a second save. */
  }
}

/** Save a finished round to this player's history once, across polls, reloads and tabs. */
export function recordReplay(replay: Replay) {
  const key = storageKey(`impostor-room:match:${replay.matchId}`, "account");
  const existing = saving.get(key);
  if (existing) return existing;
  const task = (async () => {
    if (navigator.locks) await navigator.locks.request(key, () => save(replay, key));
    else await save(replay, key);
  })().catch((error) => {
    saving.delete(key);
    throw error;
  });
  saving.set(key, task);
  return task;
}
