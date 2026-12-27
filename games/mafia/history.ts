import { type Card, type Config, roles } from "./game";
import { nightScript } from "./script";

type Entry = { at: number; label: string; detail?: string };
export type History = { id: string; startedAt: number; names: string[]; events: Entry[] };

// Keep wall-clock changes out of the replay without extending the deal's expiry.
export function eventTime(history: History | undefined, now: number) {
	return Math.max(now, history?.startedAt ?? 0, history?.events.at(-1)?.at ?? 0);
}

export function begin(names: string[], config: Config, at: number): History {
	return {
		id: crypto.randomUUID(),
		startedAt: at,
		names,
		events: [
			{
				at,
				label: "Deal started",
				detail: [
					`${config.players} cards`,
					config.auto ? "Auto" : config.narrator ? "Dealt narrator" : "Volunteer narrator",
					`${config.timer}s timer`,
					...Object.entries(config)
						.filter(([, v]) => v === true)
						.map(([k]) => k),
				].join(", "),
			},
		],
	};
}

// The table votes and points in person. Record prompts and confirmed outcomes only.
export function transition(config: Config, previous: string, next: string, at: number): Entry[] {
	const [before, , oldMode, oldIndex, , wasPaused] = previous.split(":");
	const [phase, round, mode, index, extra, paused] = next.split(":");
	const events: Entry[] = [];
	const add = (label: string, detail?: string) => events.push({ at, label, detail });
	if (before === "vote" && phase === "night") add("Vote: no elimination");
	if (before === "out" && phase === "vote") add("Elimination withdrawn");
	if (before === "win" && phase === "end") add("Winner reconsidered");
	if (phase === "win") add(`${extra.split(".")[0]} wins`);
	else if (phase !== before) {
		if (phase === "vote") add(`Day ${round} vote`);
		if (phase === "out" && before === "vote") add("Someone was voted out");
		if (phase === "hand") add("Narrator handoff");
		if (phase === "day") add(`Day ${round}`, before === "night" ? "Town wakes" : "Discussion resumed");
		if (phase === "night") add(`Night ${round}`, before === "end" ? "Resumed" : "Started");
		if (phase === "end") add("Winner selection");
	}
	if (mode !== oldMode) add("Narration", mode === "s" ? "Read aloud" : mode === "a" ? "Automatic" : "Step by step");
	if (phase === "night") {
		const script = nightScript(config, Number(round));
		if (before === "night" && paused !== wasPaused) add(paused === "1" ? "Paused" : "Resumed");
		if (mode === "s" && (before !== "night" || mode !== oldMode))
			add("Night script", script.map((c) => c.line).join(" "));
		else if (before !== phase || index !== oldIndex || mode !== oldMode)
			add(mode === "s" ? "Selected line" : "Night cue", script[Number(index)]?.line);
	}
	if (phase === "day" && before === "day" && Number(index) === config.timer && index !== oldIndex) add("Time to vote");
	return events;
}

export function result(history: History, deck: Card[], progress: string, endedAt: number) {
	const [phase, , , , extra] = progress.split(":");
	if (phase !== "win") return;
	const winner = extra.split(".")[0];
	const { id, startedAt, names } = history;
	// Older deals may already contain out-of-order events when resumed.
	let latest = startedAt;
	const events = history.events.map((event) => {
		latest = Math.max(latest, event.at);
		return latest === event.at ? event : { ...event, at: latest };
	});
	const players = deck.map(({ role, name: card }, i) => {
		const team = roles[role].team;
		return {
			name: names[i] || `Player ${i + 1}`,
			role: card,
			team,
			won: role === "Narrator" ? undefined : role === "Jester" ? winner === "Jester" : team === winner,
		};
	});
	return { id, startedAt, endedAt: Math.max(endedAt, latest), events, players, game: "mafia" as const };
}
