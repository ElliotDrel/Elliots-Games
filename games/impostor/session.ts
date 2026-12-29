import { useCallback, useEffect, useRef, useState } from "react";
import { prepareOffline } from "@/games/offline/prepare";
import { recordMatch, selectedPlayers } from "@/lib/hub/bridge";
import { completedMatch, fresh, mergeRoster, type Save } from "./engine";
import { KEY, load } from "./storage";

export type Edit = (save: Save) => Save;

export function useSession() {
  const [save, setSave] = useState<Save | null>(null);
  const [notice, setNotice] = useState<"damaged" | "unsaved" | null>(null);
  const [offline, setOffline] = useState(false);
  const current = useRef<Save | null>(null);
  const stored = useRef<string | null>(null);

  const show = useCallback((next: Save) => {
    current.current = next;
    setSave(next);
  }, []);

  /** Takes the stored game as the truth. Returns true if another tab had moved it on. */
  const pull = useCallback(() => {
    try {
      if (current.current && localStorage.getItem(KEY) === stored.current) return false;
      const { save: found, raw, damaged } = load();
      stored.current = raw;
      setNotice(damaged ? "damaged" : null);
      show(found);
      return true;
    } catch {
      // Storage is blocked or full. Keep playing from memory and never replace what's there.
      if (!current.current) show(fresh());
      setNotice("unsaved");
      return false;
    }
  }, [show]);

  const update = useCallback(
    (edit: Edit) => {
      // A move made on an old copy is dropped, so two tabs can't both count a vote.
      if (pull() || !current.current) return;
      const before = current.current;
      const next = edit(before);
      if (next === before) return;
      show(next);
      try {
        const json = JSON.stringify(next);
        localStorage.setItem(KEY, json);
        stored.current = json;
        setNotice(null);
      } catch {
        setNotice("unsaved");
      }
      const match = next.round && next.round !== before.round && completedMatch(next.round);
      // The bridge keeps a failed result and retries it later.
      if (match) void recordMatch(match).catch(() => {});
    },
    [pull, show],
  );

  useEffect(() => {
    let gone = false;
    const changed = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) pull();
    };
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", pull);
    void Promise.resolve().then(async () => {
      if (gone) return;
      pull();
      try {
        const roster = await selectedPlayers();
        if (!gone && roster.length) update((s) => mergeRoster(s, roster));
      } catch {
        // Local play works without the hub.
      }
    });
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      void prepareOffline("impostor").then(
        () => !gone && setOffline(true),
        () => {},
      );
    return () => {
      gone = true;
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", pull);
    };
  }, [pull, update]);

  return { save, update, notice, offline };
}
