import test from "node:test";
import assert from "node:assert/strict";
import words from "@/games/paircast/data/words.en.json";

test("word prompts fit small screens and have no duplicates", () => {
  assert.equal(words.length, 1024);
  assert.equal(new Set(words.map((w) => w.toLowerCase())).size, words.length);
  assert(words.every((w) => /^[A-Z][a-z]{2,8}$/.test(w)));
});
