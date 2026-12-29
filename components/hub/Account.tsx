"use client";

import { configured, signOut, sync } from "@/lib/hub/bridge";
import { useHub } from "@/lib/hub/useHub";
import GuestProgress from "./GuestProgress";
import SignIn from "./SignIn";
import { useAction } from "./useAction";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function Account() {
  const hub = useHub();
  const syncing = useAction();
  const leaving = useAction();
  const saved = `${count(hub.groups.length, "group")} and ${count(hub.sessions.length, "finished game")}`;
  if (!hub.userId)
    return (
      <>
        <h1>Account</h1>
        <section className="hub-panel">
          <h2>You’re playing as a guest</h2>
          <p>
            {configured
              ? `${saved} saved in this browser. Everyone who plays here without signing in shares this guest profile. You can keep playing without an account. Sign in to share a group or use another device.`
              : `${saved} saved on this device. Sharing groups and using another device aren’t available right now.`}
          </p>
          {!configured && <a href="/privacy">Privacy</a>}
        </section>
        {configured && <SignIn />}
      </>
    );
  return (
    <>
      <h1>Account</h1>
      <GuestProgress key={hub.userId} user={hub.userId} />
      <section className="hub-panel">
        <h2>Signed in</h2>
        <p className="hub-email">{hub.email}</p>
        <p role="status">
          {hub.syncing
            ? "Syncing…"
            : hub.pending
              ? `${count(hub.pending, "change")} waiting to sync. They’re safe in this browser.`
              : `${saved}, all synced.`}
        </p>
        <p>Everything you save while signed in syncs automatically.</p>
        <button
          type="button"
          className="hub-btn"
          disabled={syncing.busy || hub.syncing}
          onClick={() => syncing.run(sync)}
        >
          {syncing.busy || hub.syncing ? "Syncing…" : "Sync now"}
        </button>
        {syncing.error && syncing.error !== hub.issue && (
          <p className="hub-error" role="alert">
            {syncing.error}
          </p>
        )}
      </section>
      <section className="hub-panel">
        <h2>Sign out</h2>
        <p>
          This browser goes back to its guest library. Your account’s groups and games return when
          you sign in again.
          {hub.pending > 0 &&
            " Changes that haven’t synced stay in this browser until you do."}
        </p>
        <button type="button" className="hub-btn" data-quiet disabled={leaving.busy} onClick={() => leaving.run(signOut)}>
          Sign out
        </button>
        {leaving.error && (
          <p className="hub-error" role="alert">
            {leaving.error}
          </p>
        )}
      </section>
    </>
  );
}
