"use client";

import { createContext, useContext, useEffect, useRef } from "react";

export interface GameBarActions {
  /** Opens this game's instructions. */
  help?: () => void;
  /** Opens this game's settings. */
  settings?: () => void;
}

export const GameBarContext = createContext<(actions: GameBarActions | null) => void>(() => {});

/**
 * Points the site header's “How to play” and settings buttons at screens a game keeps in its own
 * state. Leave an action out while it isn't available. Mark a live round's root element with
 * `data-live-round` to hide the header.
 */
export function useGameBar({ help, settings }: GameBarActions) {
  const register = useContext(GameBarContext);
  const latest = useRef<GameBarActions>({});
  useEffect(() => {
    latest.current = { help, settings };
  });
  const hasHelp = !!help;
  const hasSettings = !!settings;
  useEffect(() => {
    register({
      help: hasHelp ? () => latest.current.help?.() : undefined,
      settings: hasSettings ? () => latest.current.settings?.() : undefined,
    });
    return () => register(null);
  }, [register, hasHelp, hasSettings]);
}
