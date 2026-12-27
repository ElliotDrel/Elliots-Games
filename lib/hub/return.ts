import { gameNames } from "./model";
import { cachedAccountId, resumeLocalGame } from "./scope";

// Keep the destination on this device. Only the existing /groups callback
// (and, for group invitations, the invite) needs to go through Supabase.
const pendingKey = "games:sign-in-return";
const maxAge = 60 * 60 * 1000;

function destination(path: string | null, origin: string) {
  if (
    !path?.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\") ||
    Array.from(path).some((c) => c.charCodeAt(0) < 32)
  )
    return "/settings";
  const url = new URL(path, origin);
  const slug = url.pathname.split("/")[1];
  if (
    url.origin !== origin ||
    (!["/", "/settings", "/history", "/groups", "/privacy"].includes(url.pathname) &&
      !Object.hasOwn(gameNames, slug)) ||
    [
      "code",
      "error",
      "error_description",
      "sb_flow_id",
      "returnTo",
      "access_token",
      "refresh_token",
    ].some((key) => url.searchParams.has(key)) ||
    /(?:access_token|refresh_token|error_description)=/.test(url.hash)
  )
    return "/settings";
  return url.pathname + url.search + url.hash;
}

// Resolve at activation time so history filters and in-game navigation survive.
export function rememberPage(event: { currentTarget: HTMLAnchorElement }) {
  const link = event.currentTarget;
  if (new URL(link.href).pathname !== "/settings" || location.pathname === "/settings") return;
  if (cachedAccountId()) {
    link.href = "/settings";
    return;
  }
  const path = destination(location.pathname + location.search + location.hash, location.origin);
  link.href = "/settings?returnTo=" + encodeURIComponent(path);
}

export function signInCallback() {
  const page = new URL(location.href);
  const callback = new URL("/groups", page.origin);
  const token = page.pathname === "/groups" && page.searchParams.get("invite");
  if (token) callback.searchParams.set("invite", token);
  const path =
    page.pathname === "/settings" && page.searchParams.has("returnTo")
      ? page.searchParams.get("returnTo")
      : page.pathname + page.search + page.hash;
  try {
    // The same browser may open an email link in a new tab.
    if (token) localStorage.removeItem(pendingKey);
    else {
      const safe = destination(path, page.origin);
      // A pasted returnTo link may navigate but cannot claim a guest game.
      const source = new URL(safe, page.origin);
      source.hash = "";
      const resume = source.href === document.referrer;
      localStorage.setItem(pendingKey, JSON.stringify({ path: safe, time: Date.now(), resume }));
    }
  } catch {
    // Storage restrictions should not block the provider's usual callback.
  }
  return callback.href;
}

export function consumeReturn(user: string) {
  try {
    const raw = localStorage.getItem(pendingKey);
    localStorage.removeItem(pendingKey);
    if (raw) {
      const { path, time, resume } = JSON.parse(raw);
      const age = Date.now() - time;
      if (age >= 0 && age < maxAge) {
        const safe = destination(path, location.origin);
        if (resume) {
          try {
            resumeLocalGame(new URL(safe, location.origin), user);
          } catch {
            // Storage full: the original save remains in the guest library.
          }
        }
        return safe;
      }
    }
  } catch {
    // A missing or unreadable destination is safe to ignore.
  }
  return "/settings";
}
