import assert from "node:assert/strict";
import test from "node:test";
import { balance, deal, defaults, maxPlayers, roles, setRole, update } from "../src/game.ts";

test("initial deck and recommended table sizes", () => {
	assert.deepEqual(balance(defaults), { rounds: 3, error: "" });
	for (const [index, mafia] of [1, 1, 1, 1, 2, 2, 3, 3, 4, 4].entries()) {
		const players = 5 + index;
		const config = update(defaults, { players });
		assert.equal(config.counts.Mafia, mafia);
		assert.equal(config.counts.Civilian, players - mafia - 1);
		assert.equal(config.counts.Detective, 1);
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
	assert.deepEqual(setRole(config, "Civilian", 1), config);
	assert.deepEqual(setRole(config, "Narrator", 1), config);
	assert.throws(() => deal(update(config, { players: 8 })), /remove 2 roles/);
	for (const role of Object.keys(roles)) {
		assert.equal(deal(config).filter((card) => card === role).length, config.counts[role]);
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
