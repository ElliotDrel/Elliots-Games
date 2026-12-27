"use client";

import { gameNames, type Game, type Group, type Result, standings } from "@/lib/hub/model";
import { day, outcome } from "./format";
import { matchLink } from "./links";
import Mark from "./Mark";

export function Matches({ sessions, groups }: { sessions: Result[]; groups?: Group[] }) {
  return (
    <ol className="hub-games">
      {sessions.map(({ id, groupId, data }) => (
        <li key={id}>
          <a href={matchLink(id)} data-game={data.game}>
            <Mark game={data.game} />
            <span>
              <b>{gameNames[data.game]}</b>
              <span>{outcome(data)}</span>
              <small>
                <time dateTime={new Date(data.endedAt).toISOString()}>{day(data.endedAt)}</time>
                {groups && ` with ${groups.find((g) => g.id === groupId)?.name ?? "no group"}`}
              </small>
            </span>
          </a>
        </li>
      ))}
    </ol>
  );
}

export function Standings({
  sessions,
  game,
  groups = [],
}: {
  sessions: Result[];
  game?: Game;
  groups?: Group[];
}) {
  // A player is counted once per group, so say which group when several are on screen.
  const mixed = new Set(sessions.map((s) => s.groupId)).size > 1;
  const rows = standings(sessions, game).map((r) => {
    const groupId = JSON.parse(r.id)[0] as string | null;
    return { ...r, group: groups.find((g) => g.id === groupId)?.name ?? "No group" };
  });
  const points = Boolean(
    game && sessions.some((s) => s.data.players.some((p) => p.score !== undefined)),
  );
  const best = Math.max(1, ...rows.map((r) => r.wins));
  return (
    <>
      <div className="hub-scroll">
        <table className="hub-table">
          <thead>
            <tr>
              <th scope="col">Player</th>
              <th scope="col">Played</th>
              <th scope="col">Won</th>
              {points && <th scope="col">Points</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} style={{ "--w": r.wins / best } as React.CSSProperties}>
                <th scope="row">
                  {r.name}
                  {mixed && <small> {r.group}</small>}
                </th>
                <td>{r.played}</td>
                <td>{r.scored ? `${r.wins} of ${r.scored}` : "–"}</td>
                {points && <td>{r.points}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hub-small">
        {mixed && "People are counted separately in each group. "}
        Won only counts games with a winner.
        {!game && " Choose one game to see points."}
      </p>
    </>
  );
}
