"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Controls, View } from "@/games/paircast/lib/types";
import status from "./status.module.css";

/** Off until this player turns it on. Nobody can turn it on for them. */
export function PactSwitch({ view, send, busy }: Pick<Controls, "view" | "send" | "busy">) {
  const about = useId();
  const { mine, players } = view.pact;
  const supported =
    typeof navigator !== "undefined" &&
    !!navigator.wakeLock &&
    typeof BroadcastChannel !== "undefined";
  if (!supported && !mine) return null;
  return (
    <div className="pact">
      <label className="setting">
        <span>Tell the room if I wander off</span>
        <input
          type="checkbox"
          // biome-ignore lint/a11y/useAriaPropsForRole: A native checkbox already exposes its checked state to role="switch"; aria-checked would only duplicate it.
          role="switch"
          aria-describedby={about}
          className="switch"
          checked={mine}
          disabled={busy}
          onChange={(event) => void send({ type: "pact", on: event.target.checked })}
        />
      </label>
      <p id={about} className="hint">
        Optional, and only for you. If Paircast is off your screen for 8 seconds during clues or
        guesses, everyone in the room briefly sees your name in a note, including on a room screen.
        It can’t tell why, so a call or a locked phone may count too. Alerts pause if your phone
        can’t keep the screen awake. Turn it off any time.
        {players > 0 && ` ${players === 1 ? "1 player is" : `${players} players are`} in.`}
      </p>
    </div>
  );
}

const showMs = 6000;

export function AwayNotice({ view, covered }: { view: View | null; covered: boolean }) {
  const [closed, setClosed] = useState<string[]>([]);
  const next = view?.away.find(({ id, at }) => !closed.includes(`${id}:${at}`));
  const key = next ? `${next.id}:${next.at}` : "";
  const expires = next?.expiresOnDevice;
  const display = useRef({ key: "", left: showMs });
  const name = view?.seats.find((seat) => seat.id === next?.id)?.name;

  useEffect(() => {
    if (!key) return;
    // An error hides the note. Only count visible time toward dismissal,
    // but never let an old note resurface after the room stops offering it.
    if (display.current.key !== key) display.current = { key, left: showMs };
    const clock = display.current;
    const start = performance.now();
    const remaining = expires === undefined ? Infinity : expires - Date.now();
    if (covered && !Number.isFinite(remaining)) return;
    const timer = setTimeout(
      () => setClosed((all) => [...all, key]),
      covered ? remaining : Math.min(remaining, clock.left),
    );
    return () => {
      clearTimeout(timer);
      if (!covered) clock.left -= performance.now() - start;
    };
  }, [key, covered, expires]);

  // The live region stays mounted so screen readers announce each new note.
  return (
    <div role="status">
      {name && !covered && (
        <div className={status.toast}>
          <p className={status.message}>
            {next?.id === view?.me
              ? "Your screen wandered off, so the room got a note."
              : `${name}’s screen wandered off. Save them a seat!`}
          </p>
          <button
            type="button"
            className={status.close}
            onClick={() => setClosed((all) => [...all, key])}
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
