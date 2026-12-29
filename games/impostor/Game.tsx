"use client";

import { useCallback, useRef, useState } from "react";
import { GameHelp } from "@/components/game-help/GameHelp";
import { useGameBar } from "@/components/hub/useGameBar";
import { unlockAudio, useWakeLock } from "./device";
import { deal, MAX, MIN, type Move, play } from "./engine";
import Home from "./Home";
import Play from "./Play";
import Rules from "./Rules";
import { useSession } from "./session";

export default function Game() {
  const { save, update, notice, offline } = useSession();
  const [playing, setPlaying] = useState(false);
  const [options, setOptions] = useState(false);
  const help = useRef<HTMLDialogElement>(null);
  const move = useCallback((next: Move) => update((s) => play(s, next)), [update]);
  const round = playing ? save?.round : null;
  const live = !!round && round.phase !== "result";
  useWakeLock(live);

  const menu = () => {
    setPlaying(false);
    window.scrollTo(0, 0);
  };
  useGameBar({
    help: () => {
      help.current?.showModal();
      // The browser focuses the button at the end, which would skip the rules.
      help.current?.scrollTo(0, 0);
    },
    settings:
      save && (!save.round || save.round.phase === "result")
        ? () => {
            setPlaying(false);
            setOptions(true);
            // The options are on the menu, which may not be on screen yet.
            setTimeout(() => document.getElementById("impostor-options")?.scrollIntoView(), 50);
          }
        : undefined,
  });

  const start = () => {
    update((s) => {
      const count = s.players.filter((p) => p.playing).length;
      const busy = s.round && s.round.phase !== "result";
      return busy || count < MIN || count > MAX ? s : deal(s);
    });
    setPlaying(true);
  };
  // Someone may have sat out since the last round.
  const again = () =>
    save && save.players.filter((p) => p.playing).length >= MIN ? start() : menu();

  return (
    <>
      {notice && (
        <p className="im-notice" role="alert">
          {notice === "damaged"
            ? "Your last save couldn’t be read, so this is a fresh start. A copy of it is still on this phone."
            : "This phone isn’t saving. Keep the page open or you’ll lose the round."}
        </p>
      )}
      {!save ? (
        <main className="im-page im-loading">
          <p role="status">Loading…</p>
        </main>
      ) : round ? (
        <Play save={save} round={round} move={move} again={again} menu={menu} />
      ) : (
        <Home
          save={save}
          update={update}
          offline={offline}
          start={start}
          resume={() => {
            if (save.round?.timer.endsAt != null) unlockAudio();
            setPlaying(true);
          }}
          options={options}
          onOptions={setOptions}
        />
      )}
      {!round && <GameHelp game="impostor" />}
      <dialog ref={help} className="im-dialog" aria-label="How to play">
        <Rules />
        <form method="dialog">
          <button type="submit" className="im-main">
            Got it
          </button>
        </form>
      </dialog>
    </>
  );
}
