import { type Kind, kinds, type Listing, type Setup } from "./games";

export interface Filters {
  players: number | null;
  /** Minutes the group has. */
  time: number | null;
  phones: Setup["phones"] | null;
  extra: "none" | "tv" | null;
  kind: Kind | null;
  net: Setup["net"] | null;
}
export type FilterKey = keyof Filters;

export const noFilters: Filters = {
  players: null,
  time: null,
  phones: null,
  extra: null,
  kind: null,
  net: null,
};

const count = (n: number) => [String(n), `${n} people`] as const;

/** Every choice, in the order shown. The first item of each pair is the URL value. */
export const choices: Record<FilterKey, readonly (readonly [value: string, label: string])[]> = {
  players: [...Array.from({ length: 19 }, (_, i) => count(i + 2)), ...[25, 30, 40, 50].map(count)],
  time: [
    ["5", "5 minutes"],
    ["10", "10 minutes"],
    ["20", "20 minutes"],
    ["60", "An hour or more"],
  ],
  phones: [
    ["one", "One phone"],
    ["several", "Several phones"],
  ],
  extra: [
    ["none", "Nothing extra"],
    ["tv", "A TV or laptop"],
  ],
  kind: Object.entries(kinds),
  net: [
    ["offline", "No internet"],
    ["online", "Online rooms"],
  ],
};

export const labels: Record<FilterKey, string> = {
  players: "Players",
  time: "Time",
  phones: "Phones",
  extra: "Equipment",
  kind: "Category",
  net: "Internet",
};

export const filterKeys = Object.keys(labels) as FilterKey[];

export function matches(game: Listing, filters: Filters): boolean {
  const { players, time, phones, extra, kind, net } = filters;
  return (
    (players === null || (players >= game.min && players <= game.max)) &&
    (time === null || game.minutes === null || game.minutes <= time) &&
    // A screen is only ever optional, so "nothing extra" suits every game.
    (extra !== "tv" || game.tv) &&
    (kind === null || game.kinds.includes(kind)) &&
    // Phones and internet have to hold for the same setup.
    game.setups.some((s) => (!phones || s.phones === phones) && (!net || s.net === net))
  );
}

/** Returns null for anything that isn't one of the choices, so a bad link shows every game. */
export function pick(filters: Filters, key: FilterKey, value: string | null): Filters {
  const known = choices[key].some(([choice]) => choice === value);
  const number = key === "players" || key === "time";
  return { ...filters, [key]: known ? (number ? Number(value) : value) : null };
}

export function readFilters(query: string): Filters {
  const params = new URLSearchParams(query);
  return filterKeys.reduce((all, key) => pick(all, key, params.get(key)), noFilters);
}

/** Writes the filters into a query string and leaves other parameters alone. */
export function writeFilters(filters: Filters, query = ""): string {
  const params = new URLSearchParams(query);
  for (const key of filterKeys) {
    if (filters[key] === null) params.delete(key);
    else params.set(key, String(filters[key]));
  }
  return params.size ? `?${params}` : "";
}

/** The single filters worth dropping when nothing fits. */
export function blockers(games: readonly Listing[], filters: Filters): FilterKey[] {
  return filterKeys.filter(
    (key) =>
      filters[key] !== null && games.some((game) => matches(game, { ...filters, [key]: null })),
  );
}

export const choiceLabel = (filters: Filters, key: FilterKey) =>
  choices[key].find(([value]) => value === String(filters[key]))?.[1] ?? "";
