import type { Game, HistoryMode, Result, Round, Save } from "./types";

export const crewSize = (n: number) => (n < 7 ? 2 : 3);
export const thiefCount = (n: number) => (n < 8 ? 2 : 3);

export const validLabel = (name: string, max: number) =>
	typeof name === "string" && name.length > 0 && name.length <= max && name.trim() === name;

export function validNames(players: string[]) {
	if (!Array.isArray(players)) return false;
	const seen = new Set<string>();
	for (const name of players) {
		if (!validLabel(name, 20) || seen.has(name.toLowerCase())) return false;
		seen.add(name.toLowerCase());
	}
	return true;
}

export function score(rounds: Round[]) {
	const thieves = rounds.filter((round) => round.thefts > 0).length;
	return { guards: rounds.length - thieves, thieves };
}

export function winner(rounds: Round[]) {
	const { guards, thieves } = score(rounds);
	if (guards >= 3) return "Guards";
	if (thieves >= 3) return "Thieves";
	return null;
}

export const picked = (round: Round, n: number) => (round.votesB.length > n / 2 ? "B" : "A");
export const crew = (round: Round, n: number) => (picked(round, n) === "B" ? round.b : round.a);

function emptyRound(lead: number) {
	return { lead, index: 0, a: [], b: [], votesB: [], thefts: 0 };
}

// Local HTTP on a shared Wi-Fi network may lack the secure-context UUID API.
function matchId() {
	if (crypto.randomUUID) return crypto.randomUUID();
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	bytes[6] = (bytes[6] & 15) | 64;
	bytes[8] = (bytes[8] & 63) | 128;
	return Array.from(
		bytes,
		(byte, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + byte.toString(16).padStart(2, "0"),
	).join("");
}

export function newGame(names: string[], guided: boolean, history: HistoryMode): Game {
	if (!validNames(names)) throw new RangeError("Use distinct player names with 1–20 characters.");
	const n = names.length;
	if (n < 5 || n > 10) throw new RangeError("A table needs 5–10 players.");
	const seats = names.map((_, seat) => seat);
	const thieves = Array.from(
		{ length: thiefCount(n) },
		() => seats.splice(Math.floor(Math.random() * seats.length), 1)[0],
	);
	return {
		...emptyRound(Math.floor(Math.random() * n)),
		names: [...names],
		guided,
		history,
		thieves,
		started: Date.now(),
		replay: { id: matchId(), events: [] },
		phase: guided ? "intro" : "roles",
		rounds: [],
	};
}

export type Move =
	| { type: "next" }
	| { type: "nominate"; seats: number[] }
	| { type: "swap"; out: number; in: number }
	| { type: "vote"; votesB: number[] }
	| { type: "revote" }
	| { type: "card"; steal: boolean };

// UI selections are drafts. Only complete, valid moves change the saved game.
function transition(g: Game, move: Move): Game {
	const n = g.names.length;
	const valid = (seat: number) => Number.isInteger(seat) && seat >= 0 && seat < n;
	const uniqueSeats = (seats: number[]) => seats.every(valid) && new Set(seats).size === seats.length;
	switch (g.phase) {
		case "intro":
			if (move.type === "next") return { ...g, phase: "roles" };
			break;
		case "roles":
			if (move.type !== "next") break;
			return g.index + 1 === n ? { ...g, index: 0, phase: "lead" } : { ...g, index: g.index + 1 };
		case "lead":
			if (move.type === "nominate" && move.seats.length === crewSize(n) && uniqueSeats(move.seats))
				return { ...g, phase: "swap", a: [...move.seats].sort() };
			break;
		case "swap":
			if (move.type === "swap" && g.a.includes(move.out) && valid(move.in) && !g.a.includes(move.in))
				return { ...g, phase: "vote", b: g.a.map((s) => (s === move.out ? move.in : s)).sort() };
			break;
		case "vote":
			if (move.type === "vote" && uniqueSeats(move.votesB))
				return { ...g, phase: "decision", votesB: [...move.votesB].sort() };
			break;
		case "decision":
			if (move.type === "revote") return { ...g, phase: "vote", votesB: [] };
			if (move.type === "next") return { ...g, phase: "action" };
			break;
		case "action": {
			const players = crew(g, n);
			if (g.index < players.length) {
				if (move.type !== "card" || (move.steal && !g.thieves.includes(players[g.index]))) break;
				// The public timeline only receives the total.
				return { ...g, index: g.index + 1, thefts: g.thefts + Number(move.steal) };
			}
			// The last player returns the phone before anyone sees the result.
			if (move.type !== "next") break;
			const { lead, a, b, votesB, thefts } = g;
			return { ...g, ...emptyRound(lead), phase: "result", rounds: [...g.rounds, { lead, a, b, votesB, thefts }] };
		}
		case "result":
			if (move.type === "next")
				return winner(g.rounds) ? { ...g, phase: "over" } : { ...g, phase: "lead", lead: (g.lead + 1) % n };
			break;
	}
	return g;
}

// Keep private events out of Round, which drives the in-game timeline.
export function advance(g: Game, move: Move): Game {
	const next = transition(g, move);
	if (next === g || !g.replay) return next;
	const { names, lead, index, replay } = g;
	const n = names.length;
	const list = (seats: number[]) => seats.map((i) => names[i]).join(", ");
	const at = Math.max(g.started, replay.events.at(-1)?.at ?? 0, Date.now());
	function log(label: string, detail: string) {
		return { ...next, replay: { id: replay.id, events: [...replay.events, { at, label, detail }] } };
	}
	switch (move.type) {
		case "nominate":
			return log(`Round ${g.rounds.length + 1} - Crew A`, `${names[lead]} nominated ${list(next.a)}`);
		case "swap":
			return log(
				"Crew B",
				`${names[(lead + 1) % n]} replaced ${names[move.out]} with ${names[move.in]} - ${list(next.b)}`,
			);
		case "vote":
			return log("Vote", names.map((name, i) => `${name} -> ${next.votesB.includes(i) ? "B" : "A"}`).join(", "));
		case "revote":
			return log("Vote cancelled", "The table voted again");
		case "card":
			return log("Secret card", `${names[crew(g, n)[index]]} -> ${move.steal ? "Steal" : "Guard"}`);
		case "next":
			if (g.phase === "roles")
				return log("Role", `${names[index]} -> ${g.thieves.includes(index) ? "Thief" : "Guard"}`);
			if (g.phase === "decision") return log(`Crew ${picked(g, n)} selected`, list(crew(g, n)));
			if (g.phase === "action") {
				const tally = score(next.rounds);
				return log(
					g.thefts ? "Gallery robbed" : "Gallery safe",
					`Thefts ${g.thefts} - Guards ${tally.guards}, Thieves ${tally.thieves}`,
				);
			}
			if (next.phase === "over") return log("Game over", `${winner(next.rounds)} win`);
			return next;
	}
}

export function completedMatch(game: Game) {
	if (game.phase !== "over" || !game.replay) return;
	const { id, events } = game.replay;
	const winningTeam = winner(game.rounds);
	if (!winningTeam || !events.length) return;
	return {
		id,
		game: "night-shift" as const,
		startedAt: game.started,
		endedAt: events[events.length - 1].at,
		players: game.names.map((name, i) => {
			const thief = game.thieves.includes(i);
			const team = thief ? "Thieves" : "Guards";
			return { name, team, role: thief ? "Thief" : "Guard", won: team === winningTeam };
		}),
		events: events.map(({ at, label, detail }) => ({ at, label, detail })),
	};
}

export function finish(game: Game): Result {
	if (game.phase !== "over") throw new Error("The game is still in progress.");
	const { names, thieves, rounds, started } = game;
	return { names, thieves, rounds, started, ended: Math.max(started, Date.now()) };
}

export function advanceSave(save: Save, move: Move): Partial<Save> {
	if (!save.game) return {};
	const game = advance(save.game, move);
	if (game === save.game) return {};
	if (game.phase !== "over") return { game };
	const result = finish(game);
	const groups = save.groups.map((group) =>
		group.id === save.current ? { ...group, games: [result, ...group.games] } : group,
	);
	return { game, groups };
}
