"use client";

import { type ReactNode, useState } from "react";
import { addPlayer, approve, claim, configured, removeMember } from "@/lib/hub/bridge";
import { type Group, gameNames } from "@/lib/hub/model";
import { useHub } from "@/lib/hub/useHub";
import { games } from "./format";
import Invite from "./Invite";
import { playLink } from "./links";
import Mark from "./Mark";
import { Matches, Standings } from "./Matches";
import { useAction } from "./useAction";

/** Tells members apart before their names are confirmed. It is not a secret and shows no email. */
const code = (userId: string) => userId.slice(0, 6).toUpperCase();

/** Swaps to a yes/no in place, so nothing important happens on one tap. */
function Confirm({
  label,
  question,
  yes,
  busy,
  onYes,
  quiet = true,
  describedBy,
}: {
  label: string;
  question: ReactNode;
  yes: string;
  busy: boolean;
  onYes: () => Promise<unknown>;
  quiet?: boolean;
  describedBy?: string;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button
        type="button"
        className="hub-btn"
        data-quiet={quiet || undefined}
        data-small
        aria-describedby={describedBy}
        onClick={() => setAsking(true)}
      >
        {label}
      </button>
    );
  return (
    <fieldset className="hub-confirm" aria-label={label}>
      <p>{question}</p>
      <div>
        <button
          type="button"
          className="hub-btn"
          data-small
          disabled={busy}
          onClick={() => void onYes().then(() => setAsking(false))}
        >
          {yes}
        </button>
        {/* biome-ignore lint/a11y/noAutofocus: focus follows the button this replaced, on the safe choice */}
        <button type="button" className="hub-btn" data-quiet data-small autoFocus onClick={() => setAsking(false)}>
          Cancel
        </button>
      </div>
    </fieldset>
  );
}

function People({ group }: { group: Group }) {
  const { userId } = useHub();
  const [name, setName] = useState("");
  const { busy, error, run } = useAction();
  const member = Boolean(userId && group.members.includes(userId));
  const mine = group.players.find((p) => userId && p.userId === userId);
  const asked = group.claims.find((c) => c.userId === userId);
  const alone = group.members.length < 2;
  return (
    <section className="hub-panel hub-people">
      <h2>Who’s playing</h2>
      {member && !mine && !asked && group.players.some((p) => !p.userId) && (
        <p>Find your name and choose “This is me” to connect it to your account.</p>
      )}
      {asked && userId && (
        <p role="status">
          Your account code is <b>{code(userId)}</b>.{" "}
          {alone
            ? "Someone else has to confirm your name. Invite a friend so they can."
            : "Ask someone else in the group to open this page, check your code and confirm your name."}
        </p>
      )}
      <ul>
        {group.players.map((p) => {
          const claims = p.userId ? [] : group.claims.filter((c) => c.playerId === p.id);
          return (
            <li key={p.id}>
              <b>{p.name}</b>
              <span>
                {p.id === mine?.id
                  ? "You"
                  : p.userId
                    ? "Has an account"
                    : asked?.playerId === p.id
                      ? "Waiting for confirmation"
                      : "Guest"}
              </span>
              {member && !mine && !p.userId && asked?.playerId !== p.id && (
                <Confirm
                  label="This is me"
                  question={`Connect ${p.name} to your account? Someone else in the group has to confirm it.`}
                  yes={`I’m ${p.name}`}
                  busy={busy}
                  onYes={() => run(() => claim(group.id, p.id))}
                />
              )}
              {claims
                .filter((c) => c.userId !== userId)
                .map((c) => (
                  <div className="hub-claim" key={c.userId}>
                    <span id={`claim-${p.id}-${c.userId}`}>
                      Account code <b>{code(c.userId)}</b>
                    </span>
                    <Confirm
                      label={`Confirm who ${p.name} is`}
                      question={
                        <>
                          Does {p.name}’s phone show code <b>{code(c.userId)}</b>? Confirm only if it
                          matches, because this can’t be undone.
                        </>
                      }
                      yes={`Yes, that’s ${p.name}`}
                      quiet={false}
                      describedBy={`claim-${p.id}-${c.userId}`}
                      busy={busy}
                      onYes={() => run(() => approve(group.id, p.id, c.userId))}
                    />
                  </div>
                ))}
            </li>
          );
        })}
      </ul>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(() => addPlayer(group.id, name)).then((ok) => ok && setName(""));
        }}
      >
        <label htmlFor="hub-guest">Add someone</label>
        <div className="hub-inline">
          <input
            id="hub-guest"
            required
            maxLength={100}
            autoComplete="off"
            placeholder="Their name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <button type="submit" className="hub-btn" data-quiet disabled={busy}>
            Add
          </button>
        </div>
      </form>
      {error && (
        <p className="hub-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function Members({ group }: { group: Group }) {
  const { userId } = useHub();
  const { busy, error, run } = useAction();
  if (!userId || group.members.length < 2) return null;
  let unnamed = 0;
  return (
    <details className="hub-panel hub-members">
      <summary>{group.members.length} people have access</summary>
      <p>Everyone here can invite, add and remove people. There’s no owner.</p>
      <p>Not sure who someone is? Compare the account code here with the one on their phone.</p>
      <ul>
        {group.members.map((id) => {
          const name = group.players.find((p) => p.userId === id)?.name;
          const me = id === userId;
          const label = me
            ? name
              ? `${name} (you)`
              : "You"
            : (name ?? `Member ${++unnamed}, name not confirmed`);
          return (
            <li key={id}>
              <span>
                <b>{label}</b> <small>Account code {code(id)}</small>
              </span>
              <Confirm
                label={me ? "Leave group" : "Remove"}
                question={
                  me
                    ? `Leave ${group.name}? You’ll lose access to its history. Its open invites will stop working.`
                    : `Remove ${label} (code ${code(id)}) from ${group.name}? Past games stay. Open invites will stop working.`
                }
                yes={me ? "Leave group" : "Remove"}
                busy={busy}
                onYes={() =>
                  run(async () => {
                    await removeMember(group.id, id);
                    if (me) location.replace("/groups");
                  })
                }
              />
            </li>
          );
        })}
      </ul>
      {error && (
        <p className="hub-error" role="alert">
          {error}
        </p>
      )}
    </details>
  );
}

export default function GroupPage({ group }: { group: Group }) {
  const { sessions: all, userId } = useHub();
  const sessions = all.filter((s) => s.groupId === group.id);
  return (
    <>
      <h1>{group.name}</h1>
      <div className="hub-cols">
        <section className="hub-panel hub-play">
          <h2>Play together</h2>
          <ul className="hub-tiles">
            {games.map((g) => (
              <li key={g}>
                <a href={playLink(g, group.id)} data-game={g}>
                  <Mark game={g} />
                  <b>{gameNames[g]}</b>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <People group={group} />
        <section className="hub-panel hub-recent">
          <h2>Games you’ve played</h2>
          {sessions.length ? (
            <>
              <Matches sessions={sessions.slice(0, 6)} />
              <a href={`/history?group=${encodeURIComponent(group.id)}`}>
                See all {sessions.length > 6 && sessions.length} games and stats
              </a>
            </>
          ) : (
            <p>Pick a game above. When it ends, the result shows up here.</p>
          )}
        </section>
        {sessions.length > 0 && (
          <section className="hub-panel hub-standings">
            <h2>Wins so far</h2>
            <Standings sessions={sessions} />
          </section>
        )}
        {(configured || userId) && (
          <section className="hub-panel">
            <h2>Invite people</h2>
            <Invite group={group} />
          </section>
        )}
        <Members group={group} />
      </div>
    </>
  );
}
