"use client";

import { useId, useState } from "react";
import { configured, emailEnabled, googleEnabled, signIn } from "@/lib/hub/bridge";
import { useAction } from "./useAction";

// Google's own mark. Its branding rules don't allow recoloring or redrawing it.
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export default function SignIn({ title = "Sign in", why }: { title?: string; why?: string }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  // Kept here so "Use a different email" comes back with the field still open.
  const [byEmail, setByEmail] = useState(false);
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
  const emailForm = (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const to = email.trim();
        if (to) void run(() => signIn(to)).then((ok) => ok && setSent(to));
      }}
    >
      <label htmlFor={id}>Email address</label>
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
  );
  return (
    <section className="hub-panel hub-signin">
      <h2>{title}</h2>
      {why && <p>{why}</p>}
      <p>
        <strong>You choose which guest games to add.</strong> Your guest groups and finished games
        stay in this browser until you pick them after signing in. New games you finish while signed
        in sync automatically.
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
              className="hub-btn hub-google"
              disabled={busy}
              onClick={() => run(() => signIn())}
            >
              <GoogleLogo />
              Continue with Google
            </button>
          )}
          {emailEnabled &&
            (googleEnabled ? (
              <details
                className="hub-by-email"
                open={byEmail}
                onToggle={(event) => setByEmail(event.currentTarget.open)}
              >
                <summary>Sign in by email</summary>
                {emailForm}
              </details>
            ) : (
              emailForm
            ))}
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
