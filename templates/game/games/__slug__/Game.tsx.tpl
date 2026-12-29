"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useGameBar } from "@/components/hub/useGameBar";
import { prepareOffline } from "@/games/offline/prepare";
import { dismissResult, recordMatch, selectedPlayers } from "@/lib/hub/bridge";
import { storageKey } from "@/lib/hub/scope";
import definition from "./definition";
import styles from "./game.module.css";
import { remaining, restore, result, type Round, seats, start, take, tokens } from "./rules";

const key = storageKey(`games:local:${definition.game}`);

export default function Game({ help }: { help: ReactNode }) {
  const [players, setPlayers] = useState(seats([]));
  const [round, setRound] = useState<Round | null>(null);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);
  const [warning, setWarning] = useState("");
  const snapshot = useRef<string | null>(null);
  useGameBar({ help: () => document.getElementById("game-help")?.scrollIntoView() });

  useEffect(() => {
    let active = true;
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void prepareOffline(definition.game)
        .then(() => setOffline(true))
        .catch(() => {});
    }
    function reload() {
      try {
        snapshot.current = localStorage.getItem(key);
        const saved = snapshot.current === null ? null : restore(snapshot.current);
        setWarning(
          snapshot.current !== null && !saved
            ? "Couldn’t read this round. Starting a game replaces it."
            : "",
        );
        setRound(saved);
      } catch {
        setWarning("Storage is unavailable. Keep this tab open to finish the game.");
      }
    }
    function changed(event: StorageEvent) {
      if (event.storageArea === localStorage && (event.key === key || event.key === null)) reload();
    }
    window.addEventListener("storage", changed);
    reload();
    void selectedPlayers()
      .then((roster) => {
        if (active) setPlayers(seats(roster));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
      window.removeEventListener("storage", changed);
    };
  }, []);

  function play(next: Round) {
    if (next === round) return;
    try {
      if (localStorage.getItem(key) !== snapshot.current) {
        setWarning("Another tab changed this game. Reload to continue.");
        return;
      }
      const raw = JSON.stringify(next);
      localStorage.setItem(key, raw);
      snapshot.current = raw;
      setWarning("");
    } catch {
      setWarning("This round is in memory only. Keep this tab open.");
    }
    setRound(next);
    if (!next.moves.length) dismissResult();
    const match = result(next);
    // The hub keeps a retry copy under this match ID if a write fails.
    if (match) void recordMatch(match).catch(() => {});
  }

  const left = round ? remaining(round) : tokens;
  const live = round !== null && left > 0;
  const turn = round?.players[round.moves.length % 2];
  const winner = round?.players[(round.moves.length - 1) % 2];

  return (
    <>
      <main className={styles.table} data-live-round={live || undefined}>
        <h1>{definition.name}</h1>
        <div className={styles.tray} aria-hidden="true">
          {Array.from({ length: tokens }, (_, index) => index + 1).map((slot) => (
            <span key={slot} data-empty={slot > left || undefined} />
          ))}
        </div>
        {warning && <p role="alert">{warning}</p>}
        <p role="status">
          {live
            ? `${turn?.name} to play · ${left} left`
            : winner
              ? `${winner.name} wins!`
              : definition.tagline}
        </p>
        {!round ? (
          <>
            <p>
              {players[0].name} vs. {players[1].name}
            </p>
            <button type="button" disabled={!ready} onClick={() => play(start(players))}>
              Start game
            </button>
          </>
        ) : live ? (
          <div className={styles.actions}>
            <button type="button" onClick={() => play(take(round, 1))}>
              Take 1
            </button>
            <button type="button" disabled={left < 2} onClick={() => play(take(round, 2))}>
              Take 2
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => play(start([...round.players].reverse()))}>
            Play again
          </button>
        )}
        {!live && offline && <small>Ready to play offline</small>}
      </main>
      {!live && help}
    </>
  );
}
