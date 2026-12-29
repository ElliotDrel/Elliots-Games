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
    (!["/", "/settings", "/history", "/groups", "/privacy", "/create", "/games"].includes(
      url.pathname,
    ) &&
      slug !== "games" &&
      !Object.hasOwn(gameNames, slug)) ||
    [
      "code",
      "error",
      "error_description",
      "error_code",
      "retry",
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

/** Where to go after choosing guest progress. Links may navigate here, but never move a save. */
export function continuePath(next: string | null) {
  const path = destination(next, location.origin);
  return new URL(path, location.origin).pathname === "/settings" ? undefined : path;
}

function pendingReturn() {
  try {
    const entry = JSON.parse(localStorage.getItem(pendingKey) ?? "null");
    if (typeof entry?.time !== "number" || typeof entry.path !== "string") return;
    const age = Date.now() - entry.time;
    if (age >= 0 && age < maxAge) {
      return {
        path: destination(entry.path, location.origin),
        time: entry.time,
        resume: entry.resume === true,
      };
    }
  } catch {
    // Missing or unreadable storage cannot supply a return destination.
  }
}

// Resolve at activation time so history filters and in-game navigation survive.
export function rememberPage(event: { currentTarget: HTMLAnchorElement }) {
  const link = event.currentTarget;
  if (new URL(link.href).pathname !== "/settings" || location.pathname === "/settings") return;
  if (cachedAccountId()) {
    link.href = "/settings";
    return;
  }
  const page = new URL(location.href);
  if (page.pathname === "/groups") {
    const fragment = new URLSearchParams(page.hash.slice(1));
    const failed = ["error", "error_code", "error_description", "code"].some(
      (key) => page.searchParams.has(key) || fragment.has(key),
    );
    if (failed) {
      const invite = page.searchParams.get("invite");
      if (invite) {
        page.search = new URLSearchParams({ invite }).toString();
        page.hash = "";
      } else {
        const pending = pendingReturn();
        link.href = pending ? "/settings?retry=" + pending.time : "/settings";
        return;
      }
    }
  }
  const path = destination(page.pathname + page.search + page.hash, location.origin);
  link.href = "/settings?returnTo=" + encodeURIComponent(path);
}

export function signInCallback() {
  const page = new URL(location.href);
  const callback = new URL("/groups", page.origin);
  // A retry refers to the original attempt. Don't replace its game provenance
  // with the error page or refresh the deadline, even if the provider changes.
  if (page.pathname === "/settings" && page.searchParams.has("retry")) {
    const pending = pendingReturn();
    if (pending && page.searchParams.get("retry") === String(pending.time)) return callback.href;
  }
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
  const pending = pendingReturn();
  try {
    localStorage.removeItem(pendingKey);
    if (pending?.resume) resumeLocalGame(new URL(pending.path, location.origin), user);
  } catch {
    // Storage full: the original save remains in the guest library.
  }
  return pending?.path ?? "/settings";
}
