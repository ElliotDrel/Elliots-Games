import { gameNames, isUuid } from "./model";

export function cachedAccountId() {
  try {
    const id = JSON.parse(localStorage.getItem("games:auth") ?? "null")?.user?.id;
    return isUuid(id) ? id : undefined;
  } catch {
    return undefined;
  }
}

// Game routes are opened as documents. Freeze their identity for the lifetime
// of the page, including the time between a storage event and navigation.
export const gameAccount =
  typeof window !== "undefined" && Object.hasOwn(gameNames, window.location.pathname.split("/")[1])
    ? (cachedAccountId() ?? null)
    : undefined;

// A device can host several groups. Keep a deal, scoreboard or setup draft
// in the same scope for its whole lifetime, including in-game navigation.
export function storageKey(base: string, scope: "group" | "account" = "group") {
  if (typeof window === "undefined") return base;
  const group = scope === "group" ? new URLSearchParams(window.location.search).get("group") : null;
  const user = (gameAccount === undefined ? cachedAccountId() : gameAccount) ?? "";
  return scopedKey(base, user, group);
}

function scopedKey(base: string, user: string, group: string | null) {
  return group || user ? `${base}:${JSON.stringify([user, group])}` : base;
}

export function keepGroup(path: string) {
  const next = new URL(path, location.origin);
  const id = new URLSearchParams(location.search).get("group");
  if (id) next.searchParams.set("group", id);
  return next.pathname + next.search;
}

// Only the local game that sent this browser to sign-in can hand off its
// unfinished save. Never copy a live seat or replace an existing account save.
export function resumeLocalGame(page: URL, user: string) {
  const game = page.pathname.split("/")[1];
  const base =
    game === "manic-minute"
      ? "manic-minute:v2"
      : game === "mafia"
        ? "mafia-v1"
        : game === "night-shift"
          ? game
          : null;
  if (!base || user !== cachedAccountId()) return;
  const group = page.searchParams.get("group");
  const guest = scopedKey(base, "", group);
  const account = scopedKey(base, user, group);
  const save = localStorage.getItem(guest);
  if (save === null || localStorage.getItem(account) !== null) return;
  localStorage.setItem(account, save);
  if (localStorage.getItem(guest) === save) localStorage.removeItem(guest);
}
