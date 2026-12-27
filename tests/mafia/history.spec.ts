import { expect, test } from "@playwright/test";
import { cards, defaults } from "../../games/mafia/game";
import { begin, eventTime, result, transition } from "../../games/mafia/history";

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

test("a clock rollback cannot reverse the replay or put victory before a saved turn", () => {
	const history = begin([], defaults, 100);
	history.events.push({ at: 300, label: "Card passed" });
	expect(eventTime(history, 75)).toBe(300);
	// A deal from an older version may already have reversed timestamps.
	history.events.push({ at: 80, label: "Day 1" }, { at: 90, label: "Town wins" });
	const match = result(history, cards(["Civilian", "Mafia"]), "win:1:s:0:Town.out:0", 90);
	expect(match?.events.map((event) => event.at)).toEqual([100, 300, 300, 300]);
	expect(match?.endedAt).toBe(300);
});

test("failed Mafia saves survive a rematch and retry only in the original group", async ({ page }) => {
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const queued = () =>
		page.evaluate(() =>
			Object.keys(localStorage)
				.filter((key) => key.startsWith("mafia-pending-v1"))
				.map((key) => JSON.parse(localStorage.getItem(key) ?? "null")),
		);
	await page.goto("/groups");
	await page.getByLabel("Group name").fill("Friday Night");
	await page.getByLabel("Who’s in it?").fill("Alex, Bea, Cal, Dee, Eve");
	await button("Create group").click();
	await page.getByRole("link", { name: "Mafia", exact: true }).click();
	await button("Play").click();
	await expect(button("5 players, type a number")).toBeVisible();
	const setup = page.url();
	await button("Deal Cards").click();

	// Block only the hub's writes. Keep the failure across a refresh, then recover on foreground.
	function failWrites() {
		if (!new URLSearchParams(location.search).has("group")) return;
		const put = IDBObjectStore.prototype.put;
		IDBObjectStore.prototype.put = function (value, key) {
			if (this.name === "shelves" && sessionStorage.getItem("full"))
				throw new DOMException("Test quota exceeded", "QuotaExceededError");
			return put.call(this, value, key);
		};
	}
	await page.evaluate(() => sessionStorage.setItem("full", "yes"));
	await page.evaluate(failWrites);
	await page.addInitScript(failWrites);
	await page.clock.setFixedTime(Date.now() - 3600000);
	for (const [index, winner] of ["Town", "Mafia"].entries()) {
		for (let seat = 1; seat <= 5; seat++) {
			await page.getByRole("button", { name: /Hold to reveal/ }).press("Space");
			await button(seat === 5 ? "Start game" : "Next Player").click();
		}
		await button("End game").click();
		expect(await queued()).toHaveLength(index);
		await button(`${winner} wins`).click();
		await expect(page.getByRole("alert").filter({ hasText: "Mafia saved this replay" })).toBeVisible();
		await expect.poll(queued).toHaveLength(index + 1);
		if (!index) await button("Rematch").click();
	}
	const saved: NonNullable<ReturnType<typeof result>>[] = await queued();
	expect(saved[0].id).not.toBe(saved[1].id);
	for (const game of saved) {
		expect(game.events[0].at).toBe(game.startedAt);
		expect(game.events.at(-1)?.at).toBe(game.endedAt);
		expect(game.events.every((event) => event.at >= game.startedAt)).toBe(true);
	}
	await page.goto("/mafia/home");
	await expect(button("Play")).toBeVisible();
	expect(await queued()).toHaveLength(2);
	await page.goto("/history");
	await expect(page.getByRole("heading", { name: "Nothing played yet" })).toBeVisible();
	await page.goto(setup);
	const warning = page.getByRole("alert").filter({ hasText: "Mafia saved this replay" });
	await expect(warning).toBeVisible();
	expect(await queued()).toHaveLength(2);
	await page.evaluate(() => {
		sessionStorage.removeItem("full");
		document.dispatchEvent(new Event("visibilitychange"));
	});
	await expect.poll(queued).toHaveLength(0);
	await expect(warning).toHaveCount(0);
	await page.reload();
	await expect(button("5 players, type a number")).toBeVisible();
	await page.goto(`/history${new URL(setup).search}`);
	await expect(page.getByRole("heading", { name: "Friday Night history" })).toBeVisible();
	const matches = page.locator(".hub-games a");
	await expect(matches).toHaveCount(2);
	for (const game of saved) await expect(page.locator(`a[href="/history?match=${game.id}"]`)).toBeVisible();
});
