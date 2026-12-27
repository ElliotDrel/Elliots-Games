"use client";

import { useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { configured, createGroup, joinGroup } from "@/lib/hub/bridge";
import { rememberPage } from "@/lib/hub/return";
import { useHub } from "@/lib/hub/useHub";
import { listed } from "./format";
import GroupPage from "./GroupPage";
import { groupLink } from "./links";
import SignIn from "./SignIn";
import { useAction } from "./useAction";

const split = (text: string) =>
  text
    .split(/[,\n]/)
    .map((n) => n.trim())
    .filter(Boolean);

function Create() {
  const [name, setName] = useState("");
  const [names, setNames] = useState<{ id: number; name: string }[]>([]);
  const [draft, setDraft] = useState("");
  const { busy, error, run } = useAction();
  function add() {
    const added = split(draft);
    if (!added.length) return;
    setNames((old) => {
      const next = Math.max(0, ...old.map((n) => n.id)) + 1;
      return [...old, ...added.map((n, i) => ({ id: next + i, name: n }))];
    });
    setDraft("");
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const id = await createGroup(name, [...names.map((n) => n.name), ...split(draft)]);
      window.history.pushState(null, "", groupLink(id));
    });
  }
  return (
    <form className="hub-panel hub-create" onSubmit={submit}>
      <h2>Start a group</h2>
      <p>Add the people you play with once, then use the same group in every game.</p>
      <label>
        Group name
        <input
          required
          maxLength={100}
          autoComplete="off"
          placeholder="Friday night"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label htmlFor="hub-names">Who’s in it?</label>
      <div className="hub-inline">
        <input
          id="hub-names"
          autoComplete="off"
          placeholder="Maya, Theo, Sam"
          enterKeyHint="enter"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing || !draft.trim()) return;
            event.preventDefault();
            add();
          }}
        />
        <button type="button" className="hub-btn" data-quiet onClick={add}>
          Add
        </button>
      </div>
      {names.length > 0 && (
        <ul className="hub-names" aria-label="People to add">
          {names.map((n) => (
            <li key={n.id}>
              {n.name}
              <button
                type="button"
                aria-label={`Remove ${n.name}`}
                onClick={() => setNames((old) => old.filter((o) => o.id !== n.id))}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m7 7 10 10M17 7 7 17" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="submit" className="hub-btn" disabled={busy}>
        {busy ? "Creating…" : "Create group"}
      </button>
      {error && (
        <p className="hub-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function Join({ token }: { token: string }) {
  const { userId } = useHub();
  const { busy, error, run } = useAction();
  if (!userId)
    return (
      <>
        <h1>You’re invited to a group</h1>
        <SignIn
          title={configured ? "Sign in to join" : "Joining isn’t available right now"}
          why="Your invite will be waiting when you come back to this page."
        />
      </>
    );
  return (
    <>
      <h1>You’re invited to a group</h1>
      <section className="hub-panel">
        <p>
          You’ll see every game the group has played. Games you save to it will be visible to
          everyone in it.
        </p>
        <button
          type="button"
          className="hub-btn"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const id = await joinGroup(token);
              window.history.replaceState(null, "", groupLink(id));
            })
          }
        >
          {busy ? "Joining…" : "Join the group"}
        </button>
        {error && (
          <p className="hub-error" role="alert">
            {error}. Ask someone in the group for a new QR code if this keeps happening.
          </p>
        )}
        <a href="/groups">Not now</a>
      </section>
    </>
  );
}

export default function Groups() {
  const query = useSearchParams();
  const { groups, sessions, userId } = useHub();
  const token = query.get("invite");
  const id = query.get("group");
  const failed = query.get("error_description");
  const notice = failed && (
    <p className="hub-panel hub-issue" role="alert">
      Sign-in didn’t finish: {failed}. Try again, and open the link in the browser you started in.
    </p>
  );
  if (token)
    return (
      <>
        {notice}
        <Join token={token} />
      </>
    );
  if (id) {
    const group = groups.find((g) => g.id === id);
    if (group) return <GroupPage key={id} group={group} />;
    return (
      <>
        <h1>This group isn’t here</h1>
        <section className="hub-panel">
          <p>
            {userId
              ? "You may have left it, or it belongs to another account. Ask someone in the group for a new invite."
              : configured
                ? "It may be saved in your account or on another device."
                : "It isn’t saved on this device."}
          </p>
          <a
            className="hub-btn"
            onClick={rememberPage}
            href={userId || !configured ? "/groups" : "/settings"}
          >
            {userId || !configured ? "See your groups" : "Sign in"}
          </a>
        </section>
      </>
    );
  }
  return (
    <>
      <h1>{groups.length ? "Your groups" : "Bring your group"}</h1>
      {notice}
      {groups.length > 0 && (
        <ul className="hub-groups">
          {groups.map((g) => {
            const played = sessions.filter((s) => s.groupId === g.id).length;
            const names = g.players.map((p) => p.name);
            return (
              <li key={g.id}>
                <a href={groupLink(g.id)}>
                  <b>{g.name}</b>
                  <span>
                    {names.length > 4
                      ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`
                      : listed(names) || "No players yet"}
                  </span>
                  <small>
                    {played
                      ? `${played} ${played === 1 ? "game" : "games"} played`
                      : "No games yet"}
                  </small>
                </a>
              </li>
            );
          })}
        </ul>
      )}
      <Create />
      {!userId && configured && (
        <p className="hub-aside">
          Have a group already?{" "}
          <a href="/settings" onClick={rememberPage}>
            Sign in
          </a>{" "}
          to see it here.
        </p>
      )}
    </>
  );
}
