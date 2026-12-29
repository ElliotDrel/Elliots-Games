import {
	type Card,
	cardAt,
	freshDeck,
	isIntactDeck,
	readDeck,
	readRecent,
	rememberCard,
	restoreDeck,
	toLegacyDeck,
} from "@/games/manic-minute/game/decks";
import { isSoundPreset, type SoundPreset } from "@/games/manic-minute/game/sound";
import { storageKey } from "@/lib/hub/scope";

export type { Card } from "@/games/manic-minute/game/decks";

type Mode = "timer" | "cards";
type Screen = "home" | "rules" | "players" | "card" | "timer" | "award";
type Player = { id: string; name: string; score: number };
export type TopicPick = 0 | 1 | null;

type FinishedGame = { id: string; finishedAt: string; players: Player[]; events?: ReplayEvent[] };
export type Group = {
	id: string;
	name: string;
	players: Player[];
	order: string[];
	pos: number;
	games: FinishedGame[];
	events?: ReplayEvent[];
};

export type State = {
	ready: boolean;
	screen: Screen;
	/** Where the players and rules screens return to. */
	back: Screen;
	mode: Mode;
	pick: TopicPick;
	groups: Group[];
	activeGroupId: string;
	/** First-timers get the How to play walkthrough once, on their first Play. */
	seenRules: boolean;
	recentCards: string[];
	soundPreset: SoundPreset;
};

type Saved = Pick<State, "groups" | "activeGroupId" | "seenRules" | "recentCards" | "soundPreset">;
type Snapshot = { raw: Record<string, unknown>; groups: Group[]; intact: boolean };

export type Action =
	| { type: "hydrate" }
	| { type: "roster"; players: { id: string; name: string }[] }
	| { type: "clock"; label: "Bell" | "Paused" | "Resumed" | "Time up"; remaining: number }
	| { type: "home" }
	| { type: "play"; mode: Mode }
	| { type: "players" }
	| { type: "closePlayers" }
	| { type: "rules" }
	| { type: "closeRules" }
	| { type: "pick"; topic: 0 | 1 }
	| { type: "setSoundPreset"; preset: SoundPreset }
	| { type: "start" }
	| { type: "finish" }
	| { type: "skip" }
	| { type: "award"; playerId: string | null }
	| { type: "addPlayer"; name: string }
	| { type: "removePlayer"; id: string }
	| { type: "adjust"; id: string; delta: number }
	| { type: "finishGame"; id: string; finishedAt: string }
	| { type: "addGroup"; id: string; name: string }
	| { type: "selectGroup"; id: string }
	| { type: "renameGroup"; name: string }
	| { type: "deleteGroup" }
	| { type: "importGroups"; groups: Group[] };

// Each key belongs to one account and hub group, like the original scoreboard.
// Groups, scores, history and replays, in exactly the format earlier versions read and write. A cached
// copy of one can open and change this save, so never put anything here that it would discard.
export const STORAGE_KEY = storageKey("manic-minute:v2");
// What earlier versions don't know about: full decks with mixed cards, recent cards and sounds.
export const EXTRAS_KEY = storageKey("manic-minute:extras");
// Exists only while both keys above are being replaced. See readExtras.
const PENDING_KEY = storageKey("manic-minute:pending");
const LEGACY_STORAGE_KEY = storageKey("manic-minute:v1");
const DAMAGED_KEY = storageKey("manic-minute:damaged");

// The last values this tab read or wrote. Refuse to overwrite changes made by another tab.
let lastSnapshot: string | null = null;
let lastExtras: string | null = null;
// These could not be read in full, so keep the originals before replacing them.
let damagedSnapshot = false;
let damagedExtras = false;
// Set only while the legacy save is in use, so a late write by an old tab is caught before the first save.
let legacySnapshot: string | null | undefined;
export type SaveStatus = "saved" | "unavailable" | "conflict";

export function newId(): string {
	return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export const initialState: State = {
	ready: false,
	screen: "home",
	back: "home",
	mode: "timer",
	pick: null,
	groups: [
		{
			id: "default",
			name: "My group",
			players: [],
			order: [],
			pos: 0,
			games: [],
		},
	],
	activeGroupId: "default",
	seenRules: false,
	recentCards: [],
	soundPreset: "classic",
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPlayer(value: unknown): value is Player {
	return (
		isRecord(value) &&
		typeof value.id === "string" &&
		value.id.length > 0 &&
		typeof value.name === "string" &&
		value.name.trim().length > 0 &&
		value.name.length <= 20 &&
		Number.isSafeInteger(value.score) &&
		(value.score as number) >= 0
	);
}

function isPlayers(value: unknown): value is Player[] {
	return (
		Array.isArray(value) &&
		value.length <= 10 &&
		value.every(isPlayer) &&
		new Set(value.map((p) => p.id)).size === value.length
	);
}

function isGame(value: unknown): value is FinishedGame {
	return (
		isRecord(value) &&
		typeof value.id === "string" &&
		value.id.length > 0 &&
		typeof value.finishedAt === "string" &&
		Number.isFinite(Date.parse(value.finishedAt)) &&
		isPlayers(value.players)
	);
}

function isEvents(value: unknown): value is ReplayEvent[] {
	return (
		Array.isArray(value) &&
		value.every(
			(e) =>
				isRecord(e) &&
				Number.isSafeInteger(e.at) &&
				typeof e.label === "string" &&
				(e.detail === undefined || typeof e.detail === "string"),
		)
	);
}

function readGroup(value: unknown, fullDeck?: unknown): Group | null {
	if (
		!isRecord(value) ||
		typeof value.id !== "string" ||
		!value.id ||
		typeof value.name !== "string" ||
		!value.name.trim() ||
		value.name.length > 40 ||
		!isPlayers(value.players) ||
		!Array.isArray(value.games) ||
		!value.games.every(isGame) ||
		new Set(value.games.map((game) => game.id)).size !== value.games.length
	)
		return null;
	return {
		...(isEvents(value.events) ? { events: value.events } : {}),
		id: value.id,
		name: value.name.trim(),
		players: value.players,
		games: value.games,
		...(restoreDeck(value, fullDeck) ?? freshDeck()),
	};
}

export function activeGroup(state: State): Group {
	return state.groups.find((group) => group.id === state.activeGroupId) ?? state.groups[0];
}

function updateGroup(state: State, change: Partial<Group>): State {
	return {
		...state,
		groups: state.groups.map((group) => (group.id === state.activeGroupId ? { ...group, ...change } : group)),
	};
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
	const seen = new Set<string>();
	return items.filter(({ id }) => !seen.has(id) && seen.add(id));
}

function recoverPlayers(value: unknown): Player[] {
	return Array.isArray(value) ? uniqueById(value.filter(isPlayer)).slice(0, 10) : [];
}

/** Local saves keep every valid player and game when an entry is damaged. Backups stay all-or-nothing. */
function recoverGroup(value: unknown, fullDeck?: unknown): Group | null {
	if (!isRecord(value)) return null;
	const games = (Array.isArray(value.games) ? value.games : [])
		.map((game) => (isRecord(game) ? { ...game, players: recoverPlayers(game.players) } : game))
		.filter(isGame);
	return readGroup({ ...value, players: recoverPlayers(value.players), games: uniqueById(games) }, fullDeck);
}

function parseRecord(text: string | null): Record<string, unknown> {
	try {
		const raw: unknown = JSON.parse(text ?? "{}");
		return isRecord(raw) ? raw : {};
	} catch {
		return {};
	}
}

function readSnapshot(text: string | null, extras: Record<string, unknown> = {}): Snapshot | null {
	const raw = parseRecord(text);
	const saved: unknown[] = Array.isArray(raw.groups) ? raw.groups : [];
	const decks = (Array.isArray(extras.decks) ? extras.decks : []).filter(isRecord);
	const groups = saved
		.map((group) => recoverGroup(group, isRecord(group) ? decks.find(({ id }) => id === group.id) : undefined))
		.filter((group) => group !== null);
	if (groups.length) {
		const intact =
			saved.every(
				(group) =>
					readGroup(group) &&
					readDeck(group) &&
					isRecord(group) &&
					(group.events === undefined || isEvents(group.events)),
			) &&
			new Set(groups.map(({ id }) => id)).size === saved.length;
		return { raw, groups, intact };
	}
	if (!Array.isArray(raw.players)) return null;
	const group = recoverGroup({ ...initialState.groups[0], players: raw.players, order: raw.order, pos: raw.pos });
	return group && { raw, groups: [group], intact: false };
}

function isIntactExtras(text: string | null, groups: Group[]): boolean {
	if (text === null) return true;
	const { decks, recentCards, soundPreset } = parseRecord(text);
	const ids = new Set(groups.map(({ id }) => id));
	return (
		Array.isArray(decks) &&
		decks.length === ids.size &&
		decks.every((deck) => isRecord(deck) && typeof deck.id === "string" && ids.delete(deck.id) && isIntactDeck(deck)) &&
		Array.isArray(recentCards) &&
		readRecent(recentCards).length === recentCards.length &&
		isSoundPreset(soundPreset)
	);
}

/** A short fingerprint, so a large history is not stored twice just to recognize it. */
function digest(text: string): string {
	let a = 0xdeadbeef;
	let b = 0x41c6ce57;
	for (let i = 0; i < text.length; i++) {
		a = Math.imul(a ^ text.charCodeAt(i), 2654435761);
		b = Math.imul(b ^ text.charCodeAt(i), 1597334677);
	}
	return `${text.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

function readPending(text: string | null): { snapshot: string; extras: string | null } | null {
	const { snapshot, extras } = parseRecord(text);
	return typeof snapshot === "string" && (typeof extras === "string" || extras === null) ? { snapshot, extras } : null;
}

/**
 * The extras that belong with this groups save. Replacing both keys first records the old extras and a
 * fingerprint of the new groups save. If that save never arrived, the new extras don't count.
 */
function readExtras(snapshot: string | null): string | null {
	const extras = localStorage.getItem(EXTRAS_KEY);
	const pending = readPending(localStorage.getItem(PENDING_KEY));
	return !pending || (snapshot !== null && digest(snapshot) === pending.snapshot) ? extras : pending.extras;
}

/** Copy damaged text aside once. The same text always gets the same key, so retries add no copies. */
function keepDamaged(name: string, text: string | null) {
	if (text === null) return;
	const key = `${DAMAGED_KEY}:${name}:${digest(text)}`;
	const existing = localStorage.getItem(key);
	if (existing !== text) localStorage.setItem(existing === null ? key : `${key}:${newId()}`, text);
}

/** Finish cleaning up after an interrupted save. Runs under the save lock. */
function settlePending() {
	const text = localStorage.getItem(PENDING_KEY);
	if (text === null) return;
	if (!readPending(text)) keepDamaged("pending", text);
	if (lastExtras === null) localStorage.removeItem(EXTRAS_KEY);
	else if (localStorage.getItem(EXTRAS_KEY) !== lastExtras) localStorage.setItem(EXTRAS_KEY, lastExtras);
	localStorage.removeItem(PENDING_KEY);
}

/** Read the original scoreboard only when there is no usable current save. */
function load(): Saved {
	let snapshot: Snapshot | null = null;
	let extras: Record<string, unknown> = {};
	lastSnapshot = null;
	lastExtras = null;
	damagedSnapshot = false;
	damagedExtras = false;
	legacySnapshot = undefined;
	try {
		lastSnapshot = localStorage.getItem(STORAGE_KEY);
		lastExtras = readExtras(lastSnapshot);
		extras = parseRecord(lastExtras);
		snapshot = readSnapshot(lastSnapshot, extras);
		damagedSnapshot = lastSnapshot !== null && !snapshot?.intact;
		// Extras only make sense with their groups, so keep both when the groups are damaged.
		damagedExtras = damagedSnapshot || !isIntactExtras(lastExtras, snapshot?.groups ?? []);
		if (!snapshot) {
			legacySnapshot = localStorage.getItem(LEGACY_STORAGE_KEY);
			snapshot = readSnapshot(legacySnapshot);
		}
	} catch {
		// Storage may be blocked; continue in memory.
	}
	// Even without a usable group, a returning player has still seen the rules.
	const raw = snapshot?.raw ?? parseRecord(lastSnapshot ?? legacySnapshot ?? null);
	let groups = snapshot?.groups ?? [];
	const normalized: Group[] = [];
	for (const group of groups) {
		if (!normalized.some((existing) => existing.id === group.id)) {
			normalized.push({ ...group, name: uniqueGroupName(group.name, normalized) });
		}
	}
	groups = normalized;
	if (!groups.length) groups = [{ ...initialState.groups[0], ...freshDeck() }];
	const activeGroupId = groups.some((group) => group.id === raw.activeGroupId)
		? (raw.activeGroupId as string)
		: groups[0].id;
	return {
		groups,
		activeGroupId,
		seenRules: raw.seenRules === true,
		recentCards: readRecent(extras.recentCards),
		soundPreset: isSoundPreset(extras.soundPreset) ? extras.soundPreset : "classic",
	};
}

/** Lock the read/check/write together. Without locks, keep the game playable and offer a backup. */
export async function save(state: State): Promise<SaveStatus> {
	if (!state.ready) return "saved";
	if (!globalThis.navigator?.locks) return "unavailable";
	try {
		return await navigator.locks.request(STORAGE_KEY, () => saveSnapshot(state));
	} catch {
		return "unavailable";
	}
}

function saveSnapshot(state: State): SaveStatus {
	if (!state.ready) return "saved";
	try {
		const { groups, activeGroupId, seenRules, recentCards, soundPreset } = state;
		const text = JSON.stringify({
			groups: groups.map(({ id, name, players, games, events, ...deck }) => ({
				id,
				name,
				players,
				games,
				...toLegacyDeck(deck),
				events,
			})),
			activeGroupId,
			seenRules,
		});
		const decks = groups.map(({ id, order, pos }) => ({ id, order, pos }));
		const extras = JSON.stringify({ decks, recentCards, soundPreset });
		if (localStorage.getItem(STORAGE_KEY) !== lastSnapshot) return "conflict";
		if (readExtras(lastSnapshot) !== lastExtras) return "conflict";
		if (legacySnapshot !== undefined && localStorage.getItem(LEGACY_STORAGE_KEY) !== legacySnapshot) return "conflict";
		if (damagedSnapshot) keepDamaged("v2", lastSnapshot);
		if (damagedExtras) keepDamaged("extras", lastExtras);
		settlePending();
		const newSnapshot = text !== lastSnapshot;
		const newExtras = extras !== lastExtras;
		if (newSnapshot && newExtras) {
			localStorage.setItem(PENDING_KEY, JSON.stringify({ snapshot: digest(text), extras: lastExtras }));
		}
		if (newExtras) localStorage.setItem(EXTRAS_KEY, extras);
		if (newSnapshot) localStorage.setItem(STORAGE_KEY, text);
		// Both are stored. Until here a failure leaves the last values alone, so a retry starts over.
		lastSnapshot = text;
		lastExtras = extras;
		damagedSnapshot = false;
		damagedExtras = false;
		if (newSnapshot) legacySnapshot = undefined;
		if (newSnapshot && newExtras) localStorage.removeItem(PENDING_KEY);
		return "saved";
	} catch {
		return "unavailable";
	}
}

export function exportBackup(state: State): string {
	return JSON.stringify({ format: "manic-minute-backup", version: 2, groups: state.groups });
}

/** Imports are copies: existing local groups are never overwritten. Reject malformed backups as a whole. */
export function importBackup(text: string): Group[] {
	const raw: unknown = JSON.parse(text);
	if (
		!isRecord(raw) ||
		raw.format !== "manic-minute-backup" ||
		(raw.version !== 1 && raw.version !== 2) ||
		!Array.isArray(raw.groups) ||
		!raw.groups.length
	)
		throw new Error("Invalid backup");
	return raw.groups.map((value) => {
		const group = readGroup(value);
		if (!group) throw new Error("Invalid backup");
		return { ...group, id: newId() };
	});
}

export function currentCard(state: State): Card {
	return cardAt(activeGroup(state));
}

function showCard(state: State): State {
	const { order, pos } = activeGroup(state);
	return { ...state, screen: "card", recentCards: rememberCard(state.recentCards, order[pos]) };
}

function nextCard(state: State): State {
	const { order, pos } = activeGroup(state);
	const deck = pos + 1 < order.length ? { order, pos: pos + 1 } : freshDeck(state.recentCards, order[pos]);
	return showCard({ ...updateGroup(state, deck), pick: null });
}

function uniqueGroupName(name: string, groups: Group[]): string {
	name = name.trim();
	let candidate = name;
	for (let suffix = 2; groups.some((group) => group.name.trim().toLowerCase() === candidate.toLowerCase()); suffix++) {
		const ending = ` (${suffix})`;
		candidate = name.slice(0, 40 - ending.length) + ending;
	}
	return candidate;
}

function transition(state: State, action: Action): State {
	const group = activeGroup(state);
	switch (action.type) {
		case "clock":
			return state;
		case "roster": {
			if (
				(state.screen !== "home" && !(state.screen === "players" && state.back === "home")) ||
				group.events?.length ||
				group.id !== "default"
			)
				return state;
			// The score sheet can open before the asynchronous roster arrives.
			// Only extend an idle hub roster. Leave local or edited games alone.
			const rosterIds = new Set(action.players.map((p) => p.id));
			if (group.players.some((p) => p.score !== 0 || !rosterIds.has(p.id))) return state;
			const known = new Set(group.players.map((p) => p.id));
			const added = action.players.filter((p) => !known.has(p.id)).slice(0, 10 - group.players.length);
			if (!added.length) return state;
			const players = [...group.players, ...added.map(({ id, name }) => ({
				id, name: name.trim().slice(0, 20), score: 0,
			}))];
			return isPlayers(players) ? updateGroup(state, { players }) : state;
		}
		case "hydrate": {
			return { ...state, ...load(), ready: true };
		}
		case "home":
			return { ...state, screen: "home", pick: null };
		case "play":
			if (!state.seenRules) return { ...state, screen: "rules", back: "card", mode: action.mode, pick: null };
			return showCard({ ...state, mode: action.mode, pick: null });
		case "players":
			return { ...state, screen: "players", back: state.screen === "players" ? "home" : state.screen };
		case "closePlayers":
			return state.back === "card" ? showCard(state) : { ...state, screen: state.back };
		case "rules":
			// The hub header can open help from any screen. From the score sheet, closing help returns
			// to wherever the sheet would have, since only one screen is remembered.
			if (state.screen === "rules") return state;
			return { ...state, screen: "rules", back: state.screen === "players" ? state.back : state.screen };
		case "closeRules":
			return state.back === "card"
				? showCard({ ...state, seenRules: true })
				: { ...state, screen: state.back, seenRules: true };
		case "setSoundPreset":
			return { ...state, soundPreset: action.preset };
		case "pick":
			return { ...state, pick: action.topic };
		case "start":
			return state.pick === null ? state : { ...state, screen: "timer" };
		case "finish":
			return { ...state, screen: "award" };
		case "skip":
			return nextCard(state);
		case "award": {
			const players = group.players.map((p) =>
				p.id === action.playerId ? { ...p, score: Math.min(Number.MAX_SAFE_INTEGER, p.score + 1) } : p,
			);
			return nextCard(updateGroup(state, { players }));
		}
		case "addPlayer": {
			const name = action.name.trim().slice(0, 20);
			if (!name || group.players.length >= 10) return state;
			const id = newId();
			return updateGroup(state, { players: [...group.players, { id, name, score: 0 }] });
		}
		case "removePlayer":
			return updateGroup(state, { players: group.players.filter((p) => p.id !== action.id) });
		case "adjust":
			return updateGroup(state, {
				players: group.players.map((p) =>
					p.id === action.id
						? { ...p, score: Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, p.score + action.delta)) }
						: p,
				),
			});
		case "finishGame":
			if (state.back === "award" || !group.players.length || group.games.some((game) => game.id === action.id))
				return state;
			return {
				...updateGroup(state, {
					games: [
						{
							id: action.id,
							events: matchResult(group, action).events,
							finishedAt: action.finishedAt,
							players: group.players.map((p) => ({ ...p })),
						},
						...group.games,
					],
					events: undefined,
					players: group.players.map((p) => ({ ...p, score: 0 })),
				}),
				back: "home",
				pick: null,
			};
		case "addGroup": {
			const name = action.name.trim().slice(0, 40);
			if (!name || state.groups.some((group) => group.id === action.id)) return state;
			return {
				...state,
				groups: [
					...state.groups,
					{
						id: action.id,
						name: uniqueGroupName(name, state.groups),
						players: [],
						...freshDeck(state.recentCards),
						games: [],
					},
				],
				activeGroupId: action.id,
				pick: null,
				back: "home",
			};
		}
		case "selectGroup":
			return state.groups.some((group) => group.id === action.id)
				? { ...state, activeGroupId: action.id, pick: null, back: "home" }
				: state;
		case "deleteGroup": {
			if (state.groups.length <= 1) return state;
			const groups = state.groups.filter((item) => item.id !== state.activeGroupId);
			return { ...state, groups, activeGroupId: groups[0].id, pick: null, back: "home" };
		}
		case "renameGroup": {
			const name = action.name.trim().slice(0, 40);
			return name
				? updateGroup(state, {
						name: uniqueGroupName(
							name,
							state.groups.filter((item) => item.id !== group.id),
						),
					})
				: state;
		}
		case "importGroups": {
			if (!action.groups.length) return state;
			const groups = [...state.groups];
			for (const imported of action.groups) groups.push({ ...imported, name: uniqueGroupName(imported.name, groups) });
			return { ...state, groups, activeGroupId: action.groups[0].id, pick: null, back: "home" };
		}
	}
}

type ReplayEvent = { at: number; label: string; detail?: string };
export function matchResult(group: Group, action: Extract<Action, { type: "finishGame" }>) {
	const endedAt = Math.max(Date.parse(action.finishedAt), group.events?.at(-1)?.at ?? 0);
	const high = Math.max(...group.players.map((p) => p.score));
	const players = group.players.map(({ id, name, score }) => ({ playerId: id, name, score, won: score === high && high > 0 }));
	const events = [
		...(group.events ?? []),
		{ at: endedAt, label: "Game finished", detail: players.map((p) => `${p.name} ${p.score}`).join(", ") },
	];
	return { id: action.id, game: "manic-minute" as const, startedAt: events[0].at, endedAt, players, events };
}

export function reducer(state: State, action: Action): State {
	const next = transition(state, action);
	if (next === state && action.type !== "clock") return state;
	const before = activeGroup(state);
	const after = activeGroup(next);
	const events: ReplayEvent[] = [];
	const at = Math.max(Date.now(), before.events?.at(-1)?.at ?? 0);
	function log(label: string, detail?: string) {
		events.push({ at, label, ...(detail ? { detail } : {}) });
	}
	switch (action.type) {
		case "play":
			log(action.mode === "timer" ? "Timed game" : "Cards only");
			break;
		case "pick":
			log("Topic selected", currentCard(state)[action.topic]);
			break;
		case "start":
			log("Timer started", `${currentCard(state)[state.pick ?? 0]} (60s)`);
			break;
		case "clock":
			log(action.label, `${Math.round(action.remaining)} ms left`);
			break;
		case "finish":
			if (state.mode === "cards") log("Round ended", currentCard(state).join(" / "));
			break;
		case "skip":
			log("Card skipped", currentCard(state).join(" / "));
			break;
		case "award": {
			const winner = after.players.find((p) => p.id === action.playerId);
			log(
				winner ? "Card awarded" : "No point",
				winner ? `${winner.name} scored, total ${winner.score}` : currentCard(state).join(" / "),
			);
			break;
		}
		case "addPlayer":
			log("Player added", after.players[after.players.length - 1].name);
			break;
		case "removePlayer":
		case "adjust": {
			const old = before.players.find((p) => p.id === action.id);
			const player = after.players.find((p) => p.id === action.id);
			if (old && old.score !== player?.score)
				log(
					player ? "Score adjusted" : "Player removed",
					player ? `${old.name} from ${old.score} to ${player.score}` : `${old.name} at ${old.score}`,
				);
			break;
		}
		case "home":
			if (state.screen === "timer") log("Timer abandoned");
			break;
	}
	if (
		next.screen === "card" &&
		(action.type === "play" || action.type === "closeRules" || action.type === "award" || action.type === "skip")
	)
		log(`Card ${after.pos + 1}`, currentCard(next).join(" / "));
	if (!events.length) return next;
	if (!before.events?.length && before.players.length)
		events.unshift({
			at,
			label: "Starting scores",
			detail: before.players.map((p) => `${p.name} ${p.score}`).join(", "),
		});
	return updateGroup(next, { events: [...(before.events ?? []), ...events] });
}
