import assert from "node:assert/strict";
import { test } from "node:test";
import { questions, words } from "../../games/impostor/deck";
import {
  addPlayers,
  advance,
  cardFor,
  completedMatch,
  deal,
  drawPrompt,
  fresh,
  impostorCount,
  maxImpostors,
  mergeRoster,
  type Move,
  play,
  PROMPT_MAX,
  type Round,
  type Save,
  secondsLeft,
  type Settings,
  tally,
} from "../../games/impostor/engine";
import { parseSave } from "../../games/impostor/storage";
import { replayData, validMatch } from "../../lib/hub/model";

const names = "Alex Bea Cal Dee Eli Fay Gus Hal Ivy Jo Kit Lou".split(" ");
/** Always takes the first option, so Alex (then Bea, and so on) is the impostor. */
const first = () => 0;

function table(count: number, settings: Partial<Settings> = {}): Save {
  const save = addPlayers(fresh(), names.slice(0, count));
  return { ...save, settings: { ...save.settings, ...settings } };
}
const live = (save: Save) => {
  assert.ok(save.round);
  return save.round;
};
/** Every step must survive a reload unchanged. */
function run(save: Save, ...moves: Move[]) {
  let now = live(save).startedAt;
  return moves.reduce((current, move) => {
    now += 1000;
    const next = play(current, move, now);
    assert.notEqual(next, current, `${move.type} had no effect in ${current.round?.phase}`);
    assert.deepEqual(parseSave(JSON.stringify(next)), next);
    return next;
  }, save);
}
const seen = (count: number, answer?: string): Move[] =>
  Array.from({ length: count }, (_, seat) => ({ type: "seen", seat, answer }));
const next: Move = { type: "next" };

test("3 to 12 players get outnumbered impostors and one word everyone else shares", () => {
  assert.throws(() => deal(table(2)));
  assert.equal(addPlayers(table(12), ["Max"]).players.at(-1)?.playing, false);
  for (let count = 3; count <= 12; count++) {
    for (let chosen = 1; chosen <= maxImpostors(count); chosen++) {
      const round = live(deal(table(count, { impostors: chosen })));
      assert.equal(round.impostors.length, chosen);
      assert.equal(new Set(round.impostors).size, chosen);
      assert.ok(chosen < count - chosen);
      round.players.forEach((_, seat) => {
        const impostor = round.impostors.includes(seat);
        assert.deepEqual(cardFor(round, seat), {
          impostor,
          text: impostor ? null : round.prompt.text,
        });
      });
    }
    assert.equal(impostorCount(count, 99), maxImpostors(count));
  }
  assert.equal(impostorCount(3, null), 1);
  assert.equal(impostorCount(12, null), 2);
});

test("every seat can be the impostor", () => {
  const dealt = new Set<number>();
  for (let i = 0; i < 400; i++) dealt.add(live(deal(table(4))).impostors[0]);
  assert.equal(dealt.size, 4);
});

test("a different question gives nothing away, and no question tells the impostor to bluff", () => {
  const different = live(deal(table(4, { mode: "question" }), 1, first));
  assert.deepEqual(cardFor(different, 0), { impostor: false, text: different.prompt.alt });
  assert.deepEqual(cardFor(different, 1), { impostor: false, text: different.prompt.text });
  const none = live(deal(table(4, { mode: "question", blind: "none" }), 1, first));
  assert.deepEqual(cardFor(none, 0), { impostor: true, text: null });
});

test("catching the impostor scores the crew, unless the last guess is right", () => {
  const caught = run(
    deal(table(4), 1, first),
    ...seen(4),
    next,
    { type: "accuse", seats: [0] },
    next,
  );
  const missed = run(caught, { type: "judge", guessed: false });
  assert.equal(live(missed).winner, "Crew");
  assert.deepEqual(
    missed.players.map((p) => p.score),
    [0, 1, 1, 1],
  );
  const guessed = run(caught, { type: "judge", guessed: true });
  assert.equal(live(guessed).winner, "Impostors");
  assert.deepEqual(
    guessed.players.map((p) => p.score),
    [2, 0, 0, 0],
  );
  // A repeated tap can't score the round again.
  assert.equal(play(guessed, { type: "judge", guessed: true }), guessed);
});

test("accusing the wrong person, nobody or only some impostors lets them win", () => {
  const vote = run(deal(table(6, { impostors: 2 }), 1, first), ...seen(6), next);
  for (const seats of [[], [4], [0], [0, 5]]) {
    const over = run(vote, { type: "accuse", seats });
    assert.equal(live(over).winner, "Impostors");
    assert.deepEqual(
      over.players.map((p) => p.score),
      [2, 2, 0, 0, 0, 0],
    );
  }
  for (const seats of [[0, 1, 2], [0, 0], [9]])
    assert.equal(play(vote, { type: "accuse", seats }), vote);
});

test("a question round keeps one answer each and ends without a word guess", () => {
  const dealt = deal(table(3, { mode: "question" }), 1, first);
  assert.equal(play(dealt, { type: "seen", seat: 0, answer: "  " }), dealt);
  const over = run(dealt, ...seen(3, " Seven "), next, next, { type: "accuse", seats: [0] });
  assert.deepEqual(live(over).answers, ["Seven", "Seven", "Seven"]);
  assert.equal(live(over).winner, "Crew");
  for (const patch of [{ winner: "Impostors" }, { accused: [1] }])
    assert.throws(() => parseSave(JSON.stringify({ ...over, round: { ...live(over), ...patch } })));
});

test("a repeated or late private move can't act for the next player", () => {
  const dealt = deal(table(3, { mode: "question", vote: "ballot" }), 1, first);
  const one = run(dealt, { type: "seen", seat: 0, answer: "Two" });
  assert.equal(play(one, { type: "seen", seat: 0, answer: "Two" }), one);
  const voting = run(
    one,
    { type: "seen", seat: 1, answer: "Six" },
    { type: "seen", seat: 2, answer: "Six" },
    next,
    next,
    { type: "ballot", seat: 0, votes: [1] },
  );
  assert.equal(play(voting, { type: "ballot", seat: 0, votes: [1] }), voting);
  assert.equal(play(voting, { type: "ballot", seat: 1, votes: [1] }), voting, "no self votes");
  const over = run(
    voting,
    { type: "ballot", seat: 1, votes: [0] },
    { type: "ballot", seat: 2, votes: [0] },
    next,
  );
  assert.deepEqual(live(over).accused, [0]);
  assert.equal(live(over).winner, "Crew");
  const result = live(over);
  const event = result.events.find((e) => e.label === "Secret vote");
  assert.equal(event?.detail, "Accused Alex");
  assert.ok(event);
  event.detail = "Alex: Bea; Bea: Alex; Cal: Alex";
  assert.equal(
    completedMatch(result)?.events.find((e) => e.label === "Secret vote")?.detail,
    "Accused Alex",
  );
  assert.throws(() =>
    parseSave(JSON.stringify({ ...over, round: { ...result, accused: [2], winner: "Impostors" } })),
  );
});

test("a tie for the last place accuses nobody in that tie", () => {
  assert.deepEqual(tally([[1], [0], [0]], 3, 1), [0]);
  assert.deepEqual(tally([[1], [2], [0]], 3, 1), []);
  assert.deepEqual(
    tally(
      [
        [3, 4],
        [3, 2],
        [3, 4],
        [2, 1],
        [3, 1],
      ],
      5,
      2,
    ),
    [3],
  );
});

test("the timer runs through a locked phone, pauses and restarts", () => {
  const talk = live(run(deal(table(3, { seconds: 60 }), 0, first), ...seen(3)));
  const running = advance(talk, { type: "timer", run: true }, 10_000);
  assert.equal(secondsLeft(running, 30_000), 40);
  const paused = advance(running, { type: "timer", run: false }, 30_000);
  assert.equal(secondsLeft(paused, 90_000), 40);
  assert.equal(secondsLeft(running, 500_000), 0);
  assert.equal(secondsLeft(running, 0), 60, "a clock set back never adds time");
  const again = advance(running, { type: "timer", run: true }, 500_000);
  assert.equal(secondsLeft(again, 500_000), 60);
});

test("prompts don't repeat until the pool runs out, and custom ones follow the rules", () => {
  let save = table(3, { onlyCustom: true });
  save.custom.word = [{ text: "Moat" }, { text: "Fjord" }];
  const drawn = [1, 2, 3, 4].map(() => {
    save = deal(save, 1);
    return live(save).prompt.text;
  });
  assert.deepEqual(new Set(drawn.slice(0, 2)), new Set(["Moat", "Fjord"]));
  assert.deepEqual(new Set(drawn.slice(2)), new Set(["Moat", "Fjord"]));

  // Without a second question it only works when impostors get none.
  save.custom.question = [{ text: "Best chair?" }];
  save.settings = { ...save.settings, mode: "question" };
  assert.notEqual(drawPrompt(save, first).prompt.text, "Best chair?");
  save.settings = { ...save.settings, blind: "none" };
  assert.equal(drawPrompt(save, first).prompt.text, "Best chair?");
});

test("the built-in deck has no duplicates and every question has a pair", () => {
  const entries = Object.values(words).flatMap((list) => list.toLowerCase().split(", "));
  assert.equal(new Set(entries).size, entries.length);
  const pairs = Object.values(questions).flat();
  assert.equal(new Set(pairs.flat()).size, pairs.length * 2);
  assert.ok(pairs.flat().every((q) => q.endsWith("?") && q.length <= PROMPT_MAX));
});

test("a finished round is valid shared history with the group's players linked", () => {
  const roster = names.slice(0, 3).map((name) => ({ id: crypto.randomUUID(), name }));
  const save = addPlayers(mergeRoster(fresh(), roster), ["Guest"]);
  const dealt = deal(save, 1, first);
  assert.equal(completedMatch(live(dealt)), undefined);
  const over = live(run(dealt, ...seen(4), next, { type: "accuse", seats: [2] }));
  const match = completedMatch(over);
  assert.ok(match);
  assert.ok(validMatch(match));
  assert.deepEqual(
    JSON.parse(JSON.stringify(replayData(match))),
    JSON.parse(JSON.stringify(match)),
  );
  assert.equal(match.id, over.id);
  assert.deepEqual(match.players[0], {
    playerId: roster[0].id,
    name: "Alex",
    team: "Impostors",
    role: "Impostor",
    won: true,
    score: 2,
  });
  assert.equal(match.players[3].playerId, undefined);
  assert.notEqual(live(deal({ ...save, round: over })).id, over.id);
});

test("a group roster links guests, keeps scores and tells same-named friends apart", () => {
  let save = addPlayers(fresh(), ["alex", "Zed"]);
  save.players[0].score = 3;
  const roster = [
    { id: "a", name: "Alex" },
    { id: "b", name: "Sam" },
    { id: "c", name: "Sam" },
  ];
  save = mergeRoster(save, roster);
  assert.deepEqual(
    save.players.map(({ id, name, score, linked }) => [linked ? id : "", name, score]),
    [
      ["a", "alex", 3],
      ["", "Zed", 0],
      ["b", "Sam", 0],
      ["c", "Sam (2)", 0],
    ],
  );
  assert.deepEqual(mergeRoster(save, roster), save, "a reload changes nothing");
  const playing = deal(save);
  assert.equal(mergeRoster(playing, [{ id: "d", name: "New" }]), playing);
  const crowd = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
  assert.equal(mergeRoster(fresh(), crowd).players.filter((p) => p.playing).length, 12);
});

test("a save whose turns don't add up is refused", () => {
  const save = run(
    deal(table(3, { mode: "question", vote: "ballot" }), 1, first),
    ...seen(3, "Six"),
    next,
    next,
    { type: "ballot", seat: 0, votes: [1] },
  );
  const broken = (patch: Partial<Round>) =>
    JSON.stringify({ ...save, round: { ...live(save), ...patch } });
  parseSave(broken({}));
  for (const patch of [
    { seat: 0 },
    { ballots: [] },
    { ballots: [[0]] },
    { impostors: [0, 1] },
    { impostors: [] },
    { answers: ["Six"] },
    { phase: "result" as const },
    { winner: "Crew" as const },
    { id: "nope" },
  ])
    assert.throws(() => parseSave(broken(patch)), JSON.stringify(patch));
  assert.throws(() => parseSave("{"));
});
