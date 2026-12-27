"use client";

import { useState } from "react";
import type { Game } from "@/lib/hub/model";
import { catalog, searchGames } from "./games";

/** Search and open/close state for the game list. It knows nothing about how a design looks. */
export function useDirectory() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Game | null>(null);
  const matches = query.trim() ? searchGames(query) : catalog;
  return {
    query,
    open,
    matches: matches.map(({ game }) => game),
    search(next: string) {
      setQuery(next);
      const found = next.trim() ? searchGames(next) : [];
      setOpen(found.length === 1 ? found[0].game : null);
    },
    toggle: (game: Game) => setOpen((current) => (current === game ? null : game)),
  };
}
