"use client";

import { type FormEvent, useRef } from "react";
import { learnLink, playLink } from "@/components/hub/links";
import styles from "./box-stack.module.css";
import Crew from "./Crew";
import { catalog } from "./games";
import LidArt from "./LidArt";
import Machine from "./Machine";
import MakeYourOwn from "./MakeYourOwn";
import { useDirectory } from "./useDirectory";

export default function BoxStack() {
  const { query, open, matches, search, toggle } = useDirectory();
  const list = useRef<HTMLUListElement>(null);
  const tapped = useRef(false);

  // Enter moves to the first box still on the shelf, which also puts a phone's keyboard away.
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!query.trim() || !matches.length) return;
    list.current
      ?.querySelector<HTMLElement>(open ? `#lid-${open} a` : "li:not([inert]) button")
      ?.focus();
  }

  return (
    <main className={styles.home}>
      <div className={styles.top}>
        <h1 className={styles.title}>My favorite games to play with friends in person.</h1>
        <p className={styles.by}>
          I’m Elliot. This is the stack I reach for when everyone’s already on the couch. Take one
          down and play it on your phone.
        </p>
        <search>
          <form onSubmit={submit}>
            <label className={styles.find}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="10" cy="10" r="7" />
                <path d="m15.5 15.5 6 6" />
              </svg>
              <span className={styles.quiet}>Search the games</span>
              <input
                type="search"
                placeholder="6 people, bluffing, words…"
                autoComplete="off"
                enterKeyHint="search"
                value={query}
                onChange={(event) => search(event.target.value)}
              />
            </label>
          </form>
        </search>
      </div>

      <section aria-label="Games">
        <p className={matches.length ? styles.quiet : styles.none} role="status">
          {!matches.length
            ? `Nothing matches “${query.trim()}”. Try how many people you have, or a word like bluffing.`
            : query.trim() && `${matches.length} ${matches.length === 1 ? "game" : "games"} found`}
        </p>
        <ul className={styles.stack} ref={list}>
          {catalog.map(({ game, name, tagline, people, needs }) => (
            <li
              key={game}
              className={`${styles.game} ${styles.box}`}
              data-box={game}
              data-open={open === game || undefined}
              inert={!matches.includes(game)}
            >
              <h2 className={styles.name}>
                <button
                  type="button"
                  className={styles.spine}
                  aria-expanded={open === game}
                  aria-controls={`lid-${game}`}
                  onClick={() => {
                    tapped.current = open !== game;
                    toggle(game);
                  }}
                >
                  <b>{name}</b> <small>{people}</small>
                </button>
              </h2>
              <div
                id={`lid-${game}`}
                className={styles.lid}
                onTransitionEnd={(event) => {
                  if (event.target !== event.currentTarget || !tapped.current || open !== game)
                    return;
                  tapped.current = false;
                  event.currentTarget.scrollIntoView({
                    block: "nearest",
                    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "auto"
                      : "smooth",
                  });
                }}
              >
                <div>
                  <div className={styles.front}>
                    <LidArt game={game} />
                    <p>
                      {tagline} <span>{needs}</span>
                    </p>
                    <a className={styles.play} href={playLink(game)}>
                      Play {name}
                    </a>
                    <a className={styles.learn} href={learnLink(game)}>
                      Learn more <span className={styles.quiet}>about {name}</span>
                    </a>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className={styles.shelf} />
        <a className={styles.browse} href="/games">
          Browse all games
        </a>
      </section>

      <div className={styles.under}>
        <p>Playing with the same people? Keep your group, scores and past games together.</p>
        <Crew className={styles.crew} />
      </div>

      <Machine pool={matches.length ? matches : catalog.map(({ game }) => game)} />

      <MakeYourOwn />
    </main>
  );
}
