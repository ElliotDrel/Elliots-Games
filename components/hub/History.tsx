"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { configured } from "@/lib/hub/bridge";
import { type Game, gameNames } from "@/lib/hub/model";
import { rememberPage } from "@/lib/hub/return";
import { useHub } from "@/lib/hub/useHub";
import { duration, games } from "./format";
import { Matches, Standings } from "./Matches";
import Replay from "./Replay";

const page = 30;

export default function History() {
  const query = useSearchParams();
  const { sessions, groups, userId } = useHub();
  const [shown, setShown] = useState(page);
  const match = query.get("match");
  if (match) {
    const result = sessions.find((s) => s.id === match);
    if (result) return <Replay key={match} result={result} />;
    return (
      <>
        <h1>This game isn’t here</h1>
        <section className="hub-panel">
          <p>
            {userId
              ? "It may belong to a group you’ve left, or it hasn’t finished syncing."
              : configured
                ? "It may be saved in your account or on another device."
                : "It isn’t saved on this device."}
          </p>
          <a
            className="hub-btn"
            onClick={rememberPage}
            href={userId || !configured ? "/history" : "/settings"}
          >
            {userId || !configured ? "See your history" : "Sign in"}
          </a>
        </section>
      </>
    );
  }
  const scope = query.get("group") ?? "";
  const group = groups.find((g) => g.id === scope);
  const wanted = query.get("game") ?? "";
  const game = Object.hasOwn(gameNames, wanted) ? (wanted as Game) : undefined;
  const player = query.get("player") ?? "";
  function filter(key: string, value: string) {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "group") next.delete("player");
    setShown(page);
    window.history.replaceState(null, "", next.size ? `/history?${next}` : "/history");
  }
  const scoped = sessions.filter((s) =>
    scope === "none" ? !s.groupId : group ? s.groupId === scope : true,
  );
  const names = [...new Set(scoped.flatMap((s) => s.data.players.map((p) => p.name)))].sort(
    (a, b) => a.localeCompare(b),
  );
  const found = scoped.filter(
    (s) =>
      (!game || s.data.game === game) && (!player || s.data.players.some((p) => p.name === player)),
  );
  const counts = games
    .map((g) => [g, found.filter((s) => s.data.game === g).length] as const)
    .sort((a, b) => b[1] - a[1]);
  const time = found.reduce((sum, s) => sum + s.data.endedAt - s.data.startedAt, 0);
  if (!sessions.length)
    return (
      <>
        <h1>History</h1>
        <section className="hub-panel">
          <h2>Nothing played yet</h2>
          <p>
            Finish a game and it shows up here, with every turn saved so you can step through it.
          </p>
          <a className="hub-btn" href="/">
            Pick a game
          </a>
        </section>
      </>
    );
  return (
    <>
      <h1>{group ? `${group.name} history` : scope === "none" ? "Your own games" : "History"}</h1>
      <form className="hub-panel hub-filters" onSubmit={(event) => event.preventDefault()}>
        <label>
          Show
          <select
            value={group || scope === "none" ? scope : ""}
            onChange={(e) => filter("group", e.target.value)}
          >
            <option value="">Everything</option>
            <option value="none">Games without a group</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Game
          <select value={game ?? ""} onChange={(e) => filter("game", e.target.value)}>
            <option value="">Any game</option>
            {games.map((g) => (
              <option key={g} value={g}>
                {gameNames[g]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Player
          <select value={player} onChange={(e) => filter("player", e.target.value)}>
            <option value="">Anyone</option>
            {player && !names.includes(player) && <option value={player}>{player}</option>}
            {names.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </form>
      {found.length ? (
        <div className="hub-cols">
          <section className="hub-panel hub-recent">
            <h2 role="status">
              {found.length} {found.length === 1 ? "game" : "games"}
            </h2>
            <Matches sessions={found.slice(0, shown)} groups={group ? undefined : groups} />
            {found.length > shown && (
              <button
                type="button"
                className="hub-btn"
                data-quiet
                onClick={() => setShown(shown + page)}
              >
                Show more
              </button>
            )}
          </section>
          <section className="hub-panel hub-standings">
            <h2>Stats</h2>
            <p>
              {duration(time)} at the table.
              {!game &&
                ` ${counts
                  .filter(([, n]) => n)
                  .map(([g, n]) => `${gameNames[g]} ${n}`)
                  .join(", ")}.`}
            </p>
            <Standings sessions={found} game={game} groups={groups} />
          </section>
        </div>
      ) : (
        <section className="hub-panel">
          <p role="status">No games match. Try a different game, player or group.</p>
          <button
            type="button"
            className="hub-btn"
            onClick={() => window.history.replaceState(null, "", "/history")}
          >
            Clear filters
          </button>
        </section>
      )}
    </>
  );
}
