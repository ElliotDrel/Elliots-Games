import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { createClient } from "@supabase/supabase-js";
import { handle } from "@/games/impostor-online/server";

/**
 * The real migrations, trigger and Supabase client. Only the network between them is
 * replaced: PostgREST requests become the same SQL, run as the server's role.
 */
export async function roomServer() {
  const db = new PGlite();
  await db.exec(`
    create role authenticated;
    create role anon;
    create role service_role bypassrls;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    create schema realtime;
    create table realtime.sent(payload jsonb, event text, topic text, private boolean);
    create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$
      insert into realtime.sent values ($1,$2,$3,$4)
    $$;
  `);
  for (const file of [
    "20261226000100_rooms.sql",
    "20261227000000_games_hub.sql",
    "20261229000000_impostor_rooms.sql",
  ])
    await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));

  const json = (value: unknown, status = 200) => Response.json(value, { status });
  const rest = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.pathname !== "/rest/v1/impostor_rooms") return json({}, 404);
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const filter = (name: string) => url.searchParams.get(name)?.replace(/^\w+\./, "") ?? null;
    try {
      const { rows } = await db.transaction(async (tx) => {
        await tx.exec("set local role service_role");
        if (method === "POST")
          return tx.query(
            "insert into public.impostor_rooms(id,code,state) values ($1,$2,$3) returning *",
            [body.id, body.code, body.state],
          );
        if (method === "PATCH")
          return tx.query(
            "update public.impostor_rooms set state=$1 where id=$2 and version=$3 returning *",
            [body.state, filter("id"), filter("version")],
          );
        if (method === "DELETE")
          return tx.query(
            "delete from public.impostor_rooms where updated_at<$1 and ($2::uuid is null or id=$2)",
            [filter("updated_at"), filter("id")],
          );
        return tx.query(
          "select * from public.impostor_rooms where ($1::text is null or code=$1) and ($2::uuid is null or id=$2)",
          [filter("code"), filter("id")],
        );
      });
      if (method === "DELETE") return new Response(null, { status: 204 });
      const one = new Headers(init?.headers).get("accept")?.includes("vnd.pgrst.object");
      if (!one) return json(rows);
      return rows.length ? json(rows[0]) : json({ code: "PGRST116", details: "0 rows" }, 406);
    } catch (error) {
      const { code, message } = error as { code?: string; message: string };
      return json({ code, message }, code === "23505" ? 409 : 400);
    }
  };
  const client = createClient("http://rooms.test", "test-server-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: rest },
  });
  const deferred: Promise<void>[] = [];
  const raw = (body: string, type = "application/json") =>
    handle(
      new Request("http://games.test/api/impostor", {
        method: "POST",
        headers: { "Content-Type": type },
        body,
      }),
      client,
      (task) => void deferred.push(task()),
    );
  return { db, raw, settled: () => Promise.all(deferred) };
}
