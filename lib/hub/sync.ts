import { apply, type Change, enqueue, type Library, replayData, validMatch } from "./model";
import { transact } from "./storage";

export type Rpc = (name: string, args: Record<string, unknown>) => Promise<unknown>;

function push(call: Rpc, op: Change) {
  switch (op.kind) {
    case "create":
      return call("hub_create_group", {
        p_group: op.group.id,
        p_name: op.group.name,
        p_players: op.group.players,
      });
    case "player":
      return call("hub_add_player", {
        p_group: op.groupId,
        p_player: op.player.id,
        p_name: op.player.name,
      });
    case "save":
      return call("hub_save", {
        p_id: op.result.id,
        p_group: op.result.groupId,
        p_data: replayData(op.result.data),
      });
    case "assign":
      return call("hub_assign", { p_group: op.groupId, p_id: op.id });
  }
}

export async function reconcile(user: string, call: Rpc) {
  const { pending, generation } = await transact(user);
  // RPCs are idempotent, so a crash or lost response can replay the batch.
  // A revoked membership must not block every subsequent personal result.
  const deferred: Change[] = [];
  for (const original of pending) {
    let op = original;
    try {
      try {
        await push(call, op);
      } catch (error) {
        if (
          (error as { code?: string })?.code !== "42501" ||
          op.kind !== "save" ||
          !op.result.groupId
        )
          throw error;
        op = { kind: "save", result: { ...op.result, groupId: null } };
        await push(call, op);
      }
    } catch (error) {
      const code = (error as { code?: string })?.code;
      // Keep a rejected edit locally without holding unrelated results hostage.
      if (code && ["23505", "23514", "22023", "22P02", "22P05"].includes(code)) {
        deferred.push(op);
        continue;
      }
      if (code !== "42501" || op.kind === "create" || op.kind === "save") throw error;
      deferred.push(op);
    }
  }
  type Page = Library & { next?: number | null };
  const fresh = (await call("hub_snapshot", {})) as Page;
  while (fresh.next != null) {
    const page = (await call("hub_snapshot", { p_before: fresh.next })) as Page;
    if (page.next != null && page.next >= fresh.next) throw new Error("Invalid history cursor.");
    fresh.sessions.push(...page.sessions);
    fresh.next = page.next;
  }
  // Other group members can submit malformed data. Never let it break the hub.
  fresh.sessions = fresh.sessions.filter((s) => validMatch(s.data) && s.id === s.data.id);
  return transact(user, (shelf) => {
    // Older browsers may lack Web Locks. A late response must never pop a newer queue.
    if (shelf.generation !== generation) return;
    shelf.generation++;
    shelf.pending.splice(0, pending.length, ...deferred);
    shelf.groups = fresh.groups;
    shelf.sessions = fresh.sessions;
    for (const op of shelf.pending) apply(shelf, op);
    // If a shared save reached Postgres before a disconnect and the player
    // then lost membership, a successful retry can still be invisible. Keep
    // the locally submitted replay as a new personal result in that case.
    for (const op of pending) {
      if (op.kind !== "save" || shelf.sessions.some((s) => s.id === op.result.id)) continue;
      const id = crypto.randomUUID();
      enqueue(shelf, {
        kind: "save",
        result: { id, ownerId: user, groupId: null, data: { ...op.result.data, id } },
      });
    }
  });
}
