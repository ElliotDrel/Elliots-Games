import assert from "node:assert/strict";
import test from "node:test";
import { remaining, restore, result, seats, start, take } from "@/games/__slug__/rules";
import { validMatch } from "@/lib/hub/model";

test("guests start immediately and reload on the same turn", () => {
  const round = start(seats([]));
  assert.equal(remaining(round), 9);
  assert.equal(result(round), null);
  const next = take(round, 2);
  assert.equal(remaining(next), 7);
  assert.equal(remaining(round), 9);
  assert.deepEqual(restore(JSON.stringify(next)), next);
  assert.equal(restore("broken"), null);
  assert.equal(restore(JSON.stringify({ ...round, moves: [{ count: 5, at: Date.now() }] })), null);
});

test("the last token wins once, and a rematch gets a new ID", () => {
  const players = seats([
    { id: "a", name: "Alex" },
    { id: "b", name: "Bea" },
  ]);
  let round = start(players);
  for (let i = 0; i < 4; i++) round = take(round, 2);
  assert.equal(take(round, 2), round);
  const finished = take(round, 1);
  assert.equal(take(finished, 1), finished);
  const match = result(finished);
  assert.ok(match && validMatch(match));
  assert.equal(match.game, "__slug__");
  assert.equal(match.events.length, 5);
  assert.equal(match.players.find((player) => player.won)?.playerId, "a");
  assert.deepEqual(result(finished), match);
  assert.notEqual(start(players).id, match.id);
});
