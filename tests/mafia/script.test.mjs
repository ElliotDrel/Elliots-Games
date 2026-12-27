import assert from "node:assert/strict";
import test from "node:test";
import { defaults, setRole, update } from "../../games/mafia/game.ts";
import { dawn, nightScript } from "../../games/mafia/script.ts";

test("the first Auto night needs no private answers", () => {
	const cues = nightScript(defaults, 1);
	assert.deepEqual(
		cues.flatMap((c) => c.clips),
		["close", "meet", "sleep"],
	);
	assert.deepEqual(dawn(defaults, 1).clips, ["wake", "discuss"]);
});

test("night actions follow first-night settings and the active roles", () => {
	for (const firstKill of [true, false])
		for (const firstInvestigate of [true, false]) {
			const config = update(defaults, { auto: false, players: 20, firstKill, firstInvestigate });
			let deck = setRole(setRole(config, "Detective", 2), "Doctor", 2);
			for (const role of ["Vigilante", "Bodyguard", "Godfather"]) deck = setRole(deck, role, 1);
			for (const round of [1, 2]) {
				const attack = firstKill || round > 1;
				const investigate = firstInvestigate || round > 1;
				const actions = nightScript(deck, round).flatMap((cue) => cue.clips);
				assert.deepEqual(actions, [
					"close",
					attack ? "kill" : "meet",
					"boss",
					...(investigate ? ["sleep", "Detective", "1", "investigate", "sleep", "Detective", "2", "investigate"] : []),
					...(attack
						? ["sleep", "Doctor", "1", "protect", "sleep", "Doctor", "2", "protect", "sleep", "guard", "sleep", "shoot"]
						: []),
					"sleep",
				]);
			}
		}
});
