"use client";

import { type ReactNode, useEffect, useState } from "react";
import {
  blockers,
  choiceLabel,
  choices,
  type FilterKey,
  filterKeys,
  labels,
  matches,
  noFilters,
  pick,
  readFilters,
  writeFilters,
} from "@/lib/discovery/filter";
import type { Listing } from "@/lib/discovery/games";
import styles from "./discovery.module.css";

/** Every poster arrives rendered, so the full list works before or without scripts. */
export default function Directory({
  games,
  posters,
}: {
  games: readonly Listing[];
  posters: Record<string, ReactNode>;
}) {
  const [filters, setFilters] = useState(noFilters);
  const [open, setOpen] = useState(false);

  // The page is static, so shared links apply their filters after it loads.
  useEffect(() => {
    const saved = readFilters(location.search);
    setFilters(saved);
    setOpen(filterKeys.some((key) => key !== "players" && saved[key] !== null));
  }, []);

  const change = (next: typeof filters) => {
    setFilters(next);
    history.replaceState(
      null,
      "",
      location.pathname + writeFilters(next, location.search) + location.hash,
    );
  };
  const set = (key: FilterKey, value: string | null) => change(pick(filters, key, value));
  const found = games.filter((game) => matches(game, filters));
  const active = filterKeys.filter((key) => filters[key] !== null);
  const drop = found.length ? [] : blockers(games, filters);

  return (
    <>
      <div className={styles.top}>
        <h1>Pick a game</h1>
        <p>
          Free to play in person, with no account. Tell us about your group and we’ll narrow it
          down.
        </p>
        <form className={styles.filters} onSubmit={(event) => event.preventDefault()}>
          <div className={styles.fields} id="filters" data-open={open || undefined}>
            {filterKeys.map((key) => (
              <label key={key} data-on={filters[key] !== null || undefined}>
                {labels[key]}
                <select
                  value={String(filters[key] ?? "")}
                  onChange={(event) => set(key, event.target.value)}
                >
                  <option value="">Any</option>
                  {choices[key].map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button
              type="button"
              className={styles.toggle}
              aria-expanded={open}
              aria-controls="filters"
              onClick={() => setOpen(!open)}
            >
              {open ? "Fewer filters" : "More filters"}
            </button>
          </div>
          <div className={styles.found}>
            <p role="status">
              {active.length
                ? `${found.length} of ${games.length} games fit`
                : `${games.length} games`}
            </p>
            {active.length > 0 && (
              <button type="button" className={styles.clear} onClick={() => change(noFilters)}>
                Clear filters
              </button>
            )}
          </div>
        </form>
      </div>
      {found.length ? (
        <ul className={styles.bills}>
          {found.map(({ slug }) => (
            <li key={slug} data-g={slug}>
              {posters[slug]}
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.none}>
          <h2>No game fits all of that</h2>
          <p>
            {drop.length
              ? "Drop one of these to see what does."
              : "Clear a few filters and try again."}
          </p>
          <div>
            {drop.map((key) => (
              <button
                type="button"
                className={styles.clear}
                key={key}
                onClick={() => set(key, null)}
              >
                Drop “{choiceLabel(filters, key)}”
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
