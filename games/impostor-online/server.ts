import { createHash, randomInt } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import type { SupabaseClient } from "@supabase/supabase-js";
import { act, create, type Game, join, Rejected, view } from "./game";
import type { Action } from "./types";

type Snapshot = { game: Game; hostSeen: number; phaseStart: number };
type Row = { id: string; code: string; version: number; state: Snapshot; updated_at: string };
type Input = {
  token: string;
  code?: string;
  name?: string;
  version?: number;
  action?: Action;
  /** Grows with every action from one phone. */
  order?: number;
  /** The last round this phone has saved to its history. */
  since?: number;
};

const table = "impostor_rooms";
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const lease = 90_000;
const ttl = 24 * 60 * 60 * 1000;
// Twelve phones can answer in the same instant, and each write beats only one version.
const attempts = 16;
const headers = { "Cache-Control": "no-store" };
export const fail = (error: string, status = 400) => Response.json({ error }, { status, headers });
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const seatId = (token: string, room: string) => hash(room + token).slice(0, 32);
// A host whose first reply was lost asks again with the same token and gets the same room.
function roomId(token: string) {
  const h = hash(`impostor-room:${token}`);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function respond({ id, code, version, state }: Row, me: string, since: number, error?: string) {
  const { game, hostSeen } = state;
  const canTakeHost = me !== game.host && Date.now() - hostSeen >= lease;
  return Response.json(
    { room: { ...view(game, me, since), id, code, version, canTakeHost }, error },
    { headers },
  );
}

async function open(db: SupabaseClient, token: string, name: string, defer: Defer) {
  const id = roomId(token);
  const me = seatId(token, id);
  const game = create(me, name);
  for (let tries = 0; tries < 4; tries++) {
    const code = Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join("");
    const state: Snapshot = { game, hostSeen: Date.now(), phaseStart: 0 };
    const { data, error } = await db.from(table).insert({ id, code, state }).select().single<Row>();
    if (error?.code === "23505") {
      const existing = await db.from(table).select().eq("id", id).maybeSingle<Row>();
      if (existing.error) throw existing.error;
      if (!existing.data) continue;
      if (Date.now() - Date.parse(existing.data.updated_at) > ttl) {
        // A competing retry may already have replaced this row. Only remove
        // the expired copy belonging to this create request.
        const { error } = await db
          .from(table)
          .delete()
          .eq("id", id)
          .lt("updated_at", new Date(Date.now() - ttl).toISOString());
        if (error) throw error;
        continue;
      }
      if (existing.data.state.game.seats.some((s) => s.id === me))
        return respond(existing.data, me, 0);
      return fail("That room has closed. Start a new one.", 410);
    }
    if (error) throw error;
    // Reads enforce expiry immediately. Reclaim idle rows without a scheduler.
    defer(async () => {
      const { error } = await db
        .from(table)
        .delete()
        .lt("updated_at", new Date(Date.now() - ttl).toISOString());
      if (error) console.warn("Could not prune expired Impostor rooms.");
    });
    return respond(data, me, 0);
  }
  return fail("Couldn’t reserve a room. Try again.", 503);
}

type Defer = (task: () => Promise<void>) => void;

// The browser sends an action, never a replacement snapshot. All writes race
// against the version read here, and a repeated request must not act twice.
export async function handle(req: Request, db: SupabaseClient, defer: Defer): Promise<Response> {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail("Send JSON.", 415);
  const raw = await req.text();
  if (raw.length > 4096) return fail("Request too large.", 413);
  let body: Input;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("Invalid request.");
  }
  if (!body || typeof body.token !== "string" || !/^[a-f0-9]{64}$/.test(body.token))
    return fail("Missing seat.", 401);
  const { token, code, name, action, version, order } = body;
  const since = Number.isSafeInteger(body.since) ? (body.since as number) : 0;
  if (name !== undefined && typeof name !== "string") return fail("Enter your name.");
  if (action !== undefined && (!action || typeof action !== "object"))
    return fail("Invalid action.");
  if (action && !(Number.isSafeInteger(order) && Number(order) > 0)) return fail("Invalid action.");
  try {
    if (code === undefined && name !== undefined) return await open(db, token, name, defer);
    if (typeof code !== "string" || !/^[A-Z2-9]{5}$/.test(code))
      return fail("Enter the five-character room code.");
    for (let attempt = 0; attempt < attempts; attempt++) {
      if (attempt) await sleep(randomInt(10, 30 + attempt * 15));
      const { data: row, error } = await db
        .from(table)
        .select()
        .eq("code", code)
        .maybeSingle<Row>();
      if (error) throw error;
      const now = Date.now();
      if (!row || now - Date.parse(row.updated_at) > ttl)
        return fail("Room expired or not found. Check the code.", 404);
      const me = seatId(token, row.id);
      const { game, hostSeen, phaseStart } = row.state;
      const { host, phase } = game;
      if (!game.seats.some((s) => s.id === me)) {
        if (!name) return fail("You’re no longer in this room. Join again to keep playing.", 403);
        join(game, me, name);
      } else if (action) {
        // Already handled, or overtaken by something newer from the same phone.
        if ((order as number) <= (game.order[me] ?? 0)) return respond(row, me, since);
        if (typeof version !== "number" || version > row.version || version < phaseStart) {
          // The phase this was meant for is over. A host who tapped just as the
          // last player finished got what they wanted.
          const done = me === host && ["start", "advance", "judge"].includes(action.type);
          return respond(
            row,
            me,
            since,
            done ? undefined : "The game moved on. Check the screen and try again.",
          );
        }
        if (action.type === "takeHost" && now - hostSeen < lease)
          return respond(row, me, since, "The host is still here.");
        act(game, me, action, now);
        if (game.seats.some((s) => s.id === me)) game.order[me] = order as number;
      } else if (me !== host || now - hostSeen < 30_000) return respond(row, me, since);

      const state: Snapshot = {
        game,
        hostSeen: host !== game.host || me === game.host ? now : hostSeen,
        phaseStart: phase === game.phase ? phaseStart : row.version + 1,
      };
      const { data, error: writeError } = await db
        .from(table)
        .update({ state })
        .eq("id", row.id)
        .eq("version", row.version)
        .select()
        .maybeSingle<Row>();
      if (writeError) throw writeError;
      if (!data) continue;
      if (!game.seats.some((s) => s.id === me)) return Response.json({ left: true }, { headers });
      return respond(data, me, since);
    }
    return fail("The room is busy. Try again.", 409);
  } catch (e) {
    if (e instanceof Rejected) return fail(e.message);
    // Never log the error itself: it can carry the room state.
    console.error("Impostor request failed", e instanceof Error ? e.name : "database error");
    return fail("Can’t reach the room. Reconnecting…", 503);
  }
}
