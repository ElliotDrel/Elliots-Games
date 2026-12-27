"use client";

import { useCallback, useRef, useState } from "react";

/** Runs one async action at a time and keeps its error for display beside the control. */
export function useAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (job: () => Promise<unknown>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await job();
      return true;
    } catch (cause) {
      const message = (cause as { message?: unknown } | null)?.message;
      setError(
        typeof message === "string" && message
          ? message
          : "That didn’t work. Check your connection and try again.",
      );
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}
