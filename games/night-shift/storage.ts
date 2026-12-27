import { storageKey } from "@/lib/hub/scope";
import { crew, crewSize, thiefCount, validLabel, validNames, winner } from "./engine.ts";
import type { Game, Result, Round, Save } from "./types";

export const KEY = storageKey("night-shift");

export function fresh(): Save {
	return {
		version: 1,
		current: "home",
		groups: [{ id: "home", name: "My Group", players: [], seats: [], games: [] }],
		settings: { history: "optional", sound: true, haptics: true, awake: true, timer: 0, motion: true },
		game: null,
	};
}

function check(condition: unknown): asserts condition {
	if (!condition) throw new Error("Invalid or unsupported Night Shift backup.");
}

const historyModes = ["memory", "optional", "visible"];
const phases = ["intro", "roles", "lead", "swap", "vote", "decision", "action", "result", "over"];
const integer = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
const unique = (items: unknown[]) => new Set(items).size === items.length;
const timestamp = (ms: number) => integer(ms, 8_640_000_000_000_000);

function seats(ids: number[], count: number) {
	check(Array.isArray(ids) && ids.every((id) => integer(id, count - 1)) && unique(ids));
}

function round(r: Round, count: number, phase: Game["phase"] | "recorded") {
	check(integer(r?.lead, count - 1));
	seats(r.a, count);
	seats(r.b, count);
	seats(r.votesB, count);
	const size = crewSize(count);
	const voted = ["decision", "action", "recorded"].includes(phase);
	const swapped = voted || phase === "vote";
	check(r.a.length === (swapped || phase === "swap" ? size : 0));
	check(r.b.length === (swapped ? size : 0));
	if (swapped) check(r.b.filter((id) => !r.a.includes(id)).length === 1);
	check(voted || !r.votesB.length);
	check(integer(r.thefts, phase === "action" || phase === "recorded" ? size : 0));
}

function match(g: Game | Result) {
	check(validNames(g?.names));
	const n = g.names.length;
	check(n >= 5 && n <= 10 && timestamp(g.started));
	seats(g.thieves, n);
	check(g.thieves.length === thiefCount(n));
	check(Array.isArray(g.rounds) && g.rounds.length <= 5);
	for (const [index, r] of g.rounds.entries()) {
		round(r, n, "recorded");
		check(r.lead === (g.rounds[0].lead + index) % n);
		check(r.thefts <= crew(r, n).filter((id) => g.thieves.includes(id)).length);
	}
	check(!winner(g.rounds.slice(0, -1)));
}

function active(g: Game) {
	match(g);
	// Older standalone backups have no replay. Never invent missing secret cards.
	if (g.replay !== undefined) {
		check(
			typeof g.replay?.id === "string" &&
				/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(g.replay.id),
		);
		check(Array.isArray(g.replay.events));
		let lastAt = g.started;
		for (const event of g.replay.events) {
			check(timestamp(event?.at) && event.at >= lastAt && validLabel(event.label, 64) && validLabel(event.detail, 512));
			lastAt = event.at;
		}
	}
	check(typeof g.guided === "boolean" && historyModes.includes(g.history) && phases.includes(g.phase));
	const n = g.names.length;
	round(g, n, g.phase);
	if (g.phase === "intro") check(g.guided);
	const last = g.rounds.at(-1);
	if (last) {
		const revealing = g.phase === "result" || g.phase === "over";
		check(g.lead === (revealing ? last.lead : (last.lead + 1) % n));
	}
	const limit = g.phase === "roles" ? n - 1 : g.phase === "action" ? crewSize(n) : 0;
	check(integer(g.index, limit));
	check(
		g.thefts <=
			crew(g, n)
				.slice(0, g.index)
				.filter((id) => g.thieves.includes(id)).length,
	);
	if (g.phase === "intro" || g.phase === "roles") check(g.rounds.length === 0);
	if (g.phase === "result") check(g.rounds.length > 0);
	else check(Boolean(winner(g.rounds)) === (g.phase === "over"));
}

// Validate imports and stored snapshots identically before exposing them to the UI.
export function parseSave(text: string): Save {
	const save: Save = JSON.parse(text);
	check(save?.version === 1 && Array.isArray(save.groups));
	const s = save.settings;
	check(s && historyModes.includes(s.history) && [0, 1, 2, 3, 5].includes(s.timer));
	check([s.sound, s.haptics, s.awake, s.motion].every((value) => typeof value === "boolean"));
	for (const group of save.groups) {
		check(validLabel(group?.id, 128) && validLabel(group.name, 32));
		check(validNames(group.players) && validNames(group.seats));
		check(group.seats.length <= 10 && Array.isArray(group.games));
		for (const result of group.games) {
			match(result);
			check(timestamp(result.ended) && result.ended >= result.started && winner(result.rounds));
		}
	}
	const ids = save.groups.map((group) => group.id);
	check(unique(ids) && ids.includes(save.current));
	if (save.game !== null) active(save.game);
	return save;
}

export function load(): Save {
	const text = localStorage.getItem(KEY);
	return text === null ? fresh() : parseSave(text);
}

export function persist(save: Save): void {
	localStorage.setItem(KEY, JSON.stringify(save));
}
