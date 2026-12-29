import type { View } from "./types";

export const graceMs = 8_000;
// After this long an unsent report is old news, so it is dropped.
export const staleMs = 5 * 60_000;
// On return, give another tab's queued message a moment to arrive first.
const settleMs = 300;

/** The only time a phone may report itself. Everything else is off limits. */
export function watching(room: View | null, connected: boolean) {
  if (!room || !connected || !room.pact.mine) return false;
  const role = room.seats.find((seat) => seat.id === room.me)?.role;
  return (
    (room.phase === "clues" || room.phase === "picks") &&
    (role === "operator" || role === "player")
  );
}

/**
 * Report once when this page has certainly been hidden past the grace period.
 *
 * Only this phone's own visibility events count. A lost connection, a closed
 * tab or a reload never reports. If the browser suspends the page, the check
 * runs when the player returns. Any doubt cancels the report:
 * - no wake lock, because the screen may just have timed out
 * - the same seat is open and visible in another tab
 * - the clock ran backwards or the absence is too old
 */
export function watchFocus(roomId: string, seatId: string, report: () => void) {
  // Without these the page can't rule out an idle lock or a second tab.
  if (!navigator.wakeLock || typeof BroadcastChannel === "undefined")
    return () => {};
  const tabs = new BroadcastChannel(`paircast:focus:${roomId}:${seatId}`);
  let active = true;
  let awake = false;
  let unloading = false;
  let hiddenAt: number | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lock: WakeLockSentinel | undefined;

  function cancel() {
    clearTimeout(timer);
    hiddenAt = null;
  }

  function finish(endedAt = Date.now()) {
    if (hiddenAt === null) return;
    const gone = endedAt - hiddenAt;
    cancel();
    // Timers and the wall clock can disagree by a few milliseconds.
    if (gone >= graceMs - 50 && gone <= staleMs) report();
  }

  async function keepAwake() {
    try {
      const next = await navigator.wakeLock.request("screen");
      if (!active || document.hidden) return void next.release();
      lock = next;
      awake = true;
      next.addEventListener("release", () => {
        // Hiding the page releases the lock too. Only a release while the
        // page is visible, such as low battery, means the screen may sleep.
        if (lock === next && !document.hidden) awake = false;
      });
    } catch {
      awake = false;
    }
  }

  function changed() {
    if (document.hidden) {
      const certain = awake && !unloading;
      awake = false;
      cancel();
      if (!certain) return;
      hiddenAt = Date.now();
      timer = setTimeout(finish, graceMs);
      tabs.postMessage("anyone?");
      return;
    }
    tabs.postMessage("here");
    if (hiddenAt !== null) {
      clearTimeout(timer);
      // Judge the absence by when it ended, not by when the settle timer runs.
      const returnedAt = Date.now();
      if (returnedAt - hiddenAt < graceMs) cancel();
      else timer = setTimeout(() => finish(returnedAt), settleMs);
    }
    void keepAwake();
  }

  tabs.onmessage = ({ data }) => {
    if (data === "here") cancel();
    else if (!document.hidden) tabs.postMessage("here");
  };
  const unload = () => {
    unloading = true;
    cancel();
  };
  const show = () => {
    unloading = false;
  };
  document.addEventListener("visibilitychange", changed);
  window.addEventListener("pagehide", unload);
  window.addEventListener("pageshow", show);
  if (!document.hidden) {
    tabs.postMessage("here");
    void keepAwake();
  }

  return () => {
    active = false;
    cancel();
    tabs.close();
    document.removeEventListener("visibilitychange", changed);
    window.removeEventListener("pagehide", unload);
    window.removeEventListener("pageshow", show);
    void lock?.release().catch(() => {});
  };
}
