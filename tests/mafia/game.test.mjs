import assert from "node:assert/strict";
import test from "node:test";
import { balance, deal, defaults, maxPlayers, roles, setRole, update } from "../../games/mafia/game.ts";

test("initial deck and recommended table sizes", () => {
	assert.deepEqual(balance(defaults), { rounds: 3, error: "" });
	for (const [index, mafia] of [1, 1, 1, 1, 2, 2, 3, 3, 4, 4].entries()) {
		const players = 5 + index;
		const config = update(defaults, { players });
		assert.equal(config.counts.Mafia, mafia);
		const detectives = players < 7 ? 0 : 1;
		assert.equal(config.counts.Civilian, players - mafia - detectives);
		assert.equal(config.counts.Detective, detectives);
		assert.equal(config.counts.Doctor, 0);
	}
});

test("custom Mafia counts allow two votes but block fewer", () => {
	const four = setRole(defaults, "Mafia", 4);
	assert.deepEqual(balance(four), { rounds: 1, error: "Add 1 player or remove 1 Mafia." });
	assert.throws(() => deal(four), /Add 1 player/);
	const short = update(four, { players: 11 });
	assert.equal(short.counts.Mafia, 4);
	assert.deepEqual(balance(short), { rounds: 2, error: "" });
	assert.equal(balance(update(short, { players: 13 })).rounds, 3);
	assert.throws(() => deal(setRole(defaults, "Mafia", 0)), /Mafia/);
	const largest = update(defaults, { players: maxPlayers });
	assert.equal(balance(setRole(largest, "Mafia", 24)).error, "Remove 1 Mafia.");
});

test("detectives default by active seats, with manual overrides for small games", () => {
	const six = update(defaults, { players: 7, auto: false, narrator: true });
	assert.equal(six.counts.Detective, 0);
	assert.equal(update(six, { narrator: false }).counts.Detective, 1);
	assert.equal(update(six, { players: 8 }).counts.Detective, 1);
	assert.equal(update(setRole(six, "Detective", 1), { timer: 60 }).counts.Detective, 1);
	assert.equal(update(defaults, { players: 7, auto: false, firstKill: true }).counts.Detective, 1);
});

test("Civilian adjustments move the table size without silently changing other roles", () => {
	const fewer = setRole(defaults, "Civilian", 6);
	assert.equal(fewer.players, 9);
	assert.deepEqual(fewer.counts, { ...defaults.counts, Civilian: 6 });
	assert.deepEqual(setRole(fewer, "Civilian", 7), defaults);
	assert.equal(setRole(update(defaults, { players: 5 }), "Civilian", 3).players, 5);
});

test("all five positions have exactly equal access to each card in a five-player deal", (t) => {
	// Exhaust every Fisher-Yates branch once, including the rejected tail for size 5.
	const game = setRole(setRole(update(defaults, { players: 5 }), "Doctor", 2), "Detective", 2);
	const totals = Array.from({ length: 5 }, () => ({}));
	const orders = new Set();
	let draws = [];
	t.mock.method(crypto, "getRandomValues", (buffer) => {
		assert.ok(draws.length);
		buffer[0] = draws.shift();
		return buffer;
	});
	for (let i = 0; i < 120; i++) {
		draws = [0xffffffff, i % 5, Math.floor(i / 5) % 4, Math.floor(i / 20) % 3, Math.floor(i / 60)];
		const names = deal(game).map((card) => card.name);
		orders.add(names.join(","));
		names.forEach((name, seat) => {
			totals[seat][name] = (totals[seat][name] ?? 0) + 1;
		});
		assert.equal(draws.length, 0);
	}
	assert.equal(orders.size, 120);
	for (const seat of totals)
		assert.deepEqual(seat, { Mafia: 24, "Detective 1": 24, "Detective 2": 24, "Doctor 1": 24, "Doctor 2": 24 });
});

test("only human mode permits a narrator card and first-night actions", () => {
	const human = update(defaults, { auto: false, narrator: true, firstKill: true, firstInvestigate: true });
	assert.equal(human.counts.Narrator, 1);
	assert.equal(human.counts.Civilian, 7);
	assert.equal(setRole(human, "Detective", 0).firstInvestigate, false);
	assert.deepEqual(update(human, { auto: true }), defaults);
	assert.equal(balance(update(human, { players: 5 })).error, "Add 2 players.");
});

test("extra roles displace civilians and a smaller table needs enough seats", () => {
	let config = setRole(setRole(defaults, "Doctor", 2), "Detective", 2);
	for (const role of ["Godfather", "Bodyguard", "Vigilante", "Jester"]) {
		config = setRole(config, role, 2);
		assert.equal(config.counts[role], 1);
	}
	assert.equal(config.counts.Civilian, 0);
	assert.equal(balance(config).rounds, 2);
	assert.deepEqual(setRole(config, "Doctor", 3), config);
	assert.equal(setRole(config, "Civilian", 1).players, 11);
	assert.deepEqual(setRole(config, "Narrator", 1), config);
	assert.throws(() => deal(update(config, { players: 8 })), /remove 2 roles/);
	for (const role of Object.keys(roles)) {
		assert.equal(deal(config).filter((card) => card.role === role).length, config.counts[role]);
	}
});

test("every supported group size, Mafia count and first night matches simulated parity", () => {
	for (let players = 5; players <= maxPlayers; players++) {
		for (const narrator of [false, true]) {
			for (const firstKill of [false, true]) {
				const base = update(defaults, { players, auto: false, narrator, firstKill });
				for (let mafia = 1; mafia <= players - Number(narrator) - 1; mafia++) {
					const config = setRole(base, "Mafia", mafia);
					let town = players - Number(narrator) - mafia - Number(firstKill);
					let votes = 0;
					while (town > mafia) {
						votes++;
						town--; // The group votes out a town member.
						if (town > mafia) town--; // The Mafia kill succeeds.
					}
					const { rounds, error } = balance(config);
					assert.equal(rounds, votes);
					assert.equal(Boolean(error), votes < 2);
					if (!error) assert.equal(deal(config).length, players);
				}
			}
		}
	}
});
