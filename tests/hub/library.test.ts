import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  empty,
  enqueue,
  type Match,
  newGroup,
  replayData,
  type Result,
  results,
  standings,
  validMatch,
} from "../../lib/hub/model";
import { moveProgress } from "../../lib/hub/guest";
import { transact } from "../../lib/hub/storage";
import { type Rpc, reconcile } from "../../lib/hub/sync";

function play(): Result {
  const id = crypto.randomUUID();
  return {
    id,
    groupId: null,
    ownerId: null,
    data: {
      id,
      game: "mafia",
      startedAt: 1,
      endedAt: 3000,
      players: [{ name: "Alex", won: true, role: "Doctor" }],
      events: Array.from({ length: 60 }, (_, i) => ({
        at: i + 1,
        label: "Vote",
        detail: String(i),
      })),
    },
  };
}

const add = (user: string, groups: string[], games: string[] = []) =>
  transact(user, (account, guest) => moveProgress(guest, account, user, { groups, games }), true);

test("only picked guest progress moves, once, and keeps the guest profile", async () => {
  const game = play();
  const mine = play();
  const theirs = play();
  const group = newGroup(" Friday ", ["Alex", "Ben"]);
  const late = { id: crypto.randomUUID(), name: "Cal", userId: null };
  await transact(null, (s) => {
    enqueue(s, { kind: "create", group });
    enqueue(s, { kind: "save", result: game });
    enqueue(s, { kind: "assign", id: game.id, groupId: group.id });
    enqueue(s, { kind: "player", groupId: group.id, player: late });
    for (const result of [mine, theirs]) enqueue(s, { kind: "save", result });
  });
  const before = await transact(null);
  assert.ok(before.guestId);
  // Reading an account, as sign-in does, claims nothing.
  assert.deepEqual(await transact("a"), empty());
  assert.deepEqual(await transact(null), before);

  const [first, second] = await Promise.allSettled([
    add("a", [group.id], [mine.id]),
    add("b", [group.id], [mine.id]),
  ]);
  assert.equal(first.status, "fulfilled");
  assert.equal(second.status, "rejected");
  const a = await transact("a");
  const b = await transact("b");
  assert.deepEqual(b, empty());
  const left = await transact(null);
  assert.equal(left.guestId, before.guestId);
  assert.deepEqual(left.groups, []);
  assert.deepEqual(left.sessions, [theirs]);
  assert.deepEqual(left.pending, [{ kind: "save", result: theirs }]);
  assert.deepEqual(new Set(left.moved), new Set([game.id, mine.id]));
  assert.equal(a.groups[0].name, "Friday");
  // Names never link a roster player to the account that added the group.
  assert.deepEqual(
    a.groups[0].players.map((p) => [p.name, p.userId]),
    [["Alex", null], ["Ben", null], ["Cal", null]],
  );
  assert.deepEqual(
    a.sessions.map((s) => [s.id, s.groupId, s.ownerId]),
    [[mine.id, null, "a"], [game.id, group.id, "a"]],
  );
  assert.deepEqual(a.sessions[1].data.events, game.data.events);
  assert.equal(a.pending.length, 3);
});

test("adding guest games to an existing account keeps its saves, survives failure and dedupes", async () => {
  const user = "existing";
  const old = play();
  const game = play();
  const group = newGroup("Friday", ["Alex"]);
  const theirs = newGroup("Friday", ["Alex"]);
  game.groupId = group.id;
  await transact(user, (s) => {
    enqueue(s, { kind: "create", group: theirs });
    enqueue(s, { kind: "save", result: old });
  });
  await transact(null, (s) => {
    Object.assign(s, empty());
    enqueue(s, { kind: "create", group });
    enqueue(s, { kind: "save", result: game });
    // A retry left a guest copy of a game this account already has.
    enqueue(s, { kind: "save", result: old });
  });
  const guest = await transact(null);
  const account = await transact(user);
  await assert.rejects(
    transact(
      user,
      (a, g) => {
        moveProgress(g, a, user, { groups: [group.id], games: [old.id] });
        throw new Error("Account changed.");
      },
      true,
    ),
    /Account changed/,
  );
  assert.deepEqual(await transact(null), guest);
  assert.deepEqual(await transact(user), account);

  const saved = await add(user, [group.id], [old.id]);
  // Same names, two groups: nothing merges by name.
  assert.deepEqual(saved.groups.map((g) => g.id), [theirs.id, group.id]);
  assert.deepEqual(saved.sessions.map((s) => s.id), [game.id, old.id]);
  assert.equal(saved.pending.length, 4);
  assert.deepEqual((await transact(null)).pending, []);

  // Losing the response after the first upload repeats the same IDs, not new ones.
  const sent: unknown[] = [];
  let offline = true;
  const call: Rpc = async (name, args) => {
    assert.ok(!JSON.stringify(args).includes(guest.guestId as string));
    if (name === "hub_snapshot") return { groups: saved.groups, sessions: saved.sessions };
    sent.push(args.p_group && name === "hub_create_group" ? args.p_group : args.p_id);
    if (offline && sent.length === 2) throw new Error("offline");
  };
  await assert.rejects(reconcile(user, call), /offline/);
  assert.equal((await transact(user)).pending.length, 4);
  offline = false;
  const synced = await reconcile(user, call);
  assert.deepEqual(sent, [theirs.id, old.id, theirs.id, old.id, group.id, game.id]);
  assert.equal(synced.pending.length, 0);
  assert.equal(synced.sessions.length, 2);
});

test("concurrent tabs don't overwrite one another, failed edits are atomic", async () => {
  await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      transact("shared", (s) => enqueue(s, { kind: "create", group: newGroup(String(i), []) })),
    ),
  );
  await assert.rejects(
    transact("shared", (s) => {
      s.groups = [];
      newGroup(" ", []);
    }),
  );
  assert.equal((await transact("shared")).groups.length, 8);
});

test("network loss preserves the queue; sync keeps late edits and excludes malformed records", async () => {
  const user = "offline";
  const game = play();
  await transact(user, (s) => enqueue(s, { kind: "save", result: game }));
  await assert.rejects(
    reconcile(user, async () => {
      throw new Error("offline");
    }),
  );
  assert.equal((await transact(user)).pending.length, 1);
  const calls: string[] = [];
  const fake: Rpc = async (name) => {
    calls.push(name);
    if (name === "hub_snapshot") {
      await transact(user, (s) => enqueue(s, { kind: "create", group: newGroup("Late", []) }));
      return { groups: [], sessions: [game, { id: "bad", data: {} }] };
    }
  };
  const synced = await reconcile(user, fake);
  assert.deepEqual(calls, ["hub_save", "hub_snapshot"]);
  assert.equal(synced.pending.length, 1);
  assert.equal(synced.groups[0].name, "Late");
  assert.deepEqual(synced.sessions, [game]);
});

test("a revoked group cannot retain its roster or accidentally receive a later game", async () => {
  const user = "removed";
  const game = play();
  game.groupId = "gone";
  await transact(user, (s) => {
    s.groups = [{ ...newGroup("Gone", ["Sam"]), id: "gone" }];
  });
  await transact(user, (s) => enqueue(s, { kind: "save", result: game }));
  const writes: unknown[] = [];
  const saved = await reconcile(user, async (name, args) => {
    if (name === "hub_save") {
      writes.push(args.p_group);
      if (args.p_group) throw Object.assign(new Error("Membership required"), { code: "42501" });
    }
    return { groups: [], sessions: [{ ...game, groupId: null }] };
  });
  assert.deepEqual(writes, ["gone", null]);
  assert.deepEqual(saved.groups, []);
  assert.equal(saved.sessions[0].groupId, null);
});

test("multiple seats in one match count once per group; rematches still count", () => {
  const a = play();
  a.data.matchId = "same";
  a.groupId = "friends";
  const b = structuredClone(a);
  b.id = b.data.id = crypto.randomUUID();
  const c = play();
  c.data.matchId = "rematch";
  c.groupId = a.groupId;
  const history = [a, b, c];
  assert.equal(results(history).length, 2);
  assert.equal(standings(history, "mafia")[0].wins, 2);
  assert.equal(standings(history, "paircast").length, 0);
  assert.equal(validMatch({ ...a.data, events: [null] } as unknown as Match), false);
});

test("late snapshots never erase a different tab's subsequent queued game", async () => {
  const user = "racing";
  const game = play();
  const latest = play();
  await transact(user, (s) => enqueue(s, { kind: "save", result: game }));
  const race = await reconcile(user, async (name) => {
    if (name !== "hub_snapshot") return;
    await reconcile(user, async () => ({ groups: [], sessions: [game] }));
    await transact(user, (s) => enqueue(s, { kind: "save", result: latest }));
    return { groups: [], sessions: [] };
  });
  assert.equal(race.pending.length, 1);
  assert.deepEqual(race.sessions, [latest, game]);
});

test("a lost shared save response followed by removal keeps a retriable personal copy", async () => {
  const user = "lost-response";
  const game = play();
  game.groupId = "old";
  await transact(user, (s) => enqueue(s, { kind: "save", result: game }));
  await assert.rejects(
    reconcile(user, async (name) => {
      assert.equal(name, "hub_save");
      throw new Error("Lost response after commit");
    }),
    /Lost response/,
  );
  assert.equal((await transact(user)).pending.length, 1);
  const saved = await reconcile(user, async (name, args) => {
    if (name === "hub_save" && args.p_group)
      throw Object.assign(new Error("Membership required"), { code: "42501" });
    return { groups: [], sessions: [] };
  });
  assert.equal(saved.sessions[0].groupId, null);
  assert.notEqual(saved.sessions[0].id, game.id);
  assert.equal(saved.sessions[0].data.id, saved.sessions[0].id);
  assert.deepEqual(saved.sessions[0].data.events, game.data.events);
  assert.equal(saved.pending.length, 1);
});

for (const code of ["23514", "22P05"])
  test(`size or encoding rejection stays local without blocking the next upload: ${code}`, async () => {
    const user = `oversize${code}`;
    const large = play(),
      other = play();
    await transact(user, (s) => {
      enqueue(s, { kind: "save", result: large });
      enqueue(s, { kind: "save", result: other });
    });
    const attempted: unknown[] = [];
    const saved = await reconcile(user, async (name, args) => {
      if (name === "hub_save") attempted.push(args.p_id);
      if (name === "hub_save" && args.p_id === large.id)
        throw Object.assign(new Error("too large"), { code });
      return { groups: [], sessions: [other] };
    });
    assert.deepEqual(attempted, [large.id, other.id]);
    assert.deepEqual(saved.sessions, [large, other]);
    assert.equal(saved.pending.length, 1);
  });

test("matching names retain separate standings through seat changes", async () => {
  const { withRoster } = await import("../../lib/hub/model");
  const group = newGroup("Table", ["Jo", "Jo"]);
  const first = play();
  first.groupId = group.id;
  first.data.players = [
    { name: "Jo", won: true },
    { name: "Jo", won: false },
  ];
  assert.equal(standings([first]).length, 2);
  first.data = withRoster(first.data, group);
  const second = play();
  second.groupId = group.id;
  second.data.players = [...first.data.players].reverse();
  const rows = standings([first, second]);
  assert.deepEqual(
    rows.map((r) => [r.played, r.wins]),
    [
      [2, 2],
      [2, 0],
    ],
  );
});

test("seats with stale roster IDs deduplicate, assigned personal matches use current roster", async () => {
  const { withRoster } = await import("../../lib/hub/model");
  const group = newGroup("Room", ["Jo", "Kim"]);
  const first = play();
  first.groupId = group.id;
  first.data.game = "paircast";
  first.data.matchId = "shared";
  first.data.players = [
    { name: "Jo", won: true },
    { name: "Kim", won: false },
  ];
  const second = structuredClone(first);
  second.id = second.data.id = crypto.randomUUID();
  second.data = withRoster(second.data, group);
  second.data.players.reverse();
  assert.deepEqual(results([first, second]), [second]);
  delete first.data.matchId;
  assert.deepEqual(
    standings(results([first, second], [group])).map((r) => r.played),
    [2, 2],
  );
  group.players[1].name = "Jo";
  first.data.players = [{ name: "Jo" }, { name: "Jo", playerId: group.players[0].id }];
  assert.equal(withRoster(first.data, group).players[0].playerId, group.players[1].id);
});

test("reassigning a recovered replay resolves IDs only in the destination roster", async () => {
  const { withRoster } = await import("../../lib/hub/model");
  const group = newGroup("Friday", ["Alex"]);
  const game = play();
  game.data.players[0].playerId = "foreign";
  game.data.players.push({ name: "Missing", playerId: "also foreign" });
  const next = withRoster(game.data, group);
  assert.equal(next.players[0].playerId, group.players[0].id);
  assert.equal(next.players[1].playerId, undefined);
  assert.equal(validMatch({ ...next, players: [{ name: "  " }] }), false);
  assert.equal(validMatch({ ...next, players: [{ name: "🚲".repeat(100) }] }), true);
});

test("fetch all history pages; deferred assignments stay personal while membership is revoked", async () => {
  const user = "pages";
  const a = play(),
    b = play();
  await transact(user, (s) => enqueue(s, { kind: "assign", groupId: "lost", id: a.id }));
  const saved = await reconcile(user, async (name, args) => {
    if (name === "hub_assign") throw Object.assign(new Error("Denied"), { code: "42501" });
    if (args.p_before === 12) return { sessions: [b], groups: [], next: null };
    return { sessions: [a], groups: [], next: 12 };
  });
  assert.deepEqual(saved.sessions, [a, b]);
  assert.equal(saved.pending.length, 1);
});

test("a rejected personal fallback cannot block the following upload", async () => {
  const bad = play(),
    good = play();
  bad.groupId = "expired";
  await transact("fallback", (s) => {
    for (const result of [bad, good]) enqueue(s, { kind: "save", result });
  });
  const writes: unknown[] = [];
  const saved = await reconcile("fallback", async (name, args) => {
    if (name === "hub_snapshot") return { groups: [], sessions: [good] };
    writes.push(args.p_id);
    if (args.p_id === bad.id)
      throw Object.assign(new Error("Rejected"), { code: args.p_group ? "42501" : "23514" });
  });
  assert.deepEqual(writes, [bad.id, bad.id, good.id]);
  assert.deepEqual(saved.pending, [{ kind: "save", result: { ...bad, groupId: null } }]);
  assert.deepEqual(saved.sessions, [{ ...bad, groupId: null }, good]);
});

test("replays omit extra live state and reject a second seat for the same roster ID", () => {
  const { data } = play();
  const live = {
    ...data,
    token: "secret",
    players: [{ ...data.players[0], seat: "secret" }],
    events: data.events.map((event) => ({ ...event, invite: "secret" })),
  };
  assert.deepEqual(JSON.parse(JSON.stringify(replayData(live))), data);
  data.players = [
    { name: "Alex", playerId: "A" },
    { name: "Kim", playerId: "A" },
  ];
  assert.equal(validMatch(data), false);
});
