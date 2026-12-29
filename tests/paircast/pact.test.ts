import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test, { type TestContext } from "node:test";
import { POST } from "@/app/api/room/route";
import { act, create, join, view, type Game } from "@/games/paircast/lib/game";
import { noticeMs, teams, type Action } from "@/games/paircast/lib/types";

const at = 1_000_000;

function game(ids = { R: "R", B: "B", red: "red", blue: "blue", watch: "watch" }) {
  const g = create(ids.R, "R");
  for (const name of ["B", "red", "blue", "watch"] as const) join(g, ids[name], name);
  const send = (id: string, action: Action, now = at) => act(g, id, action, now);
  send(ids.R, { type: "seat", id: ids.R, role: "operator", team: "red" });
  send(ids.R, { type: "seat", id: ids.B, role: "operator", team: "blue" });
  for (const team of teams)
    send(ids.R, { type: "seat", id: ids[team], role: "player", team });
  const start = () => {
    send(ids.R, { type: "start" });
    send(ids.R, { type: "begin" });
  };
  return { g, send, start };
}

const refuse = (run: () => void) => assert.throws(run, /Nothing to share now/);

test("nobody is in until they agree for themselves", () => {
  const { g, send, start } = game();
  start();
  assert.ok(!("pact" in g) && !("away" in g));
  assert.deepEqual(view(g, "red", at).pact, { mine: false, players: 0 });
  refuse(() => send("red", { type: "away" }));
  // The host can't name someone else. The action always applies to its sender.
  send("R", { type: "pact", on: true, id: "red" } as Action);
  assert.deepEqual(g.pact, ["R"]);
  refuse(() => send("red", { type: "away" }));
  assert.throws(() => send("red", { type: "pact", on: "yes" } as unknown as Action));
  assert.deepEqual(view(g, "red", at).pact, { mine: false, players: 1 });
});

test("a notice reaches the room, then expires and is erased", () => {
  const { g, send, start } = game();
  send("red", { type: "pact", on: true });
  start();
  send("red", { type: "away" });
  for (const id of ["R", "B", "red", "watch"])
    assert.deepEqual(view(g, id, at + noticeMs - 1).away, [{ id: "red", at }]);
  refuse(() => send("red", { type: "away" }, at + 1));
  assert.deepEqual(view(g, "R", at + noticeMs).away, []);
  send("R", { type: "clue", count: 1, text: "" }, at + noticeMs);
  assert.ok(!("away" in g));
});

test("only clues and guesses count, and a finished turn clears notices", () => {
  const { g, send } = game();
  send("red", { type: "pact", on: true });
  refuse(() => send("red", { type: "away" }));
  send("R", { type: "start" });
  refuse(() => send("red", { type: "away" }));
  send("R", { type: "begin" });
  refuse(() => send("red", { type: "away" }, g.deadline!));
  send("red", { type: "away" });
  for (const id of ["R", "B"]) send(id, { type: "clue", count: 1, text: "" });
  assert.equal(g.phase, "picks");
  assert.ok(!g.away);
  send("red", { type: "away" });
  for (const team of teams) send(team, { type: "lock", team });
  assert.equal(g.phase, "reveal");
  assert.ok(!g.away);
  refuse(() => send("red", { type: "away" }));
});

test("opting out, leaving and shared devices end the agreement", () => {
  const { g, send, start } = game();
  send("red", { type: "pact", on: true });
  send("watch", { type: "pact", on: true });
  assert.equal(view(g, "R", at).pact.players, 1);
  send("R", { type: "seat", id: "watch", role: "table", team: null });
  assert.deepEqual(g.pact, ["red"]);
  assert.throws(() => send("watch", { type: "pact", on: true }), /shared device/);
  send("watch", { type: "pact", on: false });
  start();
  send("red", { type: "away" });
  send("red", { type: "pact", on: false });
  assert.ok(!("pact" in g) && !("away" in g));
  refuse(() => send("red", { type: "away" }));
  send("blue", { type: "pact", on: true });
  send("R", { type: "lobby" });
  assert.deepEqual(g.pact, ["blue"]);
  send("blue", { type: "leave" });
  assert.ok(!("pact" in g));
});

test("a replaced player stops reporting and the newcomer hasn’t agreed", () => {
  const { g, send, start } = game();
  send("red", { type: "pact", on: true });
  start();
  send("red", { type: "away" });
  send("R", { type: "replace", id: "red", with: "watch" });
  assert.ok(!g.away);
  refuse(() => send("red", { type: "away" }));
  refuse(() => send("watch", { type: "away" }));
});

test("nothing about the agreement enters the log, history or replay", () => {
  const { g, send, start } = game();
  const before = () => JSON.stringify([g.log, g.history]);
  start();
  const clean = before();
  send("red", { type: "pact", on: true });
  send("red", { type: "away" });
  assert.equal(before(), clean);
});

/* The real room route over one row held in memory, with no network. */
function room(t: TestContext, now: number, conflict = false) {
  const id = "11111111-1111-4111-8111-111111111111";
  const token = (n: number) => String(n).repeat(64);
  const seat = (n: number) =>
    createHash("sha256").update(id + token(n)).digest("hex").slice(0, 32);
  const { g, start } = game({
    R: seat(1), B: seat(2), red: seat(3), blue: seat(4), watch: seat(5),
  });
  act(g, seat(3), { type: "pact", on: true }, at);
  start();
  g.deadline = now + 60_000;
  const row = {
    id,
    code: "ABCDE",
    version: 7,
    state: { game: g as Game, hostSeen: now, phaseStart: 5 },
    updated_at: new Date(now).toISOString(),
  };
  const env = { ...process.env };
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://rooms.invalid";
  process.env.SUPABASE_SECRET_KEY = "test";
  t.after(() => {
    process.env = env;
  });
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (init.method === "PATCH") {
      if (conflict) {
        conflict = false;
        act(row.state.game, seat(4), { type: "pact", on: true }, now);
        row.version++;
      }
      if (new URL(url).searchParams.get("version") !== `eq.${row.version}`)
        return Response.json([]);
      row.state = JSON.parse(String(init.body)).state;
      row.version++;
    }
    return Response.json([row]);
  });
  const post = async (n: number, version: number, action: Action) => {
    const response = await POST(
      new Request("http://games.invalid/api/room", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: token(n), code: row.code, version, action }),
      }),
    );
    return { status: response.status, body: await response.json() };
  };
  return { row, post, seat };
}

test("the route drops reports from an earlier turn", async (t) => {
  const { row, post, seat } = room(t, Date.now());
  const late = await post(3, 4, { type: "away" });
  assert.match(late.body.error, /Things changed/);
  assert.equal(row.version, 7);
  assert.equal((await post(4, 7, { type: "away" })).status, 400);
  assert.equal(row.version, 7);
  // A teammate's clue in the same turn doesn't make the report stale.
  const clue = await post(1, 7, { type: "clue", count: 1, text: "" });
  assert.equal(clue.body.error, undefined);
  assert.equal(row.version, 8);
  const live = await post(3, 7, { type: "away" });
  assert.equal(live.body.room.away[0].id, seat(3));
  assert.equal(row.version, 9);
});

test("a concurrent opt-in survives a retried report without duplicate alerts", async (t) => {
  const { row, post, seat } = room(t, Date.now(), true);
  const live = await post(3, 7, { type: "away" });
  assert.equal(live.status, 200);
  assert.deepEqual(live.body.room.away.map(({ id }: { id: string }) => id), [seat(3)]);
  assert.ok(row.state.game.pact?.includes(seat(4)));
  assert.equal(row.version, 9);
});

test("opting out works after the turn moves on or runs out of time", async (t) => {
  const { row, post } = room(t, Date.now());
  row.state.game.deadline = Date.now() - 1;
  const out = await post(3, 4, { type: "pact", on: false });
  assert.equal(out.body.error, undefined);
  assert.equal(out.body.room.pact.mine, false);
  assert.ok(!row.state.game.pact);
});
