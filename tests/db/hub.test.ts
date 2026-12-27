import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { setTimeout } from "node:timers/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const alex = randomUUID();
const bob = randomUUID();
const cam = randomUUID();
const roomId = randomUUID();
const denied = { code: "42501" };
const invalid = { code: "22023" };
const collision = { code: "23505" };

async function as(user: string) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
}

async function rpc<T = string>(name: string, ...args: unknown[]): Promise<T> {
  const values = args.map((_, i) => `$${i + 1}`).join(",");
  const { rows } = await db.query<{ result: T }>(
    `select public.hub_${name}(${values}) as result`,
    args,
  );
  return rows[0].result;
}

function snapshot(before: number | null = null) {
  return rpc<{
    groups: {
      id: string;
      name: string;
      members: string[];
      players: { id: string; name: string; userId: string | null }[];
      claims: { playerId: string; userId: string }[];
    }[];
    sessions: { id: string; ownerId: string; groupId: string | null; data: unknown }[];
    next: number | null;
  }>("snapshot", before);
}

before(async () => {
  // Model Supabase's liberal default grants to test both RLS and RPC privileges.
  await db.exec(`
    create role authenticated;
    create role anon;
    create role service_role bypassrls;
    alter default privileges grant execute on functions to anon, authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid
    $$;
    create schema realtime;
    create function realtime.send(jsonb,text,text,boolean) returns void
      language sql as $$ select $$;
  `);
  await db.query("insert into auth.users values ($1),($2),($3)", [alex, bob, cam]);
  const migration = (file: string) => readFile(`supabase/migrations/${file}`, "utf8");
  await db.exec(await migration("20261226000100_rooms.sql"));
  await db.query("insert into public.rooms(id,code) values ($1,'ABCDE')", [roomId]);
  await db.exec(await migration("20261227000000_games_hub.sql"));
});

after(async () => db.close());

test("no direct table access, no anonymous RPCs, original room and version trigger intact", async () => {
  await db.exec("reset role");
  const result = await db.query(
    "update public.rooms set state = '{}' where id=$1 returning code,version::int",
    [roomId],
  );
  assert.deepEqual(result.rows, [{ code: "ABCDE", version: 1 }]);
  const rls = await db.query(
    "select bool_and(relrowsecurity) enabled from pg_class where relnamespace='games_hub'::regnamespace and relkind='r'",
  );
  assert.deepEqual(rls.rows, [{ enabled: true }]);
  await db.exec("set role anon");
  await assert.rejects(snapshot(), denied);
  await assert.rejects(rpc("snapshot"), denied);
  await assert.rejects(rpc("join", randomUUID()), denied);
  await as("");
  await assert.rejects(snapshot(), denied);
  await as(alex);
  for (const table of [
    "public.rooms",
    "games_hub.sessions",
    "games_hub.groups",
    "games_hub.members",
    "games_hub.players",
    "games_hub.claims",
    "games_hub.invites",
  ]) {
    await assert.rejects(db.query(`select * from ${table}`), denied);
  }
});

test("roster and group names follow the same whitespace rules as String.trim()", async () => {
  await as(alex);
  const id = randomUUID();
  const padding = "\r\t \n\u00a0\u2003\ufeff";
  await assert.rejects(rpc("create_group", id, padding), { code: "23514" });
  await rpc("create_group", id, `${padding}Game Night${padding}`);
  await assert.rejects(rpc("add_player", id, randomUUID(), padding), { code: "23514" });
  await rpc("add_player", id, randomUUID(), `${padding}Jo Lee${padding}`);
  const group = (await snapshot()).groups.find((g) => g.id === id);
  assert.equal(group?.name, "Game Night");
  assert.equal(group?.players[0].name, "Jo Lee");
});

test("guest names may repeat but only a second group member can approve a pending claim", async () => {
  await as(alex);
  const id = randomUUID(),
    p = randomUUID(),
    q = randomUUID();
  const roster = [
    { id: p, name: "Jo" },
    { id: q, name: "Jo" },
  ];
  const group = async () => (await snapshot()).groups.find((g) => g.id === id);
  await assert.rejects(rpc("create_group", id, "Friday", [{ id: p, name: " " }]), {
    code: "23514",
  });
  assert.equal(await group(), undefined);
  for (let n = 0; n < 2; n++) {
    assert.equal(await rpc("create_group", id, "Friday", roster), id);
    assert.equal(await rpc("add_player", id, q, "Jo"), q);
  }
  assert.equal((await group())?.players.length, 2);
  const token = await rpc("invite", id);
  await rpc("claim", id, p);
  await assert.rejects(rpc("approve", id, p, alex), denied);
  await as(bob);
  assert.equal(await group(), undefined);
  await assert.rejects(rpc("create_group", id, "forged"), collision);
  await assert.rejects(rpc("claim", id, p), denied);
  await assert.rejects(rpc("approve", id, p, alex), denied);
  await assert.rejects(rpc("invite", id), denied);
  await assert.rejects(rpc("add_player", id, randomUUID(), "Fake"), denied);
  await assert.rejects(rpc("join", randomUUID()), invalid);
  assert.equal(await rpc("join", token), id);
  assert.equal(await rpc("join", token), id);
  assert.equal((await group())?.members.length, 2);
  await assert.rejects(rpc("approve", id, q, alex), invalid);
  await rpc("claim", id, p);
  await rpc("approve", id, p, alex);
  assert.deepEqual((await group())?.claims, []);
  assert.equal((await group())?.players.find((player) => player.id === p)?.userId, alex);
  await assert.rejects(rpc("claim", id, p), invalid);
  await rpc("claim", id, q);
  assert.deepEqual((await group())?.claims, [{ playerId: q, userId: bob }]);
  await as(alex);
  await assert.rejects(rpc("claim", id, q), invalid);
  await rpc("remove_member", id, bob);
  assert.deepEqual((await group())?.claims, []);
  await assert.rejects(rpc("remove_member", id, alex), invalid);
  await as(bob);
  await assert.rejects(rpc("join", token), invalid);
  assert.equal(await group(), undefined);
});

test("links expire and removing an original creator revokes membership and previous links", async () => {
  await as(alex);
  const group = await rpc("create_group", randomUUID(), "Saturday");
  const old = await rpc("invite", group);
  await db.exec("reset role");
  await db.query(
    "update games_hub.invites set expires_at=now()-interval '1 second' where group_id=$1",
    [group],
  );
  await as(cam);
  await assert.rejects(rpc("join", old), invalid);
  await as(alex);
  const current = await rpc("invite", group);
  await as(cam);
  await rpc("join", current);
  await rpc("remove_member", group, alex);
  await as(alex);
  await assert.rejects(rpc("join", current), invalid);
  await assert.rejects(rpc("invite", group), denied);
});

test("invite issuance and redemption check elapsed time within a transaction", async () => {
  await as(alex);
  const id = await rpc("create_group", randomUUID(), "Long transaction");
  await db.exec("begin");
  try {
    // Advance the wall clock while transaction_timestamp() stays fixed.
    await setTimeout(5);
    const token = await rpc("invite", id);
    await db.exec("reset role");
    const result = await db.query(
      "select expires_at > now() + interval '7 days' as fresh from games_hub.invites where group_id=$1",
      [id],
    );
    assert.deepEqual(result.rows, [{ fresh: true }]);
    await db.query("update games_hub.invites set expires_at=clock_timestamp() where group_id=$1", [
      id,
    ]);
    await as(cam);
    await assert.rejects(rpc("join", token), invalid);
  } finally {
    await db.exec("rollback");
  }
});

test("replays are immutable, idempotent, private until assigned, and visible to late joiners", async () => {
  await as(alex);
  const game = randomUUID(),
    other = randomUUID();
  const group = await rpc("create_group", randomUUID(), "Sunday");
  const data = {
    id: game,
    game: "mafia",
    players: [],
    events: [{ move: 1 }, { vote: "red" }, { move: 2 }],
    scores: [5, 9],
  };
  await assert.rejects(rpc("save", other, data, group), { code: "23514" });
  await assert.rejects(rpc("save", other, { ...data, id: other, game: null }, group), {
    code: "23514",
  });
  await assert.rejects(
    rpc("save", other, { ...data, id: other, events: ["x".repeat(1048576)] }, group),
    { code: "23514" },
  );
  const gameRecord = async () => (await snapshot()).sessions.find((s) => s.id === game);
  await rpc("save", game, data, null);
  await rpc("save", game, data, null);
  await assert.rejects(rpc("save", game, { ...data, events: [] }, null), collision);
  await rpc("save", other, { ...data, id: other }, group);
  const token = await rpc("invite", group);
  await as(bob);
  await assert.rejects(rpc("save", game, data, null), collision);
  await assert.rejects(rpc("save", randomUUID(), data, group), denied);
  await rpc("join", token);
  assert.equal(await gameRecord(), undefined);
  assert.deepEqual((await snapshot()).sessions.find((s) => s.id === other)?.data, {
    ...data,
    id: other,
  });
  await assert.rejects(rpc("assign", game, group), denied);
  await as(alex);
  await rpc("assign", game, group);
  await rpc("assign", game, group);
  await rpc("save", game, data, null);
  await rpc("save", game, data, group);
  await assert.rejects(
    rpc("assign", game, await rpc("create_group", randomUUID(), "Other")),
    denied,
  );
  await as(bob);
  assert.deepEqual(await gameRecord(), { id: game, ownerId: alex, groupId: group, data });
  await rpc("remove_member", group, alex);
  await as(alex);
  assert.equal(await gameRecord(), undefined);
  await assert.rejects(rpc("save", game, data, group), denied);
});

test("snapshot cursor handles tied timestamps, hidden rows, retries, new saves and removal", async () => {
  const reader = randomUUID();
  await db.exec("reset role");
  await db.query("insert into auth.users values ($1)", [reader]);
  await as(alex);
  const group = await rpc("create_group", randomUUID(), "Paginated");
  const token = await rpc("invite", group);
  const ids: string[] = [];
  async function save(shared: boolean) {
    const id = randomUUID();
    await rpc("save", id, { id, game: "mafia", events: [], players: [] }, shared ? group : null);
    if (shared) ids.unshift(id);
  }
  // now() is constant throughout this transaction.
  await db.exec("begin");
  for (let i = 0; i < 40; i++) {
    await save(true);
    if (i % 3 === 0) await save(false);
  }
  await db.exec("commit");
  await as(reader);
  await rpc("join", token);
  const first = await snapshot();
  assert.deepEqual(
    first.groups.map((g) => g.id),
    [group],
  );
  assert.deepEqual(
    first.sessions.map((s) => s.id),
    ids.slice(0, 20),
  );
  assert.ok(first.next);
  const second = await snapshot(first.next);
  assert.deepEqual(second.groups, []);
  assert.equal(second.next, null);
  assert.deepEqual(
    second.sessions.map((s) => s.id),
    ids.slice(20),
  );
  await save(true);
  assert.deepEqual(await snapshot(first.next), second);
  const fresh = await snapshot();
  assert.ok(fresh.next);
  const middle = await snapshot(fresh.next);
  assert.ok(middle.next && middle.next < fresh.next);
  const last = await snapshot(middle.next);
  assert.equal(last.next, null);
  assert.deepEqual(
    [...fresh.sessions, ...middle.sessions, ...last.sessions].map((s) => s.id),
    ids,
  );
  await as(alex);
  await rpc("remove_member", group, reader);
  await as(reader);
  assert.deepEqual(await snapshot(first.next), { groups: [], sessions: [], next: null });
});
