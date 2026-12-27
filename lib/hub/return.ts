import { gameNames } from "./model";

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
      slug !== "games" &&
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
    else
      localStorage.setItem(
        pendingKey,
        JSON.stringify({ path: destination(path, page.origin), time: Date.now() }),
      );
  } catch {
    // Storage restrictions should not block the provider's usual callback.
  }
  return callback.href;
}

export function consumeReturn() {
  try {
    const raw = localStorage.getItem(pendingKey);
    localStorage.removeItem(pendingKey);
    if (raw) {
      const { path, time } = JSON.parse(raw);
      const age = Date.now() - time;
      if (age >= 0 && age < maxAge) return destination(path, location.origin);
    }
  } catch {
    // A missing or unreadable destination is safe to ignore.
  }
  return "/settings";
}
