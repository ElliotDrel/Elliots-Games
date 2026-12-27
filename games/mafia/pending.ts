import { recordMatch, report } from "@/lib/hub/bridge";
import { type Match, validMatch } from "@/lib/hub/model";
import { storageKey } from "@/lib/hub/scope";
import type { result } from "./history";

// A completed replay has its own key so starting a rematch or saving in a
// second tab cannot overwrite it. "/" separates even the unscoped guest key
// from every account and group suffix added by storageKey.
const scope = () => `${storageKey("mafia-pending-v1")}/`;
const prefix = scope();
const pending = new Map<string, Match>();
const writing = new Set<string>();

async function publish(match: Match) {
	if (writing.has(match.id) || scope() !== prefix) return;
	writing.add(match.id);
	const key = prefix + match.id;
	let durable = false;
	try {
		// Write synchronously before the victory screen retires the active deal.
		localStorage.setItem(key, JSON.stringify(match));
		durable = true;
	} catch {
		// IndexedDB can still work if localStorage is unavailable or full.
	}
	try {
		await recordMatch(match);
		pending.delete(match.id);
		try {
			localStorage.removeItem(key);
		} catch {
			// Replaying a committed ID on reload is harmless.
		}
	} catch {
		const message = durable
			? "Mafia saved this replay on this device. Reopen this game to retry adding it to history."
			: "Mafia couldn't save this replay. Keep this tab open and free up browser storage.";
		report(new Error(message));
	} finally {
		writing.delete(match.id);
	}
}

export function saveVictory(match: NonNullable<ReturnType<typeof result>>) {
	pending.set(match.id, match);
	void publish(match);
}

export function retryVictories() {
	if (scope() !== prefix) return;
	try {
		for (const key of Object.keys(localStorage)) {
			if (!key.startsWith(prefix)) continue;
			try {
				const match = JSON.parse(localStorage.getItem(key) ?? "null");
				if (match?.game === "mafia" && validMatch(match) && key === prefix + match.id && !pending.has(match.id))
					pending.set(match.id, match);
			} catch {
				// An unreadable entry must not block another game's replay.
			}
		}
	} catch {
		// Retry the in-memory queue even in private storage mode.
	}
	for (const match of pending.values()) void publish(match);
}
