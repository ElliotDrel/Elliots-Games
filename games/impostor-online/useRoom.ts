"use client";

import { createClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { freshToken, recordReplay, request, roomPath, saveToken, tokenFor } from "./client";
import type { Action, View } from "./types";

export function useRoom() {
  const [room, setRoom] = useState<View | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(true);
  const [error, setError] = useState("");
  const seat = useRef("");
  const current = useRef<View | null>(null);
  const sending = useRef(false);
  const leaving = useRef(false);
  const order = useRef(0);
  // The last round that is safely in history. The server resends anything newer.
  const saved = useRef(0);
  const [waiting, setWaiting] = useState(false);
  const giveUp = useRef(() => {});
  // A lost reply can follow a successful join. Ask again as the same player.
  const entering = useRef<{ code: string; token: string } | null>(null);

  const accept = useCallback((next: View) => {
    const last = current.current;
    if (last?.id !== next.id) saved.current = 0;
    // In order, so one failed save is offered again by the next poll.
    void (async () => {
      for (const replay of next.replays) {
        await recordReplay(replay, next.me);
        if (current.current?.id === next.id) saved.current = Math.max(saved.current, replay.round);
      }
    })().catch(() => console.warn("Could not save Impostor history."));
    if (last?.id === next.id) {
      if (last.version > next.version) return;
      if (last.version === next.version && last.canTakeHost === next.canTakeHost) return;
      if (last.phase !== next.phase) navigator.vibrate?.(28);
    }
    current.current = next;
    setRoom(next);
    setCode(next.code);
  }, []);

  const exit = useCallback((message = "") => {
    seat.current = "";
    current.current = null;
    setRoom(null);
    setCode("");
    setError(message);
    window.history.replaceState(null, "", roomPath());
  }, []);

  const enter = async (name: string, invite = "") => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    const target = invite.trim().toUpperCase();
    if (entering.current?.code !== target)
      entering.current = { code: target, token: (target && tokenFor(target)) || freshToken() };
    const { token } = entering.current;
    const reply = await request({ token, code: target || undefined, name: name.trim() });
    sending.current = false;
    setBusy(false);
    if (!reply.room) {
      if (reply.status === 410) entering.current = null;
      setError(reply.error || "Couldn’t join. Try again.");
      return;
    }
    entering.current = null;
    seat.current = token;
    if (!saveToken(reply.room.code, token))
      setError("Keep this tab open. Your browser blocked saving your place.");
    window.history.replaceState(null, "", roomPath(reply.room.code));
    accept(reply.room);
    setConnected(true);
  };

  useEffect(() => {
    let cancelled = false;
    let wake = () => {};
    const online = () => wake();
    async function restore() {
      const invite = (new URLSearchParams(location.search).get("room") ?? "").toUpperCase();
      const token = invite && tokenFor(invite);
      setCode(invite);
      while (token && !cancelled) {
        const reply = await request({ token, code: invite });
        if (cancelled) return;
        if (reply.room) {
          seat.current = token;
          accept(reply.room);
          break;
        }
        // Only a clear answer ends the wait. A dropped connection never costs the seat.
        if (reply.status !== 503 && reply.status !== 409) {
          if (reply.status === 403 || reply.status === 404) saveToken(invite, null);
          setError(reply.error || "Couldn’t get your seat back. Join again.");
          break;
        }
        setWaiting(true);
        await new Promise<void>((done) => {
          const timer = setTimeout(done, 3_000);
          wake = () => {
            clearTimeout(timer);
            done();
          };
        });
      }
      if (cancelled) return;
      setWaiting(false);
      setLoading(false);
    }
    giveUp.current = () => {
      cancelled = true;
      wake();
      setWaiting(false);
      setLoading(false);
    };
    window.addEventListener("online", online);
    void restore();
    return () => {
      cancelled = true;
      wake();
      window.removeEventListener("online", online);
    };
  }, [accept]);

  const sync = useCallback(
    async (action?: Action) => {
      const base = current.current;
      const token = seat.current;
      if (!base || !token || (!action && leaving.current)) return false;
      if (action) order.current = Math.max(Date.now(), order.current + 1, base.order + 1);
      const reply = await request({
        token,
        code: base.code,
        version: base.version,
        since: saved.current,
        action,
        order: action && order.current,
      });
      if (token !== seat.current) return false;
      if (reply.left || reply.status === 403 || reply.status === 404) {
        saveToken(base.code, null);
        exit(action?.type === "leave" ? "" : reply.error);
        return true;
      }
      setConnected(reply.status !== 503);
      if (reply.room) accept(reply.room);
      if (reply.error && (action || reply.status !== 503)) setError(reply.error);
      return !!reply.room && !reply.error;
    },
    [accept, exit],
  );

  const send = async (action: Action) => {
    if (sending.current) return false;
    sending.current = true;
    leaving.current = action.type === "leave";
    setBusy(true);
    setError("");
    try {
      return await sync(action);
    } finally {
      sending.current = false;
      leaving.current = false;
      setBusy(false);
    }
  };

  const id = room?.id;
  useEffect(() => {
    if (!id) return;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    // Without a live connection the room still works by asking every few seconds.
    const db =
      url && key
        ? createClient(url, key, {
            auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
          })
        : null;
    let active = true;
    let live = false;
    let fetching = false;
    let again = false;
    let checked = Date.now();
    async function refresh() {
      // The host may be sharing the invite from another app. Keep their place
      // as host alive for as long as the browser allows timers.
      if (!active || (document.hidden && current.current?.me !== current.current?.host)) return;
      if (fetching) {
        again = true;
        return;
      }
      fetching = true;
      do {
        again = false;
        checked = Date.now();
        await sync();
      } while (active && again);
      fetching = false;
    }
    const channel = db
      ?.channel(`room:${id}`)
      .on("broadcast", { event: "changed" }, ({ payload }) => {
        if (payload.version > (current.current?.version ?? -1)) void refresh();
      })
      .subscribe((status) => {
        live = status === "SUBSCRIBED";
        if (live) void refresh();
      });
    // Without live updates the phones still need to keep pace with each other.
    const poll = setInterval(() => {
      if (Date.now() - checked >= (live ? 15_000 : 3_000)) void refresh();
    }, 3_000);
    const down = () => setConnected(false);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", down);
    window.addEventListener("pageshow", refresh);
    return () => {
      active = false;
      clearInterval(poll);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", down);
      window.removeEventListener("pageshow", refresh);
      if (db && channel) void db.removeChannel(channel);
    };
  }, [id, sync]);

  return {
    room,
    code,
    loading,
    waiting,
    giveUp: () => giveUp.current(),
    busy,
    connected,
    error,
    setError,
    enter,
    send,
  };
}
