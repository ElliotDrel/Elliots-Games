// Only the PostgREST room requests and Realtime wire format are simulated.
// PGlite runs the real room migrations, triggers and optimistic version checks.
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";

const { WebSocketServer } = createRequire(import.meta.url)("next/dist/compiled/ws");
const db = new PGlite();
await db.exec(`
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
  create schema auth;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
  create schema realtime;
  create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$
    select pg_notify('room_updates', json_build_object('payload',$1,'event',$2,'topic',$3)::text)
  $$;
`);
// Impostor also extends the hub's session constraint.
for (const file of [
  "20261226000100_rooms.sql",
  "20261227000000_games_hub.sql",
  "20261229000000_impostor_rooms.sql",
]) {
  const migration = new URL(`../../supabase/migrations/${file}`, import.meta.url);
  await db.exec(await readFile(migration, "utf8"));
}

const tables = new Map([
  ["/rest/v1/rooms", "public.rooms"],
  ["/rest/v1/impostor_rooms", "public.impostor_rooms"],
]);

const server = createServer(async (req, res) => {
  const json = (value, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname === "/ready") return json({ ready: true });
    const table = tables.get(url.pathname);
    if (!table) return json({}, 404);
    if (req.headers.apikey !== "paircast-test-server") return json({}, 403);

    function field(name, op = "eq") {
      const filter = url.searchParams.get(name);
      assert(filter?.startsWith(`${op}.`));
      return filter.slice(op.length + 1);
    }

    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    const { rows } = await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      switch (req.method) {
        case "POST":
          return tx.query(`insert into ${table}(id,code,state) values ($1,$2,$3) returning *`, [
            body.id,
            body.code,
            body.state,
          ]);
        case "GET": {
          const key = url.searchParams.has("id") ? "id" : "code";
          return tx.query(`select * from ${table} where ${key}=$1`, [field(key)]);
        }
        case "PATCH":
          return tx.query(`update ${table} set state=$1 where id=$2 and version=$3 returning *`, [
            body.state,
            field("id"),
            field("version"),
          ]);
        case "DELETE":
          return tx.query(`delete from ${table} where updated_at<$1`, [field("updated_at", "lt")]);
        default:
          throw new Error("Unsupported room request");
      }
    });
    if (req.method === "DELETE") {
      res.writeHead(204);
      return res.end();
    }
    if (req.headers.accept?.includes("vnd.pgrst.object")) {
      if (!rows.length)
        return json({ details: "The result contains 0 rows", code: "PGRST116" }, 406);
      return json(rows[0], req.method === "POST" ? 201 : 200);
    }
    return json(rows);
  } catch (error) {
    return json({ code: error.code, message: error.message }, error.code === "23505" ? 409 : 400);
  }
});

// Exchange Phoenix join/leave/heartbeat acknowledgments and deliver version
// notices only to the matching room. State still comes from the real Next API.
const sockets = new WebSocketServer({ server, path: "/realtime/v1/websocket" });
sockets.on("connection", (socket) => {
  socket.topics = new Set();
  socket.on("message", (buffer) => {
    try {
      const [join, ref, topic, event] = JSON.parse(buffer.toString());
      if (event === "phx_join") socket.topics.add(topic);
      if (event === "phx_leave") socket.topics.delete(topic);
      const response = event === "phx_join" ? { postgres_changes: [] } : {};
      if (ref)
        socket.send(JSON.stringify([join, ref, topic, "phx_reply", { status: "ok", response }]));
    } catch {
      socket.close(1003);
    }
  });
  socket.on("error", () => socket.terminate());
});
await db.listen("room_updates", (message) => {
  const { topic, event, payload } = JSON.parse(message);
  const name = `realtime:${topic}`;
  const frame = JSON.stringify([
    null,
    null,
    name,
    "broadcast",
    { type: "broadcast", event, payload },
  ]);
  for (const socket of sockets.clients) {
    if (socket.readyState === 1 && socket.topics.has(name)) socket.send(frame);
  }
});
export const rooms = server.listen(0, "127.0.0.1");
await once(rooms, "listening");
