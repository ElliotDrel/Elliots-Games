import assert from "node:assert/strict";
import { test } from "node:test";
import { catalog, searchGames } from "../../components/home/games";

const found = (query: string) => searchGames(query).map(({ game }) => game as string);

test("the shelf offers Impostor to 3 to 12 people sharing one phone", () => {
  const impostor = catalog.find(({ game }) => (game as string) === "impostor");
  assert.equal(impostor?.min, 3);
  assert.equal(impostor?.max, 12);
  assert.equal(impostor?.phones, 1);
  assert.match(impostor?.needs ?? "", /offline/i);
  for (const query of ["3 people", "twelve people one phone"])
    assert.ok(found(query).includes("impostor"), query);
  for (const query of ["2 people", "13 people"])
    assert.ok(!found(query).includes("impostor"), query);
});

test("search finds Impostor by its common misspelling and similar games", () => {
  for (const query of ["impostor", "imposter", "undercover"])
    assert.equal(found(query)[0], "impostor", query);
  assert.deepEqual(found("codenames"), ["paircast"]);
});

test("both separate-phone games appear for the same group", () => {
  for (const query of ["own phones", "phone each"])
    assert.deepEqual(found(query).sort(), ["impostor", "paircast"]);
});
