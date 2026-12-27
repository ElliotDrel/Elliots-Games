"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getHub, serverHub, startHub, subscribe } from "./bridge";

export function useHub() {
  const hub = useSyncExternalStore(subscribe, getHub, serverHub);
  useEffect(() => {
    void startHub().catch(() => {});
  }, []);
  return hub;
}
