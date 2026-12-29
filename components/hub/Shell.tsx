"use client";

import { type ReactNode, Suspense } from "react";
import { sync } from "@/lib/hub/bridge";
import { hasProgress } from "@/lib/hub/guest";
import { rememberPage } from "@/lib/hub/return";
import { useHub } from "@/lib/hub/useHub";
import GitHub from "./GitHub";
import { repository } from "./links";
import { useAction } from "./useAction";
import "./fonts.css";
import "./hub.css";
import "./themes.css";

type View = "groups" | "history" | "settings";
const links: [View, string][] = [
  ["groups", "Groups"],
  ["history", "History"],
  ["settings", "Account"],
];

function Body({ view, children }: { view: View; children: ReactNode }) {
  const hub = useHub();
  const retry = useAction();
  return (
    <>
      {hub.issue && (
        <div className="hub-panel hub-issue" role="alert">
          <p>{hub.issue}</p>
          {hub.ready ? (
            hub.userId && (
              <button
                type="button"
                className="hub-btn"
                disabled={retry.busy || hub.syncing}
                onClick={() => retry.run(sync)}
              >
                {retry.busy || hub.syncing ? "Syncing…" : "Sync again"}
              </button>
            )
          ) : (
            <button type="button" className="hub-btn" onClick={() => location.reload()}>
              Reload
            </button>
          )}
          {retry.error && retry.error !== hub.issue && <p>{retry.error}</p>}
        </div>
      )}
      {view !== "settings" && hub.userId && hasProgress(hub.guest) && (
        <p>
          Some guest games in this browser aren’t in your account.{" "}
          <a href="/settings" onClick={rememberPage}>
            Choose what to add
          </a>
        </p>
      )}
      {hub.ready
        ? children
        : !hub.issue && (
            <p className="hub-loading" role="status">
              Loading your games…
            </p>
          )}
    </>
  );
}

/** The site header. Leave out `view` on the homepage. */
export function Top({ view }: { view?: View | "games" }) {
  return (
    <header className="hub-top">
      <a className="hub-home" href="/" aria-current={view ? undefined : "page"}>
        Elliot’s games
      </a>
      <nav aria-label="Main">
        {links.map(([key, label]) => (
          <a
            key={key}
            href={`/${key}`}
            onClick={key === "settings" ? rememberPage : undefined}
            aria-current={key === view ? "page" : undefined}
          >
            {label}
          </a>
        ))}
        <a className="hub-source" href={repository} aria-label="Source code on GitHub" title="Source code on GitHub">
          <GitHub />
        </a>
      </nav>
    </header>
  );
}

export default function Shell({ view, children }: { view: View; children: ReactNode }) {
  return (
    <div className="hub" data-view={view}>
      <Top view={view} />
      <main className="hub-main">
        <Body view={view}>
          <Suspense fallback={<p className="hub-loading">Loading your games…</p>}>
            {children}
          </Suspense>
        </Body>
      </main>
    </div>
  );
}
