import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { graceMs, staleMs, watchFocus, watching } from "@/games/paircast/lib/focus";
import type { View } from "@/games/paircast/lib/types";

// A phone made of just the browser events the tracker may use.
async function phone(t: TestContext, { lock = true, wake = true } = {}) {
  let stop = () => {};
  // Hooks run in order, so stop tracking before the fake browser goes away.
  t.after(() => stop());
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const win = new EventTarget();
  const sentinels: EventTarget[] = [];
  const sent: string[] = [];
  const channels: string[] = [];
  let tab: { onmessage?: (e: { data: string }) => void } | undefined;
  const wakeLock = {
    request: async () => {
      if (!lock) throw new Error("Low battery");
      const s = Object.assign(new EventTarget(), { release: async () => {} });
      sentinels.push(s);
      return s;
    },
  };
  const globals = {
    document: doc,
    window: win,
    navigator: wake ? { wakeLock } : {},
    BroadcastChannel: class {
      onmessage?: (e: { data: string }) => void;
      constructor(name: string) {
        channels.push(name);
        tab = this;
      }
      postMessage(data: string) {
        sent.push(data);
      }
      close() {}
    },
  };
  for (const [name, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (old) Object.defineProperty(globalThis, name, old);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const settle = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  let reports = 0;
  stop = watchFocus("room", "red", () => reports++);
  await settle();
  return {
    stop,
    sent,
    channels,
    reports: () => reports,
    async hidden(hidden: boolean) {
      doc.hidden = hidden;
      if (hidden) sentinels.at(-1)?.dispatchEvent(new Event("release"));
      doc.dispatchEvent(new Event("visibilitychange"));
      await settle();
    },
    tick: (ms: number) => t.mock.timers.tick(ms),
    // The browser froze the page: the clock moves but no timer runs.
    freeze: (ms: number) => t.mock.timers.setTime(Date.now() + ms),
    page: (type: string) => win.dispatchEvent(new Event(type)),
    loseLock: () => sentinels.at(-1)?.dispatchEvent(new Event("release")),
    otherTab: (data: string) => tab?.onmessage?.({ data }),
  };
}

test("reports once, only after the whole grace period off screen", async (t) => {
  const p = await phone(t);
  p.tick(60_000);
  await p.hidden(true);
  p.tick(graceMs - 1);
  assert.equal(p.reports(), 0);
  p.tick(1);
  assert.equal(p.reports(), 1);
  p.tick(60_000);
  await p.hidden(false);
  p.tick(60_000);
  assert.equal(p.reports(), 1);
  await p.hidden(true);
  p.tick(graceMs);
  assert.equal(p.reports(), 2);
});

test("quick glances never add up", async (t) => {
  const p = await phone(t);
  for (let i = 0; i < 5; i++) {
    await p.hidden(true);
    p.tick(graceMs - 1000);
    await p.hidden(false);
    p.tick(5000);
  }
  assert.equal(p.reports(), 0);
});

test("network, focus and page unload events never report", async (t) => {
  const p = await phone(t);
  for (const type of ["offline", "online", "blur", "freeze"]) {
    p.page(type);
    p.tick(60_000);
  }
  p.page("pagehide");
  await p.hidden(true);
  p.tick(60_000);
  assert.equal(p.reports(), 0);
});

test("uncertain absences are dropped", async (t) => {
  await t.test("no wake lock support", async (t) => {
    const p = await phone(t, { wake: false });
    await p.hidden(true);
    p.tick(60_000);
    assert.equal(p.reports(), 0);
  });
  await t.test("wake lock refused", async (t) => {
    const p = await phone(t, { lock: false });
    await p.hidden(true);
    p.tick(60_000);
    assert.equal(p.reports(), 0);
  });
  await t.test("wake lock lost before the screen went off", async (t) => {
    const p = await phone(t);
    p.loseLock();
    await p.hidden(true);
    p.tick(60_000);
    assert.equal(p.reports(), 0);
  });
  await t.test("the seat is visible in another tab", async (t) => {
    const p = await phone(t);
    await p.hidden(true);
    assert.equal(p.sent.at(-1), "anyone?");
    p.otherTab("here");
    p.tick(60_000);
    assert.equal(p.reports(), 0);
  });
  await t.test("the turn ended", async (t) => {
    const p = await phone(t);
    await p.hidden(true);
    p.stop();
    p.tick(60_000);
    assert.equal(p.reports(), 0);
  });
});

test("only tabs with the same room and seat can silence a report", async (t) => {
  const p = await phone(t);
  for (const seat of ["blue", "red"]) watchFocus("room", seat, () => {})();
  watchFocus("another-room", "red", () => {})();
  const [original, teammate, sameSeat, otherRoom] = p.channels;
  assert.equal(p.channels.length, 4);
  assert.notEqual(original, teammate);
  assert.equal(original, sameSeat);
  assert.notEqual(original, otherRoom);
});

test("a visible tab answers for its seat and a hidden one stays quiet", async (t) => {
  const p = await phone(t);
  p.sent.length = 0;
  p.otherTab("anyone?");
  assert.deepEqual(p.sent, ["here"]);
  await p.hidden(true);
  p.sent.length = 0;
  p.otherTab("anyone?");
  assert.deepEqual(p.sent, []);
});

test("only an opted-in player in an active, connected turn is watched", () => {
  const room = (change: object = {}, role = "player") =>
    ({
      me: "a",
      phase: "clues",
      seats: [{ id: "a", name: "A", team: "red", role }],
      pact: { mine: true, players: 1 },
      ...change,
    }) as View;
  assert.ok(watching(room(), true));
  assert.ok(watching(room({ phase: "picks" }, "operator"), true));
  assert.ok(!watching(null, true));
  assert.ok(!watching(room(), false));
  assert.ok(!watching(room({ pact: { mine: false, players: 1 } }), true));
  for (const phase of ["lobby", "intro", "reveal", "over"])
    assert.ok(!watching(room({ phase }), true));
  for (const role of ["spectator", "table", "display"])
    assert.ok(!watching(room({}, role), true));
});

test("a suspended page reports on return unless the news is stale", async (t) => {
  for (const [away, expected] of [
    [graceMs - 1000, 0],
    [graceMs + 1000, 1],
    [staleMs, 1],
    [staleMs + 1, 0],
    [staleMs + 1000, 0],
  ]) {
    await t.test(`${away} ms`, async (t) => {
      const p = await phone(t);
      await p.hidden(true);
      p.freeze(away);
      await p.hidden(false);
      p.tick(1000);
      assert.equal(p.reports(), expected);
    });
  }
});
