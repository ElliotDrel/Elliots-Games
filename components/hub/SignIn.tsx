"use client";

import { useId, useState } from "react";
import { configured, emailEnabled, googleEnabled, signIn } from "@/lib/hub/bridge";
import { useAction } from "./useAction";

export default function SignIn({ title = "Sign in", why }: { title?: string; why?: string }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  const { busy, error, run } = useAction();
  if (!configured || (!googleEnabled && !emailEnabled))
    return (
      <section className="hub-panel">
        <h2>{title}</h2>
        <p>
          Sign-in isn’t available right now. You can still play as a guest. Your groups and history
          stay on this device, and sharing with others isn’t available.
        </p>
        <a href="/privacy">Privacy</a>
      </section>
    );
  return (
    <section className="hub-panel hub-signin">
      <h2>{title}</h2>
      {why && <p>{why}</p>}
      <p>
        <strong>Signing in syncs everything saved in this browser.</strong> All your guest groups and
        finished games move into your account automatically, and so does everything you play next.
      </p>
      <a href="/privacy">Privacy</a>
      {sent ? (
        <div role="status" className="hub-sent">
          <p>
            We sent a sign-in link to <strong>{sent}</strong>. Open it in this same browser.
          </p>
          <button type="button" className="hub-btn" data-quiet onClick={() => setSent("")}>
            Use a different email
          </button>
        </div>
      ) : (
        <>
          {googleEnabled && (
            <button
              type="button"
              className="hub-btn"
              disabled={busy}
              onClick={() => run(() => signIn())}
            >
              Continue with Google
            </button>
          )}
          {emailEnabled && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const to = email.trim();
                if (to) void run(() => signIn(to)).then((ok) => ok && setSent(to));
              }}
            >
              <label htmlFor={id}>
                {googleEnabled ? "Or get a sign-in link by email" : "Get a sign-in link by email"}
              </label>
              <div className="hub-inline">
                <input
                  id={id}
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <button type="submit" className="hub-btn" data-quiet disabled={busy}>
                  {busy ? "Sending…" : "Email me a link"}
                </button>
              </div>
            </form>
          )}
        </>
      )}
      {error && (
        <p className="hub-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
