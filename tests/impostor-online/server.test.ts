import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import type { Game } from "@/games/impostor-online/game";
import type { Action, View } from "@/games/impostor-online/types";
import { roomServer } from "./fixture";

let server: Awaited<ReturnType<typeof roomServer>>;
before(async () => {
  server = await roomServer();
});
after(() => server.db.close());

type Reply = { status: number; room: View; error?: string; left?: boolean; text: string };
const token = () => randomBytes(32).toString("hex");
let order = 0;
async function call(body: object): Promise<Reply> {
  // Like a phone, number each action unless the test repeats one on purpose.
  const res = await server.raw(
    JSON.stringify("action" in body ? { order: ++order, ...body } : body),
  );
  assert.equal(res.headers.get("cache-control"), "no-store");
  const text = await res.text();
  return { ...JSON.parse(text), status: res.status, text };
}
async function state(code: string) {
  const { rows } = await server.db.query<{ state: { game: Game }; version: number }>(
    "select state, version::int from public.impostor_rooms where code=$1",
    [code],
  );
  return { game: rows[0].state.game, version: rows[0].version };
}
async function party(size: number) {
  const tokens = Array.from({ length: size }, token);
  const { room } = await call({ token: tokens[0], name: "Player 0" });
  for (let i = 1; i < size; i++)
    assert.equal(
      (await call({ token: tokens[i], code: room.code, name: `Player ${i}` })).status,
      200,
    );
  const { code } = room;
  const get = (i: number) => call({ token: tokens[i], code });
  const send = async (i: number, action: Action) =>
    call({ token: tokens[i], code, action, version: (await get(i)).room.version });
  return { tokens, code, id: room.id, get, send };
}

test("browsers can't read rooms, and change notices carry only a version", async () => {
  const { id } = await party(3);
  for (const role of ["anon", "authenticated"]) {
    await server.db.exec(`set role ${role}`);
    for (const sql of ["select * from", "delete from"])
      await assert.rejects(server.db.query(`${sql} public.impostor_rooms`), { code: "42501" });
    await server.db.exec("reset role");
  }
  const { rows } = await server.db.query<{ payload: object }>(
    "select payload from realtime.sent where topic=$1",
    [`room:${id}`],
  );
  assert(rows.length >= 3);
  for (const { payload } of rows) assert.deepEqual(Object.keys(payload), ["version"]);
});

test("replies never contain a token, another card or the server's state", async () => {
  const p = await party(5);
  const rules = (await p.get(0)).room.settings;
  await p.send(0, { type: "settings", settings: { ...rules, mode: "question" } });
  await p.send(0, { type: "start" });
  const { game } = await state(p.code);
  assert(game.deal);
  for (let i = 0; i < 5; i++) {
    const { text, room } = await p.get(i);
    const fake = game.deal.impostors.includes(room.me);
    assert(text.includes(JSON.stringify(fake ? game.deal.prompt.alt : game.deal.prompt.text)));
    assert(!text.includes(JSON.stringify(fake ? game.deal.prompt.text : game.deal.prompt.alt)));
    for (const secret of [...p.tokens, "hostSeen", "phaseStart", "used"])
      assert(!text.includes(secret));
  }
  assert(!JSON.stringify((await state(p.code)).game).includes(p.tokens[0]));
  // Someone else's public id is not a way into their seat.
  const { room } = await p.get(0);
  const stolen = await call({ token: room.seats[1].id.repeat(2), code: p.code });
  assert.equal(stolen.status, 403);
  assert.equal(stolen.room, undefined);
});

test("a repeated create or join returns the same seat", async () => {
  const host = token();
  const first = await call({ token: host, name: "Ana" });
  const again = await call({ token: host, name: "Ana" });
  assert.equal(again.room.id, first.room.id);
  assert.equal(again.room.code, first.room.code);
  const guest = { token: token(), code: first.room.code, name: "Bo" };
  await call(guest);
  const { room } = await call(guest);
  assert.deepEqual(
    room.seats.map((s) => s.name),
    ["Ana", "Bo"],
  );
  assert.equal((await call({ ...guest, token: token() })).status, 400);
});

test("twelve phones answer and vote at once without losing or doubling any", async () => {
  const p = await party(12);
  const everyone = p.tokens.map((_, i) => i);
  const rules = (await p.get(0)).room.settings;
  await p.send(0, { type: "settings", settings: { ...rules, mode: "question", impostors: 1 } });
  const { room } = await p.send(0, { type: "start" });
  const { version, code } = room;
  const all = (action: (i: number) => Action, at: number) => {
    const first = order + 1;
    order += everyone.length;
    return Promise.all(
      // Every phone sends twice, like a retry after a lost reply.
      [...everyone, ...everyone].map((i) =>
        call({ token: p.tokens[i], code, version: at, order: first + i, action: action(i) }),
      ),
    );
  };
  for (const reply of await all((i) => ({ type: "answer", text: `From ${i}` }), version))
    assert.equal(reply.error, undefined);
  let { game } = await state(code);
  assert.equal(game.phase, "talk");
  assert.deepEqual(
    Object.values(game.deal?.answers ?? {}).sort(),
    everyone.map((i) => `From ${i}`).sort(),
  );
  const voting = (await p.send(0, { type: "advance" })).room;
  const ids = voting.seats.map((s) => s.id);
  for (const reply of await all((i) => ({ type: "vote", ids: [ids[i ? 0 : 1]] }), voting.version))
    assert.equal(reply.error, undefined);
  ({ game } = await state(code));
  assert.equal(game.phase, "results");
  assert.equal(Object.keys(game.deal?.votes ?? {}).length, 12);
  assert.deepEqual((await p.get(3)).room.result?.accused, [ids[0]]);
  // Points land once, however many times the last vote arrived.
  assert(game.seats.every((s) => s.score <= 2));
});

test("late and repeated host taps can't skip a phase or deal twice", async () => {
  const p = await party(3);
  const lobby = (await p.get(0)).room;
  const start = {
    token: p.tokens[0],
    code: p.code,
    version: lobby.version,
    order: ++order,
    action: { type: "start" },
  };
  const a = await call(start);
  const b = await call(start);
  assert.equal(b.error, undefined);
  assert.equal(b.room.round, 1);
  assert.deepEqual(b.room.card, a.room.card);
  const advance = {
    ...start,
    version: a.room.version,
    order: ++order,
    action: { type: "advance" },
  };
  assert.equal((await call(advance)).room.phase, "vote");
  assert.equal((await call(advance)).room.phase, "vote");
  const early = await call({
    ...advance,
    order: ++order,
    token: p.tokens[1],
    action: { type: "vote", ids: [lobby.host] },
  });
  assert.match(early.error ?? "", /moved on/);
  assert.deepEqual((await state(p.code)).game.deal?.votes, {});
});

test("a returning player gets their own card and vote back", async () => {
  const p = await party(4);
  await p.send(0, { type: "start" });
  const before = (await p.get(2)).room.card;
  assert.deepEqual((await p.get(2)).room.card, before);
  await p.send(0, { type: "advance" });
  const { room } = await p.get(2);
  const target = room.seats[0].id;
  await p.send(2, { type: "vote", ids: [target] });
  assert.deepEqual((await p.get(2)).room.votes, [target]);
  assert.deepEqual((await p.get(1)).room.votes, []);
});

test("someone can take over only once the host has gone quiet", async () => {
  const p = await party(3);
  assert.equal((await p.get(1)).room.canTakeHost, false);
  assert.match((await p.send(1, { type: "takeHost" })).error ?? "", /still here/);
  await server.db.query(
    "update public.impostor_rooms set state=jsonb_set(state,'{hostSeen}','0') where code=$1",
    [p.code],
  );
  assert.equal((await p.get(1)).room.canTakeHost, true);
  const { room } = await p.send(1, { type: "takeHost" });
  assert.equal(room.host, room.me);
});

test("leaving frees the seat, and a removed player is told", async () => {
  const p = await party(4);
  assert.equal((await p.send(3, { type: "leave" })).left, true);
  assert.equal((await p.get(3)).status, 403);
  const { room } = await p.get(0);
  await p.send(0, { type: "remove", id: room.seats[1].id });
  assert.equal((await p.get(1)).status, 403);
  assert.equal((await p.get(0)).room.seats.length, 2);
});

test("bad requests are refused before they reach a room", async () => {
  const { code } = await party(3);
  const cases: [string, number][] = [
    ["{", 400],
    ["null", 401],
    [JSON.stringify({ token: "short", name: "A" }), 401],
    [JSON.stringify({ token: token() }), 400],
    [JSON.stringify({ token: token(), code: "abc" }), 400],
    [JSON.stringify({ token: token(), code: "ZZZZZ" }), 404],
    [JSON.stringify({ token: token(), code }), 403],
    [JSON.stringify({ token: token(), code, name: 5 }), 400],
    [JSON.stringify({ token: token(), code, name: "x".repeat(17) }), 400],
    [JSON.stringify({ token: token(), code, action: 1 }), 400],
    [JSON.stringify({ token: token(), code, action: { type: "leave" } }), 400],
    ["x".repeat(5000), 413],
  ];
  for (const [body, status] of cases)
    assert.equal((await server.raw(body)).status, status, body.slice(0, 80));
  assert.equal((await server.raw("{}", "text/plain")).status, 415);
});

async function expire(code: string) {
  await server.settled();
  await server.db.exec("alter table public.impostor_rooms disable trigger all");
  try {
    await server.db.query(
      "update public.impostor_rooms set updated_at=now()-interval '25 hours' where code=$1",
      [code],
    );
  } finally {
    await server.db.exec("alter table public.impostor_rooms enable trigger all");
  }
}

test("retrying a create after expiry opens a fresh, usable room", async () => {
  const p = await party(3);
  await expire(p.code);
  const request = { token: p.tokens[0], name: "Again" };
  const { room } = await call(request);
  assert.deepEqual(
    room.seats.map((s) => s.name),
    ["Again"],
  );
  assert.equal((await call(request)).room.code, room.code);
  assert.equal((await call({ code: room.code, token: request.token })).status, 200);
});

test("expired rooms close at once and are cleared by the next one", async () => {
  const p = await party(3);
  await expire(p.code);
  assert.equal((await p.get(0)).status, 404);
  await call({ token: token(), name: "New" });
  await server.settled();
  const { rows } = await server.db.query("select 1 from public.impostor_rooms where code=$1", [
    p.code,
  ]);
  assert.equal(rows.length, 0);
});

test("history accepts Impostor and every game it accepted before", async () => {
  const save = (game: string, extra = {}) => {
    const id = randomUUID();
    return server.db.query("insert into games_hub.sessions(id,owner_id,data) values ($1,$1,$2)", [
      id,
      { id, game, players: [], events: [], ...extra },
    ]);
  };
  for (const game of ["manic-minute", "mafia", "night-shift", "paircast", "impostor"])
    await save(game);
  await assert.rejects(save("unknown"), { code: "23514" });
  await assert.rejects(save("impostor", { players: null }), { code: "23514" });
});

test("an old request that arrives late can't undo a newer one", async () => {
  const p = await party(3);
  const rules = (await p.get(0)).room.settings;
  await p.send(0, { type: "settings", settings: { ...rules, mode: "question" } });
  let { version } = (await p.send(0, { type: "start" })).room;
  const post = (i: number, at: number, action: Action) =>
    call({ token: p.tokens[i], code: p.code, version, order: at, action });
  const at = order + 1;
  order += 10;
  await post(1, at, { type: "answer", text: "first" });
  // The phone never heard back, so the edit carries the same version.
  await post(1, at + 1, { type: "answer", text: "second" });
  const late = await post(1, at, { type: "answer", text: "first" });
  assert.equal(late.error, undefined);
  assert.equal(late.room.answer, "second");
  assert.equal(late.room.order, at + 1);
  await post(0, at, { type: "answer", text: "a" });
  await post(2, at, { type: "answer", text: "b" });
  const { room } = await p.send(0, { type: "advance" });
  version = room.version;
  const [host, , third] = room.seats.map((s) => s.id);
  await post(1, at + 11, { type: "vote", ids: [host] });
  await post(1, at + 12, { type: "vote", ids: [third] });
  assert.deepEqual((await post(1, at + 11, { type: "vote", ids: [host] })).room.votes, [third]);
});

test("a phone that was away for a rematch still receives the finished round", async () => {
  const p = await party(3);
  const rules = (await p.get(0)).room.settings;
  await p.send(0, { type: "settings", settings: { ...rules, mode: "question" } });
  await p.send(0, { type: "start" });
  for (const i of [0, 1, 2]) await p.send(i, { type: "answer", text: `From ${i}` });
  const { seats } = (await p.send(0, { type: "advance" })).room;
  for (const i of [0, 1, 2]) await p.send(i, { type: "vote", ids: [seats[(i + 1) % 3].id] });
  await p.send(0, { type: "start" });
  const { room } = await p.get(2);
  assert.equal(room.phase, "answer");
  assert.deepEqual(
    room.replays.map((r) => r.round),
    [1],
  );
  const caughtUp = await call({ token: p.tokens[2], code: p.code, since: 1 });
  assert.deepEqual(caughtUp.room.replays, []);
});
