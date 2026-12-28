"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { type Game, gameNames } from "@/lib/hub/model";
import { configured } from "@/lib/hub/bridge";
import { rememberPage } from "@/lib/hub/return";
import { useHub } from "@/lib/hub/useHub";
import { matchLink } from "./links";
import "./bar.css";

// Both strips sit in the page flow, so they never cover a game's own controls.
// bar.css removes them during a live round.
function Bar({ game, children }: { game: Game; children: ReactNode }) {
  const { ready, lastSaved, issue, resultNotice, userId } = useHub();
  return (
    <>
      <nav className="game-bar" data-game={game} aria-label="Elliot’s games">
        <a href="/">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 11.5 12 4l8 7.5M6.5 10v9.5h11V10" />
          </svg>
          All games
        </a>
        <span role="status">
          {lastSaved && (
            <a className="game-bar-result" href={matchLink(lastSaved)}>
              See results
            </a>
          )}
        </span>
        {/* Wait for the saved account, so signed-in players never see this flash by. */}
        {configured && ready && !userId && (
          <a href="/settings" onClick={rememberPage}>
            Sign in
          </a>
        )}
      </nav>
      {/* Shown even after a saved game: a later save can fail while the last result is still linked. */}
      {issue && (
        <p className="game-after game-alert" data-game={game} role="alert">
          {issue}
        </p>
      )}
      {children}
      {lastSaved && (
        <aside className="game-after" data-game={game} aria-label="Last game">
          <p>
            {gameNames[game]} saved. Step through it
            {issue || resultNotice || !(configured || userId) ? "." : ", or invite your group."}
            {resultNotice && ` ${resultNotice}`}
          </p>
          <a className="game-bar-result" href={matchLink(lastSaved)}>
            See results
          </a>
        </aside>
      )}
    </>
  );
}

export default function GameBar({ children }: { children: ReactNode }) {
  const slug = usePathname().split("/")[1] ?? "";
  if (!Object.hasOwn(gameNames, slug)) return children;
  return <Bar game={slug as Game}>{children}</Bar>;
}
