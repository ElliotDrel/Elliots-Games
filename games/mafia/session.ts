import { storageKey } from "@/lib/hub/scope";
import { type AudioSettings, defaultAudio } from "./audio";
import { type Card, type Config, cards, defaults, setRole } from "./game";

import type { History } from "./history";
import { kept } from "./pending";

type Session = {
	history?: History;
	config: Config;
	deck: Card[];
	index: number;
	progress: string;
	activity: number;
	// The winner is final and on its way to history.
	final?: boolean;
};
export type Save = { session: Session | null; audio: AudioSettings; setup: Config };
const key = storageKey("mafia-v1");
export const lifetime = 24 * 60 * 60 * 1000;
export const initial: Save = { session: null, audio: defaultAudio, setup: defaults };

export function read(): Save {
	try {
		const stored = JSON.parse(localStorage.getItem(key) ?? "null");
		if (!stored) return initial;
		const session = stored.session;
		// Give a pre-upgrade deal without a timestamp one final day to resume.
		if (session && session.activity === undefined) session.activity = Date.now();
		const active =
			session?.config?.counts &&
			Array.isArray(session.deck) &&
			typeof session.progress === "string" &&
			session.activity + lifetime > Date.now();
		if (active && typeof session.deck[0] === "string") session.deck = cards(session.deck);
		const audio = { ...defaultAudio };
		for (const key of Object.keys(audio) as (keyof AudioSettings)[]) if (stored.audio?.[key] === 0) audio[key] = 0;
		let setup: Config = stored.setup?.counts ? stored.setup : defaults;
		// Apply the new small-table default once, leaving an existing deal untouched.
		if (
			!stored.version &&
			setup.players - Number(setup.narrator) < 7 &&
			setup.counts.Detective === 1 &&
			!setup.firstInvestigate
		)
			setup = setRole(setup, "Detective", 0);
		return { session: active ? session : null, audio, setup };
	} catch {
		return initial;
	}
}

export function persist(saved: Save) {
	try {
		const { session } = saved;
		// Without a stored result, the deal is the only copy of this game.
		const finished = session?.progress.startsWith("win:") && session.history && kept(session.history.id);
		localStorage.setItem(key, JSON.stringify({ version: 2, ...saved, session: finished ? null : session }));
	} catch {
		/* Private storage may be unavailable. Keep playing in memory. */
	}
}
