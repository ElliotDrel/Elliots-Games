import assert from "node:assert/strict";
import test from "node:test";
import {
  boards,
  lineAt,
  mysteries,
  openBoard,
  sampleSeconds,
  speeches,
  swapCrew,
  tile,
  vote,
  words,
} from "@/lib/discovery/demo";

test("the speaker moves through every line before time runs out", () => {
  for (const [topic, lines] of Object.entries(speeches)) {
    const heard = new Set(
      Array.from({ length: sampleSeconds }, (_, i) => lineAt(topic, sampleSeconds - i)),
    );
    assert.equal(heard.size, lines.length);
    assert(!lineAt(topic, sampleSeconds).slip);
    assert(lineAt(topic, 1).slip);
  }
});

test("sample boards hold 16 different words", () => {
  for (const board of boards) {
    assert.equal(new Set(words(board)).size, 16);
    for (const word of board.bluePicks) assert.equal(tile(board, word), "blue");
  }
});

test("the board scores picks like Paircast", () => {
  const [board] = boards;
  const score = (...picks: string[]) => {
    const { red, blue } = openBoard(board, picks);
    return [red, blue];
  };
  assert.deepEqual(score("Bait", "Hook", "Reel"), [3, 3]);
  // A wrong word ends the list.
  assert.deepEqual(score("Bait", "Boat", "Hook"), [1, 3]);
  // A Blue word scores for Blue once, even if both teams picked it.
  assert.deepEqual(score("Camel", "Bait"), [0, 4]);
  assert.deepEqual(score("Star", "Bait"), [0, 3]);
  // A hazard anywhere cancels the whole list.
  assert.deepEqual(score("Bait", "Hook", "Anchor"), [0, 3]);
  assert(!openBoard(board, ["Bait", "Anchor"]).shown.has("Bait"));
});

test("the crew swap changes one person and the vote needs a majority", () => {
  for (const random of [() => 0, () => 0.5, () => 0.999]) {
    const { out, into, crew } = swapCrew([1, 3], random);
    assert([1, 3].includes(out) && ![1, 3].includes(into));
    assert.equal(crew.length, 2);
    assert(crew.includes(into) && !crew.includes(out));
  }
  assert.deepEqual(
    vote("A", () => 0.9),
    { crew: "A", votes: 5 },
  );
  assert.deepEqual(
    vote("B", () => 0.1),
    { crew: "B", votes: 5 },
  );
  assert.deepEqual(
    vote("B", () => 0.9),
    { crew: "A", votes: 4 },
  );
});

test("every mystery accuses someone who spoke", () => {
  for (const { said, impostor } of mysteries) assert(said.some(([name]) => name === impostor));
  assert.deepEqual(new Set(mysteries.map(({ mode }) => mode)), new Set(["Words", "Questions"]));
});
