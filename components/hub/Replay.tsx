"use client";

import { useEffect, useRef, useState } from "react";
import { assignGame, createGroup } from "@/lib/hub/bridge";
import { gameNames, type Result } from "@/lib/hub/model";
import { useHub } from "@/lib/hub/useHub";
import { clock, day, duration, elapsed, outcome, upper } from "./format";
import Invite from "./Invite";
import { groupLink, playLink } from "./links";
import Mark from "./Mark";
import { useAction } from "./useAction";

function Assign({ result }: { result: Result }) {
  const { groups } = useHub();
  const [target, setTarget] = useState(groups[0]?.id ?? "");
  const [name, setName] = useState("");
  // Keep a group made on a failed attempt, so retrying doesn't make a second one.
  const made = useRef("");
  const { busy, error, run } = useAction();
  const names = result.data.players.map((p) => p.name).filter((n) => n.trim());
  const create = (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          made.current ||= await createGroup(name, names);
          await assignGame(result.id, made.current);
        });
      }}
    >
      <label>
        New group name
        <input
          required
          maxLength={100}
          autoComplete="off"
          placeholder="Friday night"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <p className="hub-small">Starts with everyone from this game: {names.join(", ") || "no names yet"}.</p>
      <button type="submit" className="hub-btn" data-quiet={groups.length > 0 || undefined} disabled={busy}>
        Create group and add game
      </button>
    </form>
  );
  return (
    <section className="hub-panel hub-assign">
      <h2>Add this game to a group</h2>
      <p>
        Everyone in the group, now and later, can see the full replay. A game can’t be moved once it’s
        added.
      </p>
      {groups.length > 0 && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => assignGame(result.id, target));
          }}
        >
          <label htmlFor="hub-assign">Your groups</label>
          <div className="hub-inline">
            <select id="hub-assign" value={target} onChange={(event) => setTarget(event.target.value)}>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <button type="submit" className="hub-btn" disabled={busy}>
              Add game
            </button>
          </div>
        </form>
      )}
      {groups.length ? (
        <details>
          <summary>Make a new group instead</summary>
          {create}
        </details>
      ) : (
        create
      )}
      {error && (
        <p className="hub-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function Steps({ result }: { result: Result }) {
  const { events, startedAt } = result.data;
  const [at, setAt] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // Scroll only the list. scrollIntoView would also drag the page around.
    const box = list.current;
    const row = box?.children[at] as HTMLElement | undefined;
    if (box && row) box.scrollTop = row.offsetTop - box.clientHeight / 2 + row.clientHeight / 2;
  }, [at]);
  if (!events.length)
    return (
      <section className="hub-panel">
        <h2>Replay</h2>
        <p>This game didn’t save its turns.</p>
      </section>
    );
  const step = events[at];
  const last = events.length - 1;
  return (
    <section className="hub-panel hub-replay">
      <h2>Replay</h2>
      <div className="hub-step" aria-live="polite" aria-atomic="true">
        <small>
          Step {at + 1} of {events.length}, {elapsed(step.at - startedAt)} in
        </small>
        <b>{upper(step.label)}</b>
        {step.detail && <p>{step.detail}</p>}
      </div>
      <input
        type="range"
        aria-label="Replay step"
        aria-valuetext={`Step ${at + 1} of ${events.length}`}
        min={0}
        max={last}
        value={at}
        disabled={!last}
        onChange={(event) => setAt(Number(event.target.value))}
      />
      <div className="hub-steps-nav">
        {/* aria-disabled keeps keyboard focus on the button at either end */}
        <button
          type="button"
          className="hub-btn"
          data-quiet
          aria-disabled={at === 0}
          onClick={() => setAt((n) => Math.max(0, n - 1))}
        >
          Previous
        </button>
        <button
          type="button"
          className="hub-btn"
          aria-disabled={at === last}
          onClick={() => setAt((n) => Math.min(last, n + 1))}
        >
          Next
        </button>
      </div>
      <details>
        <summary>Every step</summary>
        <ol className="hub-track" ref={list}>
          {events.map((event, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a finished replay never changes
            <li key={i}>
              <button type="button" aria-current={i === at ? "step" : undefined} onClick={() => setAt(i)}>
                <time>{elapsed(event.at - startedAt)}</time>
                <span>{upper(event.label)}</span>
              </button>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}

export default function Replay({ result }: { result: Result }) {
  const { groups } = useHub();
  const { data, groupId } = result;
  const group = groups.find((g) => g.id === groupId);
  const scored = data.players.some((p) => p.score !== undefined);
  return (
    <>
      <div className="hub-headline" data-game={data.game}>
        <Mark game={data.game} />
        <div>
          <h1>{outcome(data)}</h1>
          <p>
            {gameNames[data.game]}, {day(data.endedAt)} at {clock(data.endedAt)}.{" "}
            {duration(data.endedAt - data.startedAt)}.
          </p>
        </div>
      </div>
      <div className="hub-cols">
        <Steps result={result} />
        <section className="hub-panel hub-result">
          <h2>Final result</h2>
          <ul>
            {[...data.players]
              .sort((a, b) => Number(b.won ?? 0) - Number(a.won ?? 0) || (b.score ?? 0) - (a.score ?? 0))
              .map((p, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: two players can share a name
                <li key={i} data-won={p.won || undefined}>
                  <b>{p.name}</b>
                  <span>
                    {[p.role && upper(p.role), p.team && p.team !== p.role && upper(p.team), p.won && "Won"]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                  {scored && <strong>{p.score ?? "–"}</strong>}
                </li>
              ))}
          </ul>
          <a className="hub-btn" href={playLink(data.game, group?.id)}>
            Play {gameNames[data.game]} again
          </a>
        </section>
        {group ? (
          <section className="hub-panel">
            <h2>Saved to {group.name}</h2>
            <p>
              <a href={groupLink(group.id)}>Open {group.name}</a>
            </p>
            <Invite group={group} />
          </section>
        ) : (
          !groupId && <Assign result={result} />
        )}
      </div>
    </>
  );
}
