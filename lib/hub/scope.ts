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
  return group || user ? `${base}:${JSON.stringify([user, group])}` : base;
}

export function keepGroup(path: string) {
  const next = new URL(path, location.origin);
  const id = new URLSearchParams(location.search).get("group");
  if (id) next.searchParams.set("group", id);
  return next.pathname + next.search;
}
