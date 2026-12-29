"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { addGuestProgress } from "@/lib/hub/bridge";
import { hasProgress } from "@/lib/hub/guest";
import { gameNames, results } from "@/lib/hub/model";
import { continuePath } from "@/lib/hub/return";
import { useHub } from "@/lib/hub/useHub";
import { day, listed, outcome } from "./format";
import { useAction } from "./useAction";

/** Lets a signed-in player pick guest progress to keep. Nothing is selected for them. */
export default function GuestProgress({ user }: { user: string }) {
  const { guest } = useHub();
  const next = continuePath(useSearchParams().get("next"));
  const [picked, setPicked] = useState<string[]>([]);
  const [added, setAdded] = useState(false);
  const { busy, error, run } = useAction();
  const playing = next && new URL(next, location.origin).searchParams.get("group");
  const groups = [...guest.groups].sort(
    (a, b) => Number(b.id === playing) - Number(a.id === playing),
  );
  const sessions = results(guest.sessions, guest.groups);
  const games = sessions.filter((s) => !guest.groups.some((g) => g.id === s.groupId));
  const ids = [...groups, ...games].map((item) => item.id);
  const chosen = ids.filter((id) => picked.includes(id));
  const toggle = (id: string) =>
    setPicked((old) => (old.includes(id) ? old.filter((o) => o !== id) : [...old, id]));
  if (!hasProgress(guest)) {
    if (!added && !next) return null;
    return (
      <section className="hub-panel">
        {added && <p role="status">Added to your account.</p>}
        {next && (
          <a className="hub-btn" href={next}>
            Continue
          </a>
        )}
      </section>
    );
  }
  return (
    <section className="hub-panel">
      <h2>Add guest games to your account?</h2>
      <p>
        Pick only what’s yours. What you add moves out of this browser’s guest library. The rest
        stays here for guests.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(() =>
            addGuestProgress(user, {
              groups: groups.filter((g) => chosen.includes(g.id)).map((g) => g.id),
              games: games.filter((g) => chosen.includes(g.id)).map((g) => g.id),
            }),
          ).then((ok) => {
            if (!ok) return;
            setPicked([]);
            setAdded(true);
            if (next) location.assign(next);
          });
        }}
      >
        <div>
          {groups.map((g) => {
            const played = sessions.filter((s) => s.groupId === g.id).length;
            return (
              <label key={g.id} className="hub-pick">
                <input
                  type="checkbox"
                  checked={chosen.includes(g.id)}
                  disabled={busy}
                  onChange={() => toggle(g.id)}
                />
                <span>
                  {g.name}
                  <small>
                    {listed(g.players.map((p) => p.name)) || "No players yet"}.{" "}
                    {played
                      ? `Includes ${played} finished ${played === 1 ? "game" : "games"}.`
                      : "No finished games."}
                    {g.id === playing &&
                      " You were just using this group. Without it, your next result saves outside the group."}
                  </small>
                </span>
              </label>
            );
          })}
          {games.map(({ id, data }) => (
            <label key={id} className="hub-pick">
              <input
                type="checkbox"
                checked={chosen.includes(id)}
                disabled={busy}
                onChange={() => toggle(id)}
              />
              <span>
                {gameNames[data.game]}
                <small>
                  {outcome(data)}, {day(data.endedAt)}
                </small>
              </span>
            </label>
          ))}
        </div>
        <div className="hub-actions">
          <button type="submit" className="hub-btn" disabled={busy || !chosen.length}>
            {busy ? "Adding…" : "Add selected"}
          </button>
          {ids.length > 1 && (
            <button
              type="button"
              className="hub-btn"
              data-quiet
              disabled={busy}
              onClick={() => setPicked(chosen.length === ids.length ? [] : ids)}
            >
              {chosen.length === ids.length ? "Clear all" : "Select all"}
            </button>
          )}
          {next && (
            <a className="hub-btn" data-quiet href={next}>
              Not now
            </a>
          )}
        </div>
      </form>
      {added && <p role="status">Added to your account.</p>}
      {error && (
        <p className="hub-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
