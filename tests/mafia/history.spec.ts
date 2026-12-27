import { expect, test } from "@playwright/test";
import { cards, defaults } from "../../games/mafia/game";
import { begin, result, transition } from "../../games/mafia/history";

test("no report during play, stable ID on correction, new ID on rematch", () => {
	const history = begin(["A", "B"], defaults, 100);
	const deck = cards(["Godfather", "Jester", "Narrator", "Doctor", "Doctor"]);
	for (const phase of ["start", "night", "day", "vote", "out", "hand", "end"])
		expect(result(history, deck, phase, 200)).toBeUndefined();
	const first = result(history, deck, "win:1:s:0:Jester.out:0", 201);
	const corrected = result(JSON.parse(JSON.stringify(history)), deck, "win:1:s:0:Mafia.out:0", 203);
	expect(first?.players.map((p) => p.won)).toEqual([false, true, undefined, false, false]);
	expect(corrected?.players.map((p) => p.won)).toEqual([true, false, undefined, false, false]);
	expect(corrected?.players[4]).toMatchObject({ name: "Player 5", role: "Doctor 2", team: "Town" });
	expect(corrected?.id).toBe(first?.id);
	expect(begin([], defaults, 204).id).not.toBe(first?.id);
});
test("records cues, withdrawn votes and no-elimination without guessing a target", () => {
	const labels = (from: string, to: string) => transition(defaults, from, to, 101).map((e) => e.label);
	expect(labels("vote:1:g", "out:1:g")).toContain("Someone was voted out");
	expect(labels("out:1:g", "vote:1:g")).toContain("Elimination withdrawn");
	expect(labels("vote:1:g", "night:2:g:0")).toContain("Vote: no elimination");
	expect(transition(defaults, "night:2:g:0", "night:2:g:1", 102)).toEqual([
		{ at: 102, label: "Night cue", detail: "Mafia, open your eyes. Agree on one victim and point to them." },
	]);
});
