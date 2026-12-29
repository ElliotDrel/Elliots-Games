import assert from "node:assert/strict";
import test from "node:test";
import {
  blockers,
  choices,
  type Filters,
  filterKeys,
  matches,
  noFilters,
  pick,
  readFilters,
  writeFilters,
} from "@/lib/discovery/filter";
import { listings } from "@/lib/discovery/games";

const names = (filters: Partial<Filters>) =>
  listings
    .filter((game) => matches(game, { ...noFilters, ...filters }))
    .map(({ slug }) => slug)
    // Games added later may fit too. These tests only speak for the ones they name.
    .filter((slug) =>
      ["manic-minute", "mafia", "night-shift", "impostor", "paircast"].includes(slug),
    )
    .sort();

test("group size includes both limits", () => {
  assert.deepEqual(names({ players: 3 }), ["impostor", "manic-minute"]);
  assert.deepEqual(names({ players: 4 }), ["impostor", "manic-minute", "paircast"]);
  assert.deepEqual(names({ players: 10 }), [
    "impostor",
    "mafia",
    "manic-minute",
    "night-shift",
    "paircast",
  ]);
  assert.deepEqual(names({ players: 12 }), ["impostor", "mafia", "manic-minute", "paircast"]);
  assert.deepEqual(names({ players: 50 }), ["mafia", "manic-minute"]);
});

test("time, equipment and category narrow the list", () => {
  assert.deepEqual(names({ time: 5 }), ["impostor", "manic-minute"]);
  assert.deepEqual(names({ extra: "tv" }), ["paircast"]);
  assert.equal(names({ extra: "none" }).length, 5);
  assert.deepEqual(names({ kind: "words" }), ["impostor", "paircast"]);
});

test("phones and internet must fit the same setup", () => {
  assert.deepEqual(names({ phones: "several" }), ["impostor", "paircast"]);
  assert.deepEqual(names({ net: "online" }), ["impostor", "paircast"]);
  assert.deepEqual(names({ phones: "one", net: "offline", kind: "words" }), ["impostor"]);
  // Impostor does each of these, but never both at once.
  assert.deepEqual(names({ phones: "several", net: "offline" }), []);
  assert.deepEqual(names({ phones: "one", net: "online" }), []);
});

test("a game nobody has timed fits any amount of time", () => {
  const untimed = { ...listings[0], minutes: null };
  assert(matches(untimed, { ...noFilters, time: 5 }));
});

test("an hour includes a 60-minute game and excludes a longer one", () => {
  const filters = readFilters("?time=60");
  assert(matches({ ...listings[0], minutes: 60 }, filters));
  assert(!matches({ ...listings[0], minutes: 61 }, filters));
});

test("every choice survives a shared link", () => {
  for (const key of filterKeys)
    for (const [value] of choices[key]) {
      const filters = pick(noFilters, key, value);
      assert.deepEqual(readFilters(writeFilters(filters)), filters);
    }
  assert.equal(writeFilters(noFilters), "");
});

test("bad links are ignored and other parameters are kept", () => {
  assert.deepEqual(readFilters("?players=-2&time=soon&kind=constructor&net="), noFilters);
  const query = writeFilters({ ...noFilters, players: 6 }, "?utm_source=friend&time=5");
  assert.equal(query, "?utm_source=friend&players=6");
});

test("an empty result names the filters that would fix it", () => {
  const filters: Filters = { ...noFilters, players: 50, extra: "tv" };
  assert.deepEqual(blockers(listings, filters), ["players", "extra"]);
});
