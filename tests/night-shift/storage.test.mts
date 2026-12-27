import assert from "node:assert/strict";
import test from "node:test";
import { advanceSave, crewSize, type Move, newGame } from "../../games/night-shift/engine.ts";
import { fresh, KEY, load, parseSave, persist } from "../../games/night-shift/storage.ts";
import type { Save } from "../../games/night-shift/types.ts";

test("saves survive every handoff, vote, result and final reveal", () => {
	for (let n = 5; n <= 10; n++) {
		const seats = Array.from({ length: n }, (_, i) => `Player ${i + 1}`);
		let save: Save = fresh();
		save.groups[0].seats = seats;
		save.groups[0].players = seats.slice(1); // one guest
		save.game = newGame(seats, true, "visible");
		const step = (move: Move) => {
			const next = { ...save, ...advanceSave(save, move) };
			assert.notDeepEqual(next, save);
			save = parseSave(JSON.stringify(next));
			assert.deepEqual(save, next);
		};
		for (let i = 0; i <= n; i++) step({ type: "next" });
		const size = crewSize(n);
		for (let i = 0; i < 3; i++) {
			step({ type: "nominate", seats: Array.from({ length: size }, (_, seat) => seat) });
			step({ type: "swap", out: 0, in: size });
			step({ type: "vote", votesB: [0, 1] });
			step({ type: "revote" });
			step({ type: "vote", votesB: [] });
			step({ type: "next" });
			for (let j = 0; j < size; j++) step({ type: "card", steal: false });
			step({ type: "next" });
			step({ type: "next" });
		}
		assert.equal(save.groups[0].games.length, 1);
		assert.equal(save.game?.phase, "over");
		const result = save.groups[0].games[0];
		result.rounds[0].votesB = [n];
		assert.throws(() => parseSave(JSON.stringify(save)));
	}
});

test("dealing and restoring enforce the same player names", () => {
	const game = newGame(["Ana", "Ben", "Cy", "Dee", "Eve"], false, "optional");
	for (const badName of ["", " ", " Eli", "Eli ", "Z".repeat(21), "ANA"]) {
		const names = [...game.names.slice(0, 4), badName];
		assert.throws(() => newGame(names, false, "optional"));
		assert.throws(() => parseSave(JSON.stringify({ ...fresh(), game: { ...game, names } })));
	}
});

test("a reveal keeps its leader and the next gallery rotates clockwise, including wraparound", () => {
	const game = newGame(["A", "B", "C", "D", "E"], false, "optional");
	const round = { lead: 4, a: [0, 1], b: [0, 2], votesB: [], thefts: 0 };
	const resume = (phase: "lead" | "result", lead: number) =>
		parseSave(JSON.stringify({ ...fresh(), game: { ...game, phase, lead, rounds: [round] } }));
	assert.doesNotThrow(() => resume("result", 4));
	assert.doesNotThrow(() => resume("lead", 0));
	assert.throws(() => resume("result", 0));
	assert.throws(() => resume("lead", 4));

	const save = fresh();
	const result = { ...game, rounds: [round, { ...round, lead: 0 }, { ...round, lead: 1 }], ended: game.started };
	save.groups[0].games.push(result);
	assert.doesNotThrow(() => parseSave(JSON.stringify(save)));
	result.rounds[1].lead = 2;
	assert.throws(() => parseSave(JSON.stringify(save)));
});

test("rejects incompatible, damaged and inconsistent backups", () => {
	const save = fresh();
	const group = save.groups[0];
	const game = newGame(["A", "B", "C", "D", "E"], false, "optional");
	const bad = [
		{ ...save, game: { ...game, replay: { id: "invalid", events: [] } } },
		{
			...save,
			game: { ...game, replay: { ...game.replay, events: [{ label: "Card", detail: {}, at: game.started }] } },
		},
		null,
		{},
		{ ...save, version: 2 },
		{ ...save, current: "gone" },
		{ ...save, groups: [] },
		{ ...save, groups: [group, group] },
		{ ...save, settings: { ...save.settings, timer: -1 } },
		{ ...save, groups: [{ ...group, players: ["Ana", "ana"] }] },
		{ ...save, groups: [{ ...group, games: [{}] }] },
		{ ...save, game: { ...game, phase: "intro" } },
		{ ...save, game: { ...game, phase: "action" } },
		{ ...save, game: { ...game, phase: "result" } },
		{ ...save, game: { ...game, index: 5 } },
		{ ...save, game: { ...game, thieves: [1, 1] } },
		{ ...save, game: { ...game, thieves: [1, 5] } },
		{ ...save, game: { ...game, phase: "decision", a: [0, 1], b: [0, 1] } },
	];
	for (const value of bad) assert.throws(() => parseSave(JSON.stringify(value)));
});

test("empty, corrupt and unavailable storage stay distinguishable", (t) => {
	const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
	t.after(() => {
		if (original) Object.defineProperty(globalThis, "localStorage", original);
		else Reflect.deleteProperty(globalThis, "localStorage");
	});
	let data: string | null = null;
	Object.defineProperty(globalThis, "localStorage", {
		configurable: true,
		value: {
			getItem(key: string) {
				assert.equal(key, KEY);
				return data;
			},
			setItem(key: string, value: string) {
				assert.equal(key, KEY);
				data = value;
			},
		},
	});
	const save = load();
	assert.deepEqual(save, fresh());
	save.groups[0].name = "Friday night";
	persist(save);
	assert.deepEqual(load(), save);
	data = "{";
	assert.throws(load);
	assert.equal(data, "{");
	Object.defineProperty(globalThis, "localStorage", {
		get() {
			throw new Error("Storage blocked");
		},
	});
	assert.throws(load, /blocked/);
	assert.throws(() => persist(save), /blocked/);
});
