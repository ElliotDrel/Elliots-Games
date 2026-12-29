"use client";

import {
  createClient,
  isAuthRetryableFetchError,
  type Session,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { hasProgress, moveProgress, type Picked } from "./guest";
import {
  checkedName,
  empty,
  enqueue,
  type Group,
  type Library,
  type Match,
  newGroup,
  replayData,
  results,
  type Shelf,
  validMatch,
  withRoster,
} from "./model";
import { resumeVictory, retryResults, stageResult } from "./backup";
import { cachedAccountId, gameAccount } from "./scope";
import { consumeReturn, signInCallback } from "./return";
import { transact } from "./storage";
import { type Rpc, reconcile } from "./sync";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
// Paircast needs Supabase even when this installation has no login providers.
const methods = (process.env.NEXT_PUBLIC_GAME_SIGN_IN_METHODS ?? "")
  .split(",")
  .map((s) => s.trim());
export const googleEnabled = Boolean(url && key && methods.includes("google"));
export const emailEnabled = Boolean(url && key && methods.includes("email"));
export const configured = googleEnabled || emailEnabled;
let client: SupabaseClient | undefined;
function account() {
  if (!url || !key) throw new Error("Cloud features are not configured on this installation.");
  client ??= createClient(url, key, { auth: { flowType: "pkce", storageKey: "games:auth" } });
  return client;
}
export interface HubState {
  ready: boolean;
  userId: string | null;
  email: string | null;
  groups: Group[];
  sessions: Shelf["sessions"];
  /** Guest progress still in this browser while someone is signed in. */
  guest: Library;
  pending: number;
  syncing: boolean;
  issue: string | null;
  lastSaved: string | null;
  resultNotice: string | null;
}
const initial: HubState = {
  ready: false,
  userId: null,
  email: null,
  groups: [],
  sessions: [],
  guest: { groups: [], sessions: [] },
  pending: 0,
  syncing: false,
  issue: null,
  lastSaved: null,
  resultNotice: null,
};
let state = initial;
let auth: Session | null = null;
const listeners = new Set<() => void>();
function update(fields: Partial<HubState>) {
  state = { ...state, ...fields };
  for (const f of listeners) f();
}
export const getHub = () => state;
export const serverHub = () => initial;
export function subscribe(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}
function present(user: string | null, shelf: Shelf) {
  if (user !== state.userId) return;
  update({
    ready: true,
    groups: shelf.groups,
    sessions: results(shelf.sessions, shelf.groups),
    pending: shelf.pending.length,
  });
}
async function load(user: string | null) {
  const [shelf, { groups, sessions }] = await Promise.all([
    transact(user),
    user ? transact(null) : empty(),
  ]);
  if (user !== state.userId) return;
  update({ guest: { groups, sessions } });
  present(user, shelf);
}
let channel: BroadcastChannel | undefined;
let startup: Promise<void> | undefined;
let changing = Promise.resolve();
let endingGame = false;
function checkGameAccount(id: string | null = cachedAccountId() ?? null) {
  if (!endingGame && configured && gameAccount !== undefined && gameAccount !== id) {
    endingGame = true;
    auth = null;
    update(initial);
    // Returning to the directory also discards any private role or live seat
    // in memory. The first account's saved deal stays in its own local store.
    location.replace("/");
  }
  return !endingGame;
}
function identity(session: Session | null, offlineUser?: string) {
  const id = session?.user.id ?? offlineUser ?? null;
  if (!checkGameAccount(id)) return;
  auth = session;
  if (state.ready && state.userId === id && state.email === (session?.user.email ?? null)) return;
  update({ ...initial, userId: id, email: session?.user.email ?? null });
  changing = changing
    .catch(() => {})
    .then(async () => {
      if (id !== state.userId) return;
      await load(id);
      retryVictories();
      channel?.postMessage("identity");
    });
  changing.catch(report);
}
export function report(error: unknown) {
  update({
    issue:
      error instanceof Error
        ? error.message
        : "Unable to save. Check browser storage and your connection.",
  });
}
function retryVictories() {
  const owner = state.userId;
  if (state.ready) resumeVictory(owner, (match, group) => saveMatch(match, group, owner));
}
export function startHub() {
  startup ??= (async () => {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("games:accounts");
      channel.onmessage = () => {
        void load(state.userId).catch(report);
      };
    }
    if (configured) {
      if (gameAccount !== undefined) {
        window.addEventListener("storage", (event) => {
          if (event.key === "games:auth" || event.key === null) checkGameAccount();
        });
        window.addEventListener("pageshow", () => checkGameAccount());
      }
      const callback = new URL(location.href);
      const returning =
        callback.pathname === "/groups" &&
        callback.searchParams.has("code") &&
        !callback.searchParams.has("invite");
      const sdk = account();
      // An expired token while offline still belongs to this device's last
      // account. Use its cached ID only to select local storage, never for RPCs.
      const restore = async () => {
        const { data, error } = await sdk.auth.getSession();
        if (error && isAuthRetryableFetchError(error)) {
          identity(null, cachedAccountId());
          report(error);
        } else {
          identity(data.session);
          if (error) report(error);
        }
      };
      if (!navigator.onLine) identity(null, cachedAccountId());
      else await restore();
      // Supabase removes code only after exchanging it successfully. Finish
      // loading the local shelves before navigating, even on a slow connection.
      if (returning && auth && !new URL(location.href).searchParams.has("code")) {
        await changing;
        let path = consumeReturn(auth.user.id);
        // Signing in never claims guest progress. Offer the remaining saves at sign-in.
        if (hasProgress(state.guest) && new URL(path, location.origin).pathname !== "/settings")
          path = `/settings?next=${encodeURIComponent(path)}`;
        if (path !== "/groups") {
          location.replace(path);
          return;
        }
      }
      window.addEventListener("online", () => {
        if (!auth) void restore().then(refresh).catch(report);
      });
      sdk.auth.onAuthStateChange((event, session) => {
        if (event === "INITIAL_SESSION" && !session && state.userId) return;
        identity(session);
        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") setTimeout(refresh, 0);
      });
    } else identity(null);
    await changing;
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        retryVictories();
        refresh();
        if (gameAccount !== undefined && checkGameAccount()) retryResults(recordMatch);
      }
    });
    if (gameAccount !== undefined && checkGameAccount()) retryResults(recordMatch);
    refresh();
  })().catch((error) => {
    report(error);
    startup = undefined;
    throw error;
  });
  return startup;
}

// Pin the bearer token to this particular account during each sync. Switching
// accounts in another tab must never send the previous user's queue as the new one.
function rpcFor(session: Session): Rpc {
  return async (name, args) => {
    if (auth?.user.id !== session.user.id) throw new Error("Account changed.");
    const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: {
        apikey: key as string,
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw Object.assign(
        new Error(body.message ?? "Could not sync. Your changes are stored on this device."),
        { code: body.code },
      );
    }
    return res.status === 204 ? null : res.json();
  };
}

let serial = Promise.resolve();
export function sync() {
  const request = async () => {
    await changing;
    const session = auth;
    if (!session) return;
    const id = session.user.id;
    const run = async () => {
      if (state.userId !== id) return;
      update({ syncing: true });
      try {
        const shelf = await reconcile(id, rpcFor(session));
        if (id === state.userId) {
          present(id, shelf);
          update({
            issue: shelf.pending.length
              ? "Some changes are still on this device. Retry sync."
              : null,
          });
          channel?.postMessage("sync");
        }
      } catch (error) {
        if (state.userId === id) throw error;
      } finally {
        if (state.userId === id) update({ syncing: false });
      }
    };
    if (navigator.locks) await navigator.locks.request(`games:sync:${id}`, run);
    else await run();
  };
  const job = serial.then(request);
  serial = job.catch(() => {});
  return job;
}
function refresh() {
  if (auth) void sync().catch(report);
}
async function local(edit: (shelf: Shelf) => void) {
  await startHub();
  await changing;
  const id = state.userId;
  const shelf = await transact(id, (s) => {
    if (state.userId !== id || !checkGameAccount(id) || !checkGameAccount())
      throw new Error("Account changed.");
    edit(s);
  });
  present(id, shelf);
  channel?.postMessage("local");
  refresh();
}
export async function createGroup(name: string, players: string[] = []) {
  const group = newGroup(name, players);
  await local((s) => enqueue(s, { kind: "create", group }));
  return group.id;
}
export async function addPlayer(groupId: string, name: string) {
  const player = { id: crypto.randomUUID(), name: checkedName(name), userId: null };
  await local((s) => {
    if (!s.groups.some((g) => g.id === groupId)) throw new Error("Choose an available group.");
    if (s.groups.some((g) => g.id === groupId && g.players.length >= 128))
      throw new Error("Roster is full.");
    enqueue(s, { kind: "player", groupId, player });
  });
}
export async function assignGame(id: string, groupId: string) {
  await local((s) => {
    if (
      !s.groups.some((g) => g.id === groupId) ||
      !s.sessions.some((r) => r.id === id && !r.groupId)
    )
      throw new Error("Choose a personal game and available group.");
    enqueue(s, { kind: "assign", id, groupId });
  });
}
// `user` is the account that was on screen when the player chose.
export async function addGuestProgress(user: string, picked: Picked) {
  await startHub();
  await changing;
  await transact(
    user,
    (account, guest) => {
      if (state.userId !== user || cachedAccountId() !== user) throw new Error("Account changed.");
      moveProgress(guest, account, user, picked);
    },
    true,
  );
  await load(user);
  channel?.postMessage("guest");
  refresh();
}
export function activeGroup() {
  const id = new URLSearchParams(location.search).get("group");
  return id ? state.groups.find((g) => g.id === id) : undefined;
}
export async function selectedPlayers() {
  const groupId = new URLSearchParams(location.search).get("group");
  if (!groupId) return [];
  // A slow session refresh must not hold up a local deal. Only read the shelf
  // this document opened with, and discard it if another tab switched users.
  let group: Group | undefined;
  if (configured && gameAccount && !state.ready) {
    const cached = await transact(gameAccount);
    if (!checkGameAccount()) return [];
    group = cached.groups.find((g) => g.id === groupId);
  }
  if (!group) {
    await startHub();
    await changing;
    group = activeGroup();
  }
  return group?.players.map(({ id, name }) => ({ id, name })) ?? [];
}
export async function recordMatch(match: Match) {
  return saveMatch(match, new URLSearchParams(location.search).get("group"));
}

const recoveryIssue = "Mafia kept a result on this device. Return to this page to retry saving it.";
async function saveMatch(match: Match, target: string | null, owner?: string | null) {
  try {
    if (!validMatch(match)) throw new Error("Invalid game result.");
    match = replayData(match);
    // Mafia has a separate queue because the displayed winner can be revised
    // before the final result is committed.
    const release = match.game === "mafia" ? undefined : stageResult(match);
    let saved = false;
    let missingGroup = false;
    await local((s) => {
      if (owner !== undefined && owner !== state.userId) throw new Error("Account changed.");
      if (s.sessions.some((r) => r.id === match.id) || s.moved?.includes(match.id)) return;
      const group = s.groups.find((g) => g.id === target);
      const groupId = group?.id ?? null;
      missingGroup = !!target && !groupId;
      enqueue(s, {
        kind: "save",
        result: {
          id: match.id,
          ownerId: state.userId,
          groupId,
          data: group ? withRoster(match, group) : match,
        },
      });
      saved = true;
    });
    release?.();
    if (owner !== undefined && owner === state.userId && state.issue === recoveryIssue)
      update({ issue: null });
    if (saved && owner === undefined)
      update({
        lastSaved: match.id,
        issue: null,
        resultNotice: missingGroup
          ? "Group unavailable. The game was saved to personal history."
          : null,
      });
  } catch (error) {
    if (owner === undefined) report(error);
    else if (owner === state.userId) update({ issue: recoveryIssue });
    throw error;
  }
}
export function dismissResult() {
  update({ lastSaved: null, resultNotice: null });
}

async function online(name: string, args: Record<string, string>) {
  await startHub();
  if (!auth) throw new Error("Sign in to share a group.");
  const user = auth.user.id;
  await sync();
  if (!auth || auth.user.id !== user) throw new Error("Account changed.");
  const result = await rpcFor(auth)(name, args);
  if (name !== "hub_invite") await sync();
  return result;
}
export async function invite(groupId: string) {
  const token = await online("hub_invite", { p_group: groupId });
  return `${location.origin}/groups?invite=${encodeURIComponent(String(token))}`;
}
export async function joinGroup(token: string) {
  return (await online("hub_join", { p_token: token })) as string;
}
export const claim = (groupId: string, playerId: string) =>
  online("hub_claim", { p_group: groupId, p_player: playerId });
export const approve = (groupId: string, playerId: string, userId: string) =>
  online("hub_approve", { p_group: groupId, p_player: playerId, p_user: userId });
export const removeMember = (groupId: string, userId: string) =>
  online("hub_remove_member", { p_group: groupId, p_user: userId });
export async function signIn(email?: string) {
  if (email !== undefined ? !emailEnabled : !googleEnabled)
    throw new Error("That sign-in method is unavailable.");
  if (email !== undefined && !email.trim()) throw new Error("Enter an email address.");
  const sdk = account();
  const { error } = email
    ? await sdk.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: signInCallback() },
      })
    : await sdk.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: signInCallback() },
      });
  if (error) throw error;
}
export async function signOut() {
  const { error } = await account().auth.signOut({ scope: "local" });
  if (error) throw error;
}
