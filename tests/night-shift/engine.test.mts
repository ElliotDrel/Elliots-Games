import assert from "node:assert/strict";
import test from "node:test";
import {
	advance,
	advanceSave,
	completedMatch,
	crew,
	crewSize,
	finish,
	type Move,
	newGame,
	picked,
	score,
	winner,
} from "../../games/night-shift/engine.ts";
import { fresh, parseSave } from "../../games/night-shift/storage.ts";
import type { Game, Save } from "../../games/night-shift/types.ts";

const players = (n: number) => Array.from({ length: n }, (_, index) => `Seat ${index + 1}`);
const next = { type: "next" } as const;

for (let n = 5; n <= 10; n++) {
	for (const thievesWin of [false, true]) {
		test(`${n} seats, ${thievesWin ? "Thieves" : "Guards"} win after five galleries, reloading after every move`, () => {
			const initial = newGame(players(n), thievesWin, "optional");
			const start = fresh();
			let save: Save = {
				...start,
				game: initial,
				current: "friends",
				groups: [...start.groups, { ...start.groups[0], id: "friends", name: "Friends", seats: initial.names }],
			};
			const play = (move: Move, phase: Game["phase"]) => {
				save = parseSave(JSON.stringify({ ...save, ...advanceSave(save, move) }));
				assert.ok(save.game);
				assert.equal(save.game.phase, phase);
				if (phase !== "over") assert.equal(completedMatch(save.game), undefined);
				assert.equal(save.groups[1].games.length, phase === "over" ? 1 : 0);
				return save.game;
			};
			assert.equal(initial.phase, thievesWin ? "intro" : "roles");
			assert.equal(initial.thieves.length, n < 8 ? 2 : 3);
			assert.equal(new Set(initial.thieves).size, initial.thieves.length);
			let g = thievesWin ? play(next, "roles") : initial;
			for (let i = 0; i < n; i++) {
				assert.equal(g.index, i);
				g = play(next, i === n - 1 ? "lead" : "roles");
			}
			for (let round = 0; round < 5; round++) {
				assert.equal(g.lead, (initial.lead + round) % n);
				const seats = [g.thieves[0], ...g.names.map((_, i) => i).filter((i) => i !== g.thieves[0])];
				const size = n < 7 ? 2 : 3;
				const a = seats.slice(0, size);
				play({ type: "nominate", seats: a }, "swap");
				play({ type: "swap", out: a[size - 1], in: seats[size] }, "vote");
				play({ type: "vote", votesB: [] }, "decision");
				play({ type: "revote" }, "vote");
				const voteB = round % 2 === 0;
				g = play({ type: "vote", votesB: seats.slice(0, Math.floor(n / 2) + Number(voteB)) }, "decision");
				assert.equal(picked(g, n), voteB ? "B" : "A");
				assert.deepEqual(crew(g, n), (voteB ? [...a.slice(0, -1), seats[size]] : a).sort());
				g = play(next, "action");
				const steal = voteB === thievesWin;
				for (let i = 0; i < size; i++) {
					assert.equal(g.index, i);
					g = play({ type: "card", steal: steal && crew(g, n)[i] === g.thieves[0] }, "action");
				}
				assert.equal(g.index, size);
				assert.equal(g.rounds.length, round);
				g = play(next, "result");
				assert.equal(g.rounds[round].thefts, Number(steal));
				assert.deepEqual(Object.keys(g.rounds[round]).sort(), ["a", "b", "lead", "thefts", "votesB"]);
				g = play(next, round === 4 ? "over" : "lead");
			}
			assert.equal(winner(g.rounds), thievesWin ? "Thieves" : "Guards");
			assert.equal(score(g.rounds).guards, thievesWin ? 2 : 3);
			assert.equal(save.groups[0].games.length, 0);
			assert.deepEqual(save.groups[1].games[0].rounds, g.rounds);
			assert.deepEqual(advanceSave(save, next), {});
			const match = completedMatch(g);
			assert.ok(match);
			assert.equal(match.id, initial.replay?.id);
			assert.equal(match.players.filter((p) => p.won).length, thievesWin ? g.thieves.length : n - g.thieves.length);
			assert.ok(match.events.every((e) => e.at >= match.startedAt && e.at <= match.endedAt));
			const details = (label: string) => match.events.filter((e) => e.label === label).map((e) => e.detail);
			assert.equal(details("Role").length, n);
			assert.equal(details("Vote cancelled").length, 5);
			assert.equal(details("Vote").length, 10);
			assert.deepEqual(
				details("Vote").filter((_, i) => i % 2 === 1),
				g.rounds.map((r) => g.names.map((name, i) => `${name} -> ${r.votesB.includes(i) ? "B" : "A"}`).join(", ")),
			);
			assert.deepEqual(
				details("Secret card"),
				g.rounds.flatMap((r) =>
					crew(r, n).map((i) => `${g.names[i]} -> ${r.thefts && i === g.thieves[0] ? "Steal" : "Guard"}`),
				),
			);
			assert.ok(!JSON.stringify(save.groups).includes("Secret card"));
		});
	}
}

test("reject invalid moves, incomplete crews, bad votes and unauthorized cards", () => {
	for (const n of [4, 11]) assert.throws(() => newGame(players(n), false, "visible"));
	let g: Game = { ...newGame(players(5), false, "memory"), phase: "lead", thieves: [1, 2] };
	assert.throws(() => finish(g));
	for (const seats of [[0], [0, 0], [-1, 2], [1, 5], [0, 1, 2]])
		assert.equal(advance(g, { type: "nominate", seats }), g);
	g = advance(g, { type: "nominate", seats: [1, 0] });
	for (const [out, add] of [
		[2, 3],
		[1, 1],
		[1, 0],
		[0, 5],
	])
		assert.equal(advance(g, { type: "swap", out, in: add }), g);
	g = advance(g, { type: "swap", out: 0, in: 2 });
	for (const votesB of [[1, 1], [-1], [5], [1.5]]) assert.equal(advance(g, { type: "vote", votesB }), g);
	g = advance(advance(g, { type: "vote", votesB: [] }), next);
	assert.equal(advance(g, next), g);
	assert.equal(advance(g, { type: "card", steal: true }), g);
	g = advance(g, { type: "card", steal: false });
	g = advance(g, { type: "card", steal: true });
	assert.equal(advance(g, { type: "card", steal: true }), g);
	assert.equal(advance(g, next).rounds[0].thefts, 1);
});

test("multiple thefts only score once and a sweep ends early", () => {
	const g = newGame(players(6), false, "visible");
	const r = { lead: 1, a: [0, 1], b: [0, 2], votesB: [], thefts: crewSize(6) };
	const rounds = [r, r, r];
	assert.deepEqual(score(rounds), { guards: 0, thieves: 3 });
	assert.equal(advance({ ...g, phase: "result", rounds }, next).phase, "over");
});
