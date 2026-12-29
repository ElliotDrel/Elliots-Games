"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { type Game, gameNames } from "@/lib/hub/model";
import { configured } from "@/lib/hub/bridge";
import { rememberPage } from "@/lib/hub/return";
import { keepGroup } from "@/lib/hub/scope";
import { useHub } from "@/lib/hub/useHub";
import { learnLink, matchLink } from "./links";
import { type GameBarActions, GameBarContext } from "./useGameBar";
import "./bar.css";

const icons = {
  help: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M9.2 9.3a2.8 2.8 0 1 1 4 2.6q-1.2.6-1.2 2.1M12 17v.3" />
    </>
  ),
  settings: (
    <>
      <path d="M3 7h3.4M11.6 7H21M3 17h9.4M17.6 17H21" />
      <circle cx="9" cy="7" r="2.6" />
      <circle cx="15" cy="17" r="2.6" />
    </>
  ),
  account: (
    <>
      <circle cx="12" cy="8" r="4.2" />
      <path d="M4 20.5q1.2-6 8-6t8 6" />
    </>
  ),
};

/** An icon in the bar: a button when the game opens the screen itself, otherwise a link. */
function Tool({
  icon,
  label,
  open,
  href,
}: {
  icon: keyof typeof icons;
  label: string;
  open?: () => void;
  href?: string;
}) {
  const picture = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {icons[icon]}
    </svg>
  );
  if (open)
    return (
      <button type="button" className="game-bar-tool" aria-label={label} title={label} onClick={open}>
        {picture}
      </button>
    );
  return (
    <a
      className="game-bar-tool"
      aria-label={label}
      title={label}
      href={href}
      // A group travels in the query, and Mafia's saves depend on it.
      onClick={(event) => {
        if (href?.startsWith("/mafia/")) event.currentTarget.href = keepGroup(href);
      }}
    >
      {picture}
    </a>
  );
}

// Both strips sit in the page flow, so they never cover a game's own controls.
// bar.css removes them during a live round.
function Bar({ game, children }: { game: Game; children: ReactNode }) {
  const { ready, lastSaved, issue, resultNotice, userId } = useHub();
  const [actions, register] = useState<GameBarActions | null>(null);
  const name = gameNames[game];
  // Mafia's screens have addresses of their own, and they work offline.
  const mafia = game === "mafia";
  return (
    <GameBarContext value={register}>
      <nav className="game-bar" data-game={game} aria-label="Elliot’s games">
        <a className="game-bar-home" href="/" aria-label={`Elliot’s games ${name}, see all games`}>
          <svg viewBox="6 6 52 52" aria-hidden="true">
            <rect x="13" y="10" width="42" height="15" rx="2.5" fill="#d63822" transform="rotate(-4 34 17)" />
            <rect x="8" y="26" width="44" height="14" rx="2.5" fill="#3d4696" />
            <rect x="12" y="40" width="42" height="14" rx="2.5" fill="#ffc22e" />
          </svg>
          <span>
            Elliot’s games
            <b>{name}</b>
          </span>
        </a>
        <span className="game-bar-status" role="status">
          {lastSaved && (
            <a className="game-bar-result" href={matchLink(lastSaved)}>
              See results
            </a>
          )}
        </span>
        <Tool
          icon="help"
          label={`How to play ${name}`}
          open={actions?.help}
          href={mafia ? "/mafia/how-to-play" : learnLink(game)}
        />
        {(actions?.settings || mafia) && (
          <Tool
            icon="settings"
            label={`${name} settings`}
            open={actions?.settings}
            href="/mafia/settings"
          />
        )}
        {/* Wait for the saved account, so signed-in players never see Sign in flash by. */}
        {ready &&
          (configured && !userId ? (
            <a className="game-bar-sign-in" href="/settings" onClick={rememberPage}>
              Sign in
            </a>
          ) : (
            <Tool icon="account" label="Account" href="/settings" />
          ))}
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
            {name} saved. Step through it
            {issue || resultNotice || !(configured || userId) ? "." : ", or invite your group."}
            {resultNotice && ` ${resultNotice}`}
          </p>
          <a className="game-bar-result" href={matchLink(lastSaved)}>
            See results
          </a>
        </aside>
      )}
    </GameBarContext>
  );
}

export default function GameBar({ children }: { children: ReactNode }) {
  const slug = usePathname().split("/")[1] ?? "";
  if (!Object.hasOwn(gameNames, slug)) return children;
  return <Bar game={slug as Game}>{children}</Bar>;
}
