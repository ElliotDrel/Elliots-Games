import { expect, type Page, test } from "@playwright/test";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const tap = (p: Page, name: string) => button(p, name).tap();
const gear = "Customize roles and rules";

test.beforeEach(async ({ page }) => {
	page.on("pageerror", (error) => {
		throw error;
	});
	await page.goto("/mafia");
	await page.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.includes("/mafia/sw.js"));
});

async function deal(p: Page, count = 10) {
	await tap(p, "Deal Cards");
	const names = [];
	for (let i = 1; i <= count; i++) {
		await expect(p.getByRole("heading", { name: `Player ${i} of ${count}`, exact: true })).toBeVisible();
		await expect(p.locator(".card .seat")).toHaveText(`Player ${i}`);
		const next = button(p, i === count ? "Start game" : "Next Player");
		await expect(next).toBeDisabled();
		const hold = p.getByRole("button", { name: /Hold to reveal/ });
		await hold.focus();
		await p.keyboard.down("Space");
		await expect(p.locator(".card .seat")).toHaveText(`Player ${i}`);
		names.push(await p.locator(".dossier strong").textContent());
		await expect(next).toBeDisabled();
		await p.keyboard.up("Space");
		await expect(p.locator(".dossier")).toHaveCount(0);
		await next.tap();
	}
	return names;
}

test("offline auto deal, first elimination, assisted night, victory and rematch", async ({ page: p, context }) => {
	await context.setOffline(true);
	await p.reload();
	await tap(p, "Play");
	expect((await deal(p)).sort()).toEqual([...Array(7).fill("Civilian"), "Detective", "Mafia", "Mafia"]);
	const voice = p.waitForResponse((r) => r.url().endsWith("narrator.mp3"));
	await tap(p, "Hear a sample cue");
	expect((await voice).fromServiceWorker()).toBeTruthy();
	await tap(p, "Start the first night");
	await tap(p, "Pause");
	await tap(p, "Sound");
	await tap(p, "Back");
	await tap(p, "Quit");
	await tap(p, "Keep playing");
	await tap(p, "Resume");
	await expect(p.getByRole("heading", { name: "Day 1" })).toBeVisible({ timeout: 28000 });
	await tap(p, "Go to the vote");
	await expect(p.getByText(/No one is out/)).toHaveCount(0);
	await tap(p, "Someone was voted out");
	await tap(p, "Hand them the phone");
	await tap(p, "Keep auto-narration");
	await expect(p.locator(".play-rounds")).toContainText("Night 2: 1 of about 3");
	await tap(p, "Next");
	await expect(p.getByText(/Agree on one victim/i)).toBeVisible();
	await tap(p, "Read it myself");
	await expect(p.getByText("Night 2 script")).toBeVisible();
	await tap(p, "Use phone voice");
	await expect(p.getByText(/Agree on one victim/i)).toBeVisible();
	await tap(p, "End game");
	await tap(p, "Read it myself");
	await tap(p, "Keep playing");
	await expect(p.getByText("Night 2 script")).toBeVisible();
	await tap(p, "Use phone voice");
	await expect(p.getByText(/Agree on one victim/i)).toBeVisible();
	await tap(p, "Next");
	await expect(p.getByText(/Point to someone to investigate/i)).toBeVisible();
	await tap(p, "Next");
	await tap(p, "Wake the town");
	await tap(p, "Read it myself");
	await expect(p.locator(".play-rounds")).toContainText("Day 2");
	await tap(p, "Use phone voice");
	await tap(p, "Go to the vote");
	await tap(p, "Someone was voted out");
	await tap(p, "The game is over");
	await tap(p, "Town wins");
	await tap(p, "Rematch");
	await expect(p.getByText("Player 1 of 10")).toBeVisible();
});

test("a saved game can be resumed or replaced from home and mid-deal", async ({ page: p }) => {
	await tap(p, "Play");
	await expect(p).toHaveURL(/\/setup$/);
	await tap(p, "Deal Cards");
	await expect(p).toHaveURL(/\/deal$/);
	await tap(p, "New game");
	await tap(p, "Keep playing");
	await expect(p.locator(".seat")).toHaveText("Player 1");
	await p.reload();
	await expect(button(p, "Resume game")).toBeVisible();
	await tap(p, "New game");
	await tap(p, "Keep playing");
	await expect(p).toHaveURL(/\/deal$/);
	await p.reload();
	await expect(button(p, "Resume game")).toBeVisible();
	await tap(p, "New game");
	await tap(p, "New game");
	await expect(p).toHaveURL(/\/setup$/);
	await tap(p, "Back");
	await expect(button(p, "Resume game")).toHaveCount(0);
	await tap(p, "Play");
	await deal(p);
	await expect(p).toHaveURL(/\/game$/);
	await tap(p, "New game");
	await tap(p, "New game");
	await expect(p).toHaveURL(/\/setup$/);
});

test("an older save keeps the current cards and updates the next small deal", async ({ page: p }) => {
	await tap(p, "Play");
	await tap(p, "10 players, type a number");
	await p.getByLabel("Player count").fill("5");
	await p.getByLabel("Player count").press("Enter");
	await tap(p, "Deal Cards");
	await expect(p.locator(".seat")).toHaveText("Player 1");
	await p.evaluate(() => {
		const old = JSON.parse(localStorage.getItem("mafia-v1") ?? "{}");
		delete old.version;
		delete old.session.activity;
		old.setup.counts.Detective = 1;
		old.setup.counts.Civilian = 3;
		old.session.config = old.setup;
		old.session.deck = ["Detective", "Mafia", "Civilian", "Civilian", "Civilian"];
		localStorage.setItem("mafia-v1", JSON.stringify(old));
	});
	await p.reload();
	await tap(p, "Resume game");
	await p.locator(".hold").focus();
	await p.keyboard.down("Space");
	await expect(p.locator(".dossier strong")).toHaveText("Detective");
	await p.keyboard.up("Space");
	await tap(p, "New game");
	await tap(p, "New game");
	await expect(p.getByRole("status", { name: "Detective" })).toHaveText("0");
	await tap(p, "More Detective");
	await p.reload();
	await expect(p.getByRole("status", { name: "Detective" })).toHaveText("1");
});

test("a muted narrator stays muted until enabled in Sound", async ({ page: p }) => {
	await tap(p, "Settings");
	const voice = p.getByRole("switch", { name: "Narrator voice" });
	await voice.tap();
	await tap(p, "Back");
	await tap(p, "Play");
	await tap(p, "Human");
	await deal(p);
	await expect(button(p, "Turn on voice")).toBeVisible();
	await tap(p, "Take the phone");
	await tap(p, "Turn on voice");
	await expect(p).toHaveURL(/\/game\/sound$/);
	await expect(voice).not.toBeChecked();
	await voice.tap();
	await tap(p, "Back");
	await tap(p, "Use phone voice");
	await expect(p.getByText("Phone is narrating")).toBeVisible();
	await tap(p, "Sound");
	await voice.tap();
	await tap(p, "Back");
	await expect(p.getByText("Narrator voice is off")).toBeVisible();
	await tap(p, "Read it myself");
	await expect(p.getByText("Night 1 script")).toBeVisible();
});

test("a game expires after 24 hours, preserving table choices", async ({ page: p }) => {
	await tap(p, "Play");
	await tap(p, "More Doctor");
	await tap(p, "Deal Cards");
	await expect(p).toHaveURL(/\/deal$/);
	const start = await p.evaluate(() => JSON.parse(localStorage.getItem("mafia-v1") ?? "{}").session.activity);
	await p.clock.setFixedTime(start + 23 * 3600000);
	await p.reload();
	await expect(button(p, "Resume game")).toBeVisible();
	await p.clock.setFixedTime(start + 24 * 3600000);
	await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await expect(button(p, "Play")).toBeVisible();
	await p.reload();
	await tap(p, "Play");
	await expect(p.getByRole("status", { name: "Doctor" })).toHaveText("1");
});

test("direct routes and history work offline, including adjustable roles", async ({ page: p, context }) => {
	await context.setOffline(true);
	for (const path of ["/how-to-play", "/learn", "/settings", "/setup/rules", "/setup"]) {
		const response = await p.goto(`/mafia${path}`);
		expect(response?.fromServiceWorker()).toBe(true);
		await expect(p).toHaveURL(new RegExp(`${path}$`));
	}
	await expect(p.locator(".cast .name")).toHaveText(["Civilian", "Mafia", "Detective", "Doctor"]);
	await tap(p, "More Civilian");
	await expect(button(p, "11 players, type a number")).toBeVisible();
	await tap(p, "Fewer Civilian");
	await tap(p, "More roles");
	await expect(p).toHaveURL(/\/setup\/rules$/);
	await tap(p, "More Bodyguard");
	await p.goBack();
	await expect(p).toHaveURL(/\/setup$/);
	await expect(button(p, "Fewer Bodyguard")).toBeVisible();
	await p.goForward();
	await expect(p).toHaveURL(/\/setup\/rules$/);
});

test("house rules, balance, human narrator, every advanced role and scripted night", async ({ page: p }) => {
	await tap(p, "Play");
	await tap(p, "More Mafia");
	await expect(p.getByText("Short game")).toBeVisible();
	await tap(p, "More Mafia");
	await expect(p.getByText(/Add 1 player or remove 1 Mafia/)).toBeVisible();
	await expect(button(p, "Deal Cards")).toBeDisabled();
	await tap(p, gear);
	await tap(p, "Restore defaults");
	await tap(p, "Done");
	await tap(p, "Human");
	await p.getByRole("switch", { name: "Include narrator" }).tap();
	for (let i = 0; i < 6; i++) await tap(p, "More players");
	for (const role of ["Detective", "Doctor", "Doctor"]) await tap(p, `More ${role}`);
	await tap(p, "More roles");
	for (const role of ["Jester", "Godfather", "Bodyguard", "Vigilante"]) await tap(p, `More ${role}`);
	for (const name of [
		/First-night kill/,
		/First-night investigation/,
		/Reveal role/,
		/Last words/,
		/Doctor can protect/,
	]) {
		for (const toggle of await p.getByRole("switch", { name }).all()) await toggle.tap();
	}
	await p.getByRole("combobox").selectOption("60");
	await expect(p.getByRole("main").getByRole("alert")).toContainText("remove 1 Mafia");
	await tap(p, "Done");
	await tap(p, "Fewer Mafia");
	const names = await deal(p, 16);
	for (const name of ["Detective 2", "Doctor 2", "Jester", "Vigilante", "Bodyguard", "Godfather", "Narrator"])
		expect(names).toContain(name);
	await tap(p, "Take the phone");
	await expect(p.getByText(/Doctor 2, open/)).toBeVisible();
	await tap(p, "Use phone voice");
	await tap(p, "Next");
	await tap(p, "Previous line");
	await tap(p, "Read it myself");
	await tap(p, "Wake the town");
	await tap(p, "Start timer");
	await expect(p.getByRole("timer")).toHaveText("0:59");
	await tap(p, "Pause timer");
	const remaining = await p.getByRole("timer").textContent();
	await tap(p, "Go to the vote");
	await tap(p, "Back to discussion");
	expect(await p.getByRole("timer").textContent()).toEqual(remaining);
	await tap(p, "Go to the vote");
	await tap(p, "Someone was voted out");
	await tap(p, "The game is over");
	await tap(p, "Jester wins");
	await tap(p, "Change winner");
	await tap(p, "Mafia wins");
	await tap(p, "Change setup");
	await expect(button(p, "16 players, type a number")).toBeVisible();
});

test("reveal stays private after blur, advance, reload and exit", async ({ page: p }) => {
	await p.setViewportSize({ width: 375, height: 553 });
	await tap(p, "Play");
	await tap(p, "Deal Cards");
	await expect(button(p, "Next Player")).toBeInViewport({ ratio: 1 });
	const hold = p.locator(".hold");
	const grip = await hold.boundingBox();
	if (!grip) throw new Error("Missing hold area");
	const touch = await p.context().newCDPSession(p);
	await touch.send("Input.dispatchTouchEvent", {
		type: "touchStart",
		touchPoints: [{ x: grip.x + grip.width / 2, y: grip.y + grip.height - 20 }],
	});
	await expect(p.locator(".dossier")).toBeVisible();
	await touch.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
	await expect(p.locator(".dossier")).toHaveCount(0);
	await hold.hover();
	await p.mouse.down();
	const role = await p.locator(".dossier strong").textContent();
	if (!role) throw new Error("Missing role");
	await p.evaluate(() => window.dispatchEvent(new Event("blur")));
	await expect(p.locator(".dossier")).toHaveCount(0);
	await p.mouse.up();
	await p.reload();
	await tap(p, "Resume game");
	await expect(p.locator(".dossier")).toHaveCount(0);
	await hold.hover();
	await p.mouse.down();
	await expect(p.locator(".dossier strong")).toHaveText(role);
	await p.mouse.up();
	await tap(p, "Next Player");
	await p.reload();
	await tap(p, "Resume game");
	await expect(p.getByText("Player 2 of 10")).toBeVisible();
	await tap(p, "Home");
	await tap(p, "Keep playing");
	await tap(p, "Home");
	await tap(p, "End game");
	await expect(button(p, "Play")).toBeVisible();
});

test("help, strategy, sound and small screens", async ({ page: p }) => {
	await p.setViewportSize({ width: 320, height: 568 });
	const main = p.getByRole("main");
	for (const item of ["How to play", "Learn", "Settings"]) {
		await tap(p, item);
		// Wait for the new screen before counting controls. Home has its own FAQ.
		const name = item === "Settings" ? "Sound" : item;
		await expect(main.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
		const rows = main.locator("summary");
		const channels = main.getByRole("switch");
		if (item === "Settings") await expect(channels).toHaveCount(3);
		else await expect(rows.first()).toBeVisible();
		for (const row of await rows.all()) await row.tap();
		for (const channel of await channels.all()) {
			await channel.tap();
			await channel.tap();
		}
		await tap(p, "Back");
	}
	await tap(p, "Play");
	await tap(p, gear);
	await expect.poll(() => p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("all role explanations, unavailable actions, timers and sound controls", async ({ page: p }) => {
	await tap(p, "Settings");
	await expect(p.getByRole("slider")).toHaveCount(0);
	const switches = p.getByRole("switch");
	await expect(switches).toHaveCount(3);
	for (const s of await switches.all()) {
		await s.tap();
		await expect(s).not.toBeChecked();
		await s.tap();
		await expect(s).toBeChecked();
	}
	await tap(p, "Back");
	await tap(p, "Play");
	for (const label of ["the narrator", "estimated rounds", "Mafia", "Doctor", "Detective", "Civilian"]) {
		await tap(p, `About ${label}`);
		await expect(p.getByRole("dialog")).toBeVisible();
		await tap(p, "Got it");
	}
	await tap(p, gear);
	for (const name of ["First-night kill", "First-night investigation"]) {
		const control = p.getByRole("switch", { name });
		await expect(control).toBeDisabled();
		await control.scrollIntoViewIfNeeded();
		// These intentionally explain themselves on a physical tap while aria-disabled.
		const box = await control.boundingBox();
		if (!box) throw new Error(name);
		await p.touchscreen.tap(box.x + 10, box.y + box.height / 2);
		await expect(p.getByRole("dialog")).toContainText("human narrator");
		await tap(p, "Got it");
	}
	const info = p.locator(".with-info .info");
	await expect(info).toHaveCount(7);
	for (const control of await info.all()) {
		await control.hover();
		await expect(p.getByRole("tooltip")).toBeVisible();
		await p.keyboard.press("Escape");
		await expect(p.getByRole("tooltip")).toHaveCount(0);
		await control.tap();
		await tap(p, "Got it");
	}
	for (const name of ["Jester", "Godfather", "Vigilante", "Bodyguard"]) {
		await tap(p, `About ${name}`);
		await expect(p.getByRole("dialog")).toContainText(name);
		await tap(p, "Got it");
	}
	const timer = p.getByRole("combobox");
	for (const value of ["60", "120", "180", "300", "0"]) {
		await timer.selectOption(value);
		await expect(timer).toHaveValue(value);
	}
});
