import assert from "node:assert/strict";
import { test } from "node:test";
import { questions } from "@/games/impostor/deck";
import { impostorCount } from "@/games/impostor/engine";
import { act, create, type Game, join, Rejected, view } from "@/games/impostor-online/game";
import type { Action, Settings } from "@/games/impostor-online/types";
import { validMatch } from "@/lib/hub/model";

const now = 1_000_000;
const send = (g: Game, id: string, action: Action) => act(g, id, action, now);
function table(size: number, settings: Partial<Settings> = {}) {
  const g = create("p0", "Player 0");
  for (let i = 1; i < size; i++) join(g, `p${i}`, `Player ${i}`);
  send(g, "p0", { type: "settings", settings: { ...g.settings, ...settings } });
  return g;
}
function dealt(size: number, settings: Partial<Settings> = {}) {
  const g = table(size, settings);
  send(g, "p0", { type: "start" });
  assert(g.deal);
  return { g, deal: g.deal };
}
const everyone = (g: Game) => g.seats.map((s) => s.id);
const answerAll = (g: Game) => {
  for (const id of everyone(g)) send(g, id, { type: "answer", text: `Answer from ${id}` });
};
/** Everyone accuses the impostors, who have to name someone else. */
function voteFor(g: Game, ids: string[]) {
  for (const id of everyone(g)) {
    const picks = [...ids.filter((v) => v !== id), ...everyone(g).filter((v) => !ids.includes(v))]
      .filter((v) => v !== id)
      .slice(0, ids.length);
    send(g, id, { type: "vote", ids: picks });
  }
}
function rejects(g: Game, id: string, action: unknown) {
  const before = structuredClone(g);
  assert.throws(() => send(g, id, action as Action), Rejected);
  assert.deepEqual(g, before);
}

test("rooms hold 3 to 12 people with different names", () => {
  const g = table(2);
  rejects(g, "p0", { type: "start" });
  assert.throws(() => join(g, "x", " player  1 "), Rejected);
  assert.throws(() => join(g, "x", "  "), Rejected);
  assert.throws(() => join(g, "x", "a\u202eb"), Rejected);
  assert.throws(() => join(g, "x", "Player 1\u200b"), Rejected);
  assert.throws(() => join(g, "x", "\u200d"), Rejected);
  for (let i = 2; i < 12; i++) join(g, `p${i}`, `Player ${i}`);
  assert.throws(() => join(g, "x", "Thirteenth"), Rejected);
  send(g, "p0", { type: "start" });
  assert.equal(g.deal?.players.length, 12);
});

test("every table size deals the chosen number of outnumbered impostors", () => {
  for (let size = 3; size <= 12; size++)
    for (const impostors of [null, 1, 3, 5]) {
      const { g, deal } = dealt(size, { impostors });
      assert.equal(deal.impostors.length, impostorCount(size, impostors));
      assert.equal(new Set(deal.impostors).size, deal.impostors.length);
      assert(deal.impostors.length * 2 < size);
      assert(deal.impostors.every((id) => everyone(g).includes(id)));
      assert.equal(view(g, "p0").impostors, deal.impostors.length);
    }
});

test("an impostor's phone never receives the word before the last guess", () => {
  for (let i = 0; i < 40; i++) {
    const { g, deal } = dealt(5);
    const [fake] = deal.impostors;
    const word = deal.prompt.text;
    const hidden = () => {
      const seen = view(g, fake);
      assert.deepEqual(seen.card, { impostor: true, text: null, hint: deal.prompt.hint });
      assert.equal(seen.secret, null);
      assert(!JSON.stringify(seen).includes(JSON.stringify(word)));
      assert(!("deal" in seen) && !("used" in seen));
    };
    hidden();
    assert(everyone(g).every((id) => id === fake || view(g, id).card?.text === word));
    // Crew views differ only by who is looking. Nothing marks the impostor.
    for (const id of everyone(g).filter((id) => id !== fake)) {
      assert.equal(view(g, id).caught, null);
      assert.equal(view(g, id).card?.impostor, false);
    }
    send(g, "p0", { type: "advance" });
    hidden();
    voteFor(g, [fake]);
    assert.equal(g.phase, "guess");
    hidden();
    send(g, "p0", { type: "advance" });
    assert.equal(view(g, fake).secret, word);
  }
});

test("nobody can tell whose question is different while answering", () => {
  const { g, deal } = dealt(5, { mode: "question" });
  const [fake] = deal.impostors;
  const crew = everyone(g).find((id) => id !== fake) as string;
  const shape = (id: string) => {
    const { card, me, ...rest } = view(g, id);
    return { ...rest, card: { ...card, text: typeof card?.text } };
  };
  assert.deepEqual(shape(fake), shape(crew));
  assert.equal(view(g, fake).card?.text, deal.prompt.alt);
  assert.equal(view(g, crew).card?.text, deal.prompt.text);
  assert(!JSON.stringify(view(g, fake)).includes(deal.prompt.text));
  assert(!JSON.stringify(view(g, crew)).includes(deal.prompt.alt as string));
  answerAll(g);
  assert.equal(view(g, fake).secret, deal.prompt.text);
  assert.equal(view(g, fake).card?.impostor, false);
  assert.equal(view(g, crew).caught, null);
});

test("an impostor without a question is told, and nobody else is", () => {
  const { g, deal } = dealt(4, { mode: "question", blind: "none" });
  const [fake] = deal.impostors;
  assert.deepEqual(view(g, fake).card, { impostor: true, text: null, hint: deal.prompt.hint });
  assert(!JSON.stringify(view(g, fake)).includes(deal.prompt.text));
  const other = everyone(g).find((id) => id !== fake) as string;
  assert(!JSON.stringify(view(g, other)).includes('"impostor":true'));
});

test("answers stay private until all are in, and can change until then", () => {
  const { g } = dealt(3, { mode: "question" });
  send(g, "p0", { type: "answer", text: " purple  llama " });
  send(g, "p0", { type: "answer", text: "green llama" });
  const other = view(g, "p1");
  assert.deepEqual(other.sent, ["p0"]);
  assert.deepEqual(other.answers, []);
  assert(!JSON.stringify(other).includes("llama"));
  assert.equal(view(g, "p0").answer, "green llama");
  rejects(g, "p1", { type: "answer", text: "x".repeat(81) });
  rejects(g, "p1", { type: "answer", text: " " });
  rejects(g, "p1", { type: "answer", text: 7 });
  send(g, "p1", { type: "answer", text: "one" });
  send(g, "p2", { type: "answer", text: "two" });
  assert.equal(g.phase, "talk");
  assert.deepEqual(
    view(g, "p1").answers.map((a) => a.text),
    ["green llama", "one", "two"],
  );
  rejects(g, "p0", { type: "answer", text: "too late" });
});

test("votes are private for good, even in results and history", () => {
  const { g, deal } = dealt(4);
  const [fake] = deal.impostors;
  send(g, "p0", { type: "advance" });
  const [a, b, c] = everyone(g).filter((id) => id !== fake);
  rejects(g, a, { type: "vote", ids: [a] });
  rejects(g, a, { type: "vote", ids: [] });
  rejects(g, a, { type: "vote", ids: [b, c] });
  rejects(g, a, { type: "vote", ids: ["stranger"] });
  rejects(g, a, { type: "vote", ids: "p0" });
  send(g, a, { type: "vote", ids: [b] });
  send(g, a, { type: "vote", ids: [fake] });
  // A name beside a changing outcome would give the vote away, so only a count goes out.
  assert.deepEqual(view(g, b).sent, []);
  assert.equal(view(g, b).voted, 1);
  assert.deepEqual(view(g, b).votes, []);
  assert.equal(view(g, b).result, null);
  send(g, b, { type: "vote", ids: [c] });
  send(g, c, { type: "vote", ids: [b] });
  send(g, fake, { type: "vote", ids: [a] });
  const seen = view(g, b);
  assert.equal(seen.phase, "results");
  assert.deepEqual(Object.keys(seen.result ?? {}).sort(), [
    "accused",
    "decoy",
    "guessed",
    "winner",
  ]);
  assert.deepEqual(seen.votes, [c]);
  assert(!/vote/i.test(JSON.stringify(seen.replays)));
});

test("a tie lets the impostor go, and missing one of two loses the round", () => {
  const { g, deal } = dealt(4, { mode: "question" });
  const [fake] = deal.impostors;
  const [a, b, c] = everyone(g).filter((id) => id !== fake);
  answerAll(g);
  send(g, "p0", { type: "advance" });
  send(g, a, { type: "vote", ids: [fake] });
  send(g, b, { type: "vote", ids: [fake] });
  send(g, c, { type: "vote", ids: [a] });
  send(g, fake, { type: "vote", ids: [a] });
  assert.deepEqual(view(g, a).result?.accused, []);
  assert.equal(view(g, a).result?.winner, "Impostors");
  assert.deepEqual(
    g.seats.map((s) => s.score),
    g.seats.map((s) => (s.id === fake ? 2 : 0)),
  );

  const two = dealt(5, { mode: "question", impostors: 2 });
  answerAll(two.g);
  send(two.g, "p0", { type: "advance" });
  const innocent = everyone(two.g).find((id) => !two.deal.impostors.includes(id)) as string;
  voteFor(two.g, [two.deal.impostors[0], innocent]);
  assert.equal(view(two.g, "p0").result?.winner, "Impostors");
});

test("a caught impostor wins by naming the word, and only the host settles it", () => {
  for (const guessed of [true, false]) {
    const { g, deal } = dealt(5, { impostors: 2 });
    send(g, "p0", { type: "advance" });
    voteFor(g, deal.impostors);
    rejects(g, "p0", { type: "judge", guessed });
    send(g, "p0", { type: "advance" });
    rejects(g, "p1", { type: "judge", guessed });
    rejects(g, "p0", { type: "judge", guessed: "yes" });
    send(g, "p0", { type: "judge", guessed });
    const { result, replays } = view(g, "p1");
    const [replay] = replays;
    assert.equal(result?.winner, guessed ? "Impostors" : "Crew");
    assert(
      g.seats.every(
        ({ id, score }) =>
          score === (deal.impostors.includes(id) !== guessed ? 0 : guessed ? 2 : 1),
      ),
    );
    assert(replay);
    assert(validMatch({ ...replay, id: crypto.randomUUID(), game: "impostor" }));
  }
});

test("history is the same for everyone who played and leaves out ids and ballots", () => {
  const { g, deal } = dealt(4, { mode: "question" });
  join(g, "late", "Late");
  assert.equal(view(g, "late").card, null);
  assert(!JSON.stringify(view(g, "late")).includes(deal.prompt.text));
  rejects(g, "late", { type: "answer", text: "hello" });
  for (const p of deal.players) send(g, p.id, { type: "answer", text: "x" });
  send(g, "p0", { type: "advance" });
  rejects(g, "late", { type: "vote", ids: ["p0"] });
  for (const p of deal.players) send(g, p.id, { type: "vote", ids: [p.id === "p0" ? "p1" : "p0"] });
  const [replay] = view(g, "p0").replays;
  assert(replay);
  for (const p of deal.players) assert.deepEqual(view(g, p.id).replays, [replay]);
  assert.deepEqual(view(g, "late").replays, []);
  assert.equal(g.seats.find((s) => s.id === "late")?.score, 0);
  assert(!/"p\d"/.test(JSON.stringify(replay)));
});

test("only the host runs the round, and can go on without someone who dropped out", () => {
  const { g } = dealt(3, { mode: "question" });
  for (const type of ["advance", "lobby", "start"]) rejects(g, "p1", { type });
  rejects(g, "p1", { type: "settings", settings: g.settings });
  rejects(g, "p0", { type: "settings", settings: g.settings });
  rejects(g, "p0", { type: "remove", id: "p1" });
  rejects(g, "p1", { type: "leave" });
  rejects(g, "p0", { type: "advance" });
  rejects(g, "p0", { type: "nonsense" });
  send(g, "p0", { type: "answer", text: "Only me" });
  send(g, "p0", { type: "advance" });
  assert.equal(view(g, "p1").answers.filter((a) => a.text === null).length, 2);
  send(g, "p0", { type: "advance" });
  rejects(g, "p0", { type: "advance" });
  // Three players always wait for each other. Two votes would expose both.
  send(g, "p1", { type: "vote", ids: ["p2"] });
  rejects(g, "p0", { type: "advance" });
  send(g, "p0", { type: "vote", ids: ["p2"] });
  assert.equal(view(g, "p0").canCount, false);
  rejects(g, "p0", { type: "advance" });
});

test("people can leave between rounds, and new prompts keep coming", () => {
  const g = table(4);
  const seen = new Set<string>();
  for (let i = 0; i < 30; i++) {
    send(g, "p0", { type: "start" });
    seen.add(g.deal?.prompt.text ?? "");
    send(g, "p0", { type: "lobby" });
    assert.equal(view(g, "p1").card, null);
  }
  assert.equal(seen.size, 30);
  rejects(g, "p1", { type: "remove", id: "p2" });
  send(g, "p0", { type: "remove", id: "p2" });
  send(g, "p0", { type: "leave" });
  assert.equal(g.host, "p1");
  assert.deepEqual(everyone(g), ["p1", "p3"]);
  for (const settings of [null, { mode: "word" }, { ...g.settings, impostors: 6 }])
    rejects(g, "p1", { type: "settings", settings });
});

test("votes can't be counted early until they no longer point to a voter", () => {
  for (let size = 3; size <= 12; size++) {
    const { g } = dealt(size, { mode: "question", impostors: 1 });
    answerAll(g);
    send(g, "p0", { type: "advance" });
    const enough = Math.max(3, Math.floor(size / 2) + 1);
    for (let cast = 1; cast < size; cast++) {
      send(g, `p${cast}`, { type: "vote", ids: ["p0"] });
      const seen = view(g, "p0");
      assert.equal(seen.voted, cast);
      assert.equal(seen.canCount, cast >= enough);
      assert(cast >= enough || seen.result === null);
      if (cast < enough) rejects(g, "p0", { type: "advance" });
    }
    if (size > 3) {
      send(g, "p0", { type: "advance" });
      assert.equal(g.phase, "results");
    }
  }
});

test("a rematch keeps finished rounds for phones that missed them, up to ten", () => {
  const g = table(3, { mode: "question" });
  for (let round = 1; round <= 12; round++) {
    send(g, "p0", { type: "start" });
    answerAll(g);
    send(g, "p0", { type: "advance" });
    voteFor(g, [g.deal?.impostors[0] as string]);
    assert.equal(g.phase, "results");
  }
  send(g, "p0", { type: "start" });
  const rounds = (since?: number) => view(g, "p2", since).replays.map((r) => r.round);
  assert.deepEqual(rounds(), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(rounds(10), [11, 12]);
  assert.deepEqual(rounds(12), []);
  const ids = view(g, "p2").replays.map((r) => r.matchId);
  assert.equal(new Set(ids).size, 10);
  // The round being played now is never in there.
  assert(!ids.includes(g.deal?.matchId as string));
});

test("either question in a pair can be the crew's", () => {
  const pairs = new Map(Object.values(questions).flat());
  const g = table(3, { mode: "question" });
  let listed = 0;
  for (let i = 0; i < 200; i++) {
    send(g, "p0", { type: "start" });
    const { text, alt } = g.deal?.prompt ?? {};
    if (pairs.get(text as string) === alt) listed++;
    else assert.equal(pairs.get(alt as string), text);
    send(g, "p0", { type: "lobby" });
  }
  // A fair coin lands outside this range less than once in a billion runs.
  assert(listed > 50 && listed < 150);
});
