import { expect, type Page, test } from "@playwright/test";
import { cards, defaults } from "../../games/mafia/game";
import { begin, eventTime, result, transition } from "../../games/mafia/history";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const queued = (page: Page) =>
	page.evaluate(() =>
		Object.keys(localStorage)
			.filter((key) => key.startsWith("mafia-pending-v1"))
			.map((key) => JSON.parse(localStorage.getItem(key) ?? "null")),
	);
// What the group's history actually holds, read past the page's own state.
const recorded = (page: Page) =>
	page.evaluate(
		() =>
			new Promise<NonNullable<ReturnType<typeof result>>[]>((resolve, reject) => {
				const open = indexedDB.open("elliot-games-v1", 1);
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const read = open.result.transaction("shelves").objectStore("shelves").get("guest");
					read.onerror = () => reject(read.error);
					read.onsuccess = () => {
						open.result.close();
						resolve((read.result?.sessions ?? []).map((s: { data: unknown }) => s.data));
					};
				};
			}),
	);
async function createGroup(page: Page) {
	await page.goto("/groups");
	await page.getByLabel("Group name").fill("Friday Night");
	await page.getByLabel("Who’s in it?").fill("Alex, Bea, Cal, Dee, Eve");
	await button(page, "Create group").click();
	const link = page.getByRole("link", { name: "Mafia", exact: true });
	await expect(link).toBeVisible();
	return link;
}
async function setUp(page: Page) {
	const link = await createGroup(page);
	await link.click();
	const home = page.url();
	await button(page, "Play").click();
	await expect(button(page, "5 players, type a number")).toBeVisible();
	return home;
}
async function playTo(page: Page, winner: string) {
	for (let seat = 1; seat <= 5; seat++) {
		await page.getByRole("button", { name: /Hold to reveal/ }).press("Space");
		await button(page, seat === 5 ? "Start game" : "Next Player").click();
	}
	await button(page, "End game").click();
	await button(page, `${winner} wins`).click();
	await expect(button(page, "Change winner")).toBeVisible();
}
const winners = (match: NonNullable<ReturnType<typeof result>>) => [
	...new Set(match.players.filter((player) => player.won).map((player) => player.team)),
];

test("Mafia waits for hydration before accepting Play", async ({ page }) => {
	const link = await createGroup(page);
	const href = await link.evaluate((a: HTMLAnchorElement) => a.href);
	const { promise, resolve } = Promise.withResolvers<void>();
	await page.route("**/_next/static/**", async (route) => {
		if (route.request().resourceType() === "script") await promise;
		await route.continue();
	});
	await page.goto(href, { waitUntil: "commit" });
	const play = button(page, "Play");
	try {
		await expect(play).toBeDisabled();
	} finally {
		resolve();
	}
	await play.click();
	await expect(button(page, "5 players, type a number")).toBeVisible();
});

for (const edit of ["none", "count", "narrator", "replace deal"]) {
	test(`Mafia waits for names and respects setup edits while loading the roster (edit: ${edit})`, async ({ page }) => {
		const link = await createGroup(page);
		const href = await link.evaluate((a: HTMLAnchorElement) => a.href);
		if (edit === "replace deal") {
			await link.click();
			await button(page, "Play").click();
			await expect(button(page, "5 players, type a number")).toBeVisible();
			await button(page, "More players").click();
			await button(page, "Deal Cards").click();
			await expect(button(page, "New game")).toBeVisible();
		}
		// Delay the library opening, not Mafia's own synchronous saved setup.
		await page.addInitScript(() => {
			const open = indexedDB.open.bind(indexedDB);
			indexedDB.open = (...args) => {
				if (args[0] !== "elliot-games-v1") return open(...args);
				indexedDB.open = open;
				const request = open(...args);
				request.addEventListener(
					"success",
					(event) => {
						event.stopImmediatePropagation();
						window.addEventListener("release-roster", () => request.dispatchEvent(new Event("success")), { once: true });
						document.documentElement.dataset.waitingForRoster = "true";
					},
					{ once: true },
				);
				return request;
			};
		});
		await page.goto(href);
		await expect(page.locator("html")).toHaveAttribute("data-waiting-for-roster", "true");
		if (edit === "replace deal") {
			await button(page, "New game").click();
			await button(page, "New game").click();
			await expect(button(page, "6 players, type a number")).toBeVisible();
		} else {
			await button(page, "Play").click();
			await expect(button(page, "10 players, type a number")).toBeVisible();
		}
		if (edit === "count") await button(page, "More players").click();
		if (edit === "narrator") await button(page, "Human").click();
		await expect(button(page, "Deal Cards")).toBeDisabled();
		await page.evaluate(() => window.dispatchEvent(new Event("release-roster")));
		await expect(button(page, "Deal Cards")).toBeEnabled();
		const count = edit === "count" ? 11 : 5;
		await expect(button(page, `${count} players, type a number`)).toBeVisible();
		if (edit === "narrator") await expect(button(page, "Human")).toHaveAttribute("aria-pressed", "true");
		await button(page, "Deal Cards").click();
		await expect(page.getByRole("heading", { name: `Alex - Player 1 of ${count}` })).toBeVisible();
	});
}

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

test("a corrected winner reaches group history once, with the reconsideration in its replay", async ({ page }) => {
	const home = await setUp(page);
	await button(page, "Deal Cards").click();
	await playTo(page, "Town");
	const [first] = await queued(page);
	expect(winners(first)).toEqual(["Town"]);

	// Neither unlocking this phone nor a second tab may save a winner that can still change.
	const wake = () => document.dispatchEvent(new Event("visibilitychange"));
	await page.evaluate(wake);
	const other = await page.context().newPage();
	await other.goto(home);
	await expect(button(other, "Play")).toBeVisible();
	await other.evaluate(wake);
	await button(page, "Sound").click();
	await button(page, "Back").click();
	expect(await recorded(page)).toEqual([]);

	await button(page, "Change winner").click();
	expect(await queued(page)).toEqual([]);
	await page.evaluate(wake);
	await other.evaluate(wake);
	expect(await recorded(page)).toEqual([]);
	await button(page, "Mafia wins").click();
	expect(await recorded(page)).toEqual([]);
	await button(page, "Save result").click();
	await expect(button(page, "Winner is final")).toBeDisabled();
	await expect(button(page, "Change winner")).toHaveCount(0);
	await expect.poll(() => queued(page)).toHaveLength(0);
	await other.close();

	const matches = await recorded(page);
	expect(matches).toHaveLength(1);
	expect(matches[0].id).toBe(first.id);
	expect(winners(matches[0])).toEqual(["Mafia"]);
	expect(matches[0].events.map((event) => event.label).slice(-4)).toEqual([
		"Town wins",
		"Winner reconsidered",
		"Winner selection",
		"Mafia wins",
	]);
	await page.getByRole("navigation").getByRole("link", { name: "See results" }).click();
	// One Mafia against four Town, so history names the only winner.
	const [winner] = matches[0].players.filter((player) => player.won);
	await expect(page.getByRole("heading", { name: `${winner.name} won`, exact: true })).toBeVisible();
	await expect(page.locator(".hub-result li[data-won]")).toHaveText([/Mafia, Won/]);
	await expect(page.getByRole("heading", { name: "Saved to Friday Night" })).toBeVisible();
	await page.getByText("Every step", { exact: true }).click();
	await expect(page.getByRole("button", { name: /Winner reconsidered/ })).toHaveCount(1);
	await page.goto(`/history${new URL(home).search}`);
	await expect(page.locator(".hub-games a")).toHaveCount(1);
	await expect(page.locator(".hub-games a")).toContainText(`${winner.name} won`);
});

test("leaving the winner screen saves the result, however the table leaves", async ({ page }) => {
	const home = await setUp(page);
	const exits: [string, () => Promise<unknown>][] = [
		["Rematch", () => button(page, "Rematch").click()],
		["Change setup", () => button(page, "Change setup").click()],
		["Home", () => button(page, "Home").click()],
		["browser Back", () => page.goBack()],
		["the game bar", () => page.getByRole("link", { name: "All games" }).click()],
		["reload", () => page.reload()],
		["another address", () => page.goto("/history")],
	];
	for (const [index, [name, leave]] of exits.entries()) {
		await test.step(name, async () => {
			// A rematch has already dealt the next game.
			if (index !== 1) {
				await page.goto(home);
				await button(page, "Play").click();
				await button(page, "Deal Cards").click();
			}
			await playTo(page, index % 2 ? "Mafia" : "Town");
			expect(await recorded(page)).toHaveLength(index);
			await leave();
			// Some exits are still navigating here, which can interrupt a read.
			await expect(async () => {
				expect(await recorded(page)).toHaveLength(index + 1);
				expect(await queued(page)).toEqual([]);
			}).toPass({ timeout: 8500 });
		});
	}
	expect(new Set((await recorded(page)).map((match) => match.id)).size).toBe(exits.length);

	// A phone that kills the tab outright still has the winner for the next visit.
	await page.goto(home);
	await button(page, "Play").click();
	await button(page, "Deal Cards").click();
	await playTo(page, "Town");
	const next = await page.context().newPage();
	await next.goto(home);
	await expect(button(next, "Play")).toBeVisible();
	expect(await recorded(next)).toHaveLength(exits.length);
	const devtools = await page.context().newCDPSession(page);
	void devtools.send("Page.crash").catch(() => {});
	await expect.poll(async () => (await recorded(next)).length).toBe(exits.length + 1);
	await expect.poll(() => queued(next)).toHaveLength(0);
});

test("history recovers the original group's winner when navigation interrupts the write", async ({ page }) => {
	const home = await setUp(page);
	await button(page, "Deal Cards").click();
	await playTo(page, "Town");
	const [winner] = await queued(page);
	// Only the departing document fails. The history page has no group in its URL.
	await page.evaluate(() => {
		const put = IDBObjectStore.prototype.put;
		IDBObjectStore.prototype.put = function (value, key) {
			if (this.name === "shelves") throw new DOMException("Interrupted", "AbortError");
			return put.call(this, value, key);
		};
	});
	await page.goto("/history");
	await expect.poll(() => queued(page)).toEqual([]);
	await page.goto(`/history${new URL(home).search}`);
	await expect(page.locator(`a[href="/history?match=${winner.id}"]`)).toBeVisible();
	await page.goto(home);
	await expect(button(page, "Play")).toBeVisible();
	expect((await recorded(page)).map((match) => match.id)).toEqual([winner.id]);
});

test("the game bar hands off a winner and the hub retries after a failed save", async ({ page }) => {
	const home = await setUp(page);
	await button(page, "Deal Cards").click();
	await playTo(page, "Mafia");
	const [winner] = await queued(page);
	function block() {
		const put = IDBObjectStore.prototype.put;
		IDBObjectStore.prototype.put = function (value, key) {
			if (this.name === "shelves" && !sessionStorage.getItem("allow-save")) {
				document.documentElement.dataset.blocked = "yes";
				throw new DOMException("Interrupted", "AbortError");
			}
			return put.call(this, value, key);
		};
	}
	await page.evaluate(block);
	await page.addInitScript(block);
	await page.getByRole("navigation").getByRole("link", { name: "Account" }).click();
	await page.waitForURL("**/settings");
	await expect(page.locator("html")).toHaveAttribute("data-blocked", "yes");
	await expect(page.getByText(/Mafia kept a result/)).toBeVisible();
	expect(await queued(page)).toHaveLength(1);
	await page.evaluate(() => {
		sessionStorage.setItem("allow-save", "yes");
		document.dispatchEvent(new Event("visibilitychange"));
	});
	await expect.poll(() => queued(page)).toEqual([]);
	await expect(page.getByText(/Mafia kept a result/)).toHaveCount(0);
	expect((await recorded(page)).map((match) => match.id)).toEqual([winner.id]);
	await page.goto(`/history${new URL(home).search}`);
	await expect(page.locator(`a[href="/history?match=${winner.id}"]`)).toBeVisible();
});

test("a winner that cannot be queued stays with its deal and is still saved once", async ({ page }) => {
	const home = await setUp(page);
	await button(page, "Deal Cards").click();
	const quota = () => {
		const { setItem } = Storage.prototype;
		Storage.prototype.setItem = function (key, value) {
			if (key.startsWith("mafia-pending-v1")) throw new DOMException("Test quota exceeded", "QuotaExceededError");
			setItem.call(this, key, value);
		};
		// Rule out a save on the way out, leaving only the deal on disk.
		for (const event of ["beforeunload", "pagehide"])
			window.addEventListener(event, (e) => e.stopImmediatePropagation(), true);
	};
	await page.evaluate(quota);
	await playTo(page, "Town");
	await button(page, "Change winner").click();
	await button(page, "Mafia wins").click();
	expect(await queued(page)).toEqual([]);
	await page.goto(home);
	await expect(button(page, "Play")).toBeVisible();
	await expect(button(page, "Resume game")).toHaveCount(0);
	await expect.poll(async () => (await recorded(page)).map(winners)).toEqual([["Mafia"]]);
	await page.reload();
	await expect(button(page, "Play")).toBeVisible();
	expect(await recorded(page)).toHaveLength(1);
});

test("failed Mafia saves survive a rematch and retry only in the original group", async ({ page }) => {
	await setUp(page);
	const setup = page.url();
	await button(page, "Deal Cards").click();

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
		expect(await queued(page)).toHaveLength(index);
		await playTo(page, winner);
		await button(page, "Save result").click();
		await expect(page.getByRole("alert").filter({ hasText: "Mafia saved this replay" })).toBeVisible();
		await expect.poll(() => queued(page)).toHaveLength(index + 1);
		if (!index) await button(page, "Rematch").click();
	}
	const saved: NonNullable<ReturnType<typeof result>>[] = await queued(page);
	expect(saved[0].id).not.toBe(saved[1].id);
	for (const game of saved) {
		expect(game.events[0].at).toBe(game.startedAt);
		expect(game.events.at(-1)?.at).toBe(game.endedAt);
		expect(game.events.every((event) => event.at >= game.startedAt)).toBe(true);
	}
	await page.goto("/mafia/home");
	await expect(button(page, "Play")).toBeVisible();
	expect(await queued(page)).toHaveLength(2);
	await page.goto("/history");
	await expect(page.getByRole("heading", { name: "Nothing played yet" })).toBeVisible();
	await page.goto(setup);
	const warning = page.getByRole("alert").filter({ hasText: "Mafia saved this replay" });
	await expect(warning).toBeVisible();
	expect(await queued(page)).toHaveLength(2);
	await page.evaluate(() => {
		sessionStorage.removeItem("full");
		document.dispatchEvent(new Event("visibilitychange"));
	});
	await expect.poll(() => queued(page)).toHaveLength(0);
	await expect(warning).toHaveCount(0);
	await page.reload();
	await expect(button(page, "5 players, type a number")).toBeVisible();
	await page.goto(`/history${new URL(setup).search}`);
	await expect(page.getByRole("heading", { name: "Friday Night history" })).toBeVisible();
	const matches = page.locator(".hub-games a");
	await expect(matches).toHaveCount(2);
	for (const game of saved) await expect(page.locator(`a[href="/history?match=${game.id}"]`)).toBeVisible();
});
