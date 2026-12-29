import { handOffVictory } from "@/lib/hub/backup";
import { dismissResult, recordMatch, report } from "@/lib/hub/bridge";
import { type Match, validMatch } from "@/lib/hub/model";
import { storageKey } from "@/lib/hub/scope";
import type { result } from "./history";

type Victory = NonNullable<ReturnType<typeof result>>;

// A completed replay has its own key so starting a rematch or saving in a
// second tab cannot overwrite it. "/" separates even the unscoped guest key
// from every account and group suffix added by storageKey.
const scope = () => `${storageKey("mafia-pending-v1")}/`;
const prefix = scope();
// Final results from this tab that history has not accepted yet.
const pending = new Map<string, Match>();
const committed = new Set<string>();
const writing = new Set<string>();
const waiting = new Set<string>();

// History never changes a saved match, so the winner on screen stays out of it
// until the table is done with "Change winner". Its entry is already on disk.
// The lock tells other tabs that someone is still deciding, and the browser
// drops it if this tab dies, which leaves the entry for the next visit to save.
let staged: Match | undefined;
const holds = new Map<string, () => void>();

function hold(id: string) {
	if (holds.has(id) || !navigator.locks) return;
	const done = new Promise<void>((release) => holds.set(id, release));
	void navigator.locks.request(prefix + id, () => done).catch(() => {});
}

function store(match: Match) {
	try {
		localStorage.setItem(prefix + match.id, JSON.stringify(match));
		return true;
	} catch {
		// IndexedDB can still work if localStorage is unavailable or full.
		return false;
	}
}

function stored(id: string): Match | undefined {
	try {
		const match = JSON.parse(localStorage.getItem(prefix + id) ?? "null");
		if (match?.game === "mafia" && validMatch(match) && match.id === id) return match;
	} catch {
		// An unreadable entry must not block another game's replay.
	}
}

function forget(id: string) {
	try {
		localStorage.removeItem(prefix + id);
	} catch {
		// Replaying a committed ID on reload is harmless.
	}
}

// Whether a finished game survives without its deal.
export const kept = (id: string) => committed.has(id) || stored(id) !== undefined;

async function publish(match: Match) {
	if (writing.has(match.id) || scope() !== prefix) return;
	writing.add(match.id);
	store(match);
	try {
		await recordMatch(match);
		pending.delete(match.id);
		committed.add(match.id);
		forget(match.id);
	} catch {
		// Try again: leaving the game may have just freed the space its deal used.
		const message = store(match)
			? "Mafia saved this replay on this device. Reopen this game to retry adding it to history."
			: "Mafia couldn't save this replay. Keep this tab open and free up browser storage.";
		report(new Error(message));
	} finally {
		writing.delete(match.id);
	}
}

export function stageVictory(match: Victory) {
	hold(match.id);
	staged = match;
	// Write synchronously before the victory screen retires the active deal.
	store(match);
	// The bar would otherwise call the previous game this one's saved result.
	dismissResult();
}

// The hold stays, so another tab cannot save a winner between two choices.
export function withdrawVictory() {
	if (staged) forget(staged.id);
	staged = undefined;
}

export async function finishVictory(leaving = false) {
	const match = staged;
	if (!match) return;
	if (leaving && scope() === prefix) handOffVictory(match.id);
	staged = undefined;
	pending.set(match.id, match);
	await publish(match);
	holds.get(match.id)?.();
	holds.delete(match.id);
}

async function retry(id: string) {
	if (staged?.id === id || waiting.has(id)) return;
	waiting.add(id);
	// Read the entry only once no tab holds it. Its winner may have changed.
	const save = async () => {
		const match = pending.get(id) ?? stored(id);
		if (match) await publish(match);
	};
	try {
		await (navigator.locks ? navigator.locks.request(prefix + id, save) : save());
	} catch {
		// The entry stays on disk for the next retry.
	} finally {
		waiting.delete(id);
	}
}

// A deal that could not be retired hands over its own result as `recovered`.
export function retryVictories(recovered?: Victory) {
	if (scope() !== prefix) return;
	if (recovered) pending.set(recovered.id, recovered);
	const ids = new Set(pending.keys());
	try {
		for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) ids.add(key.slice(prefix.length));
	} catch {
		// Retry the in-memory queue even in private storage mode.
	}
	for (const id of ids) void retry(id);
}
