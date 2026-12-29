import { expect, type Page, test } from "@playwright/test";
import cards from "../../games/manic-minute/data/cards.json";

const topics = ["Nature documentaries"];
const pos = cards.findIndex((card) => card.topics.includes(topics[0]));
const save = { order: cards.map((_, i) => i), pos, players: [], seenRules: true };

const status = (page: Page) => page.locator(".timer").getAttribute("data-status");
const seconds = async (page: Page) => Number(await page.getByRole("timer").textContent());

async function startRound(page: Page, side = 0) {
	await page.goto("/manic-minute");
	await expect.poll(() => page.evaluate(() => localStorage.getItem("manic-minute:v2"))).not.toBeNull();
	await page.evaluate((text) => {
		localStorage.clear();
		localStorage.setItem("manic-minute:v1", text);
	}, JSON.stringify(save));
	await page.reload();
	await page.getByRole("button", { name: "Play with a timer" }).tap();
	await page.locator(`.play button.topic[data-side="${side}"]`).tap();
	await page.getByRole("button", { name: "Start", exact: true }).tap();
	await expect(page.locator(".timer")).toHaveAttribute("data-status", "running");
	// The guard ignores the tap that started the round.
	await page.waitForTimeout(450);
}

for (const [width, height, side] of [
	[390, 844, 0],
	[320, 568, 1],
]) {
	test(`the full card keeps the clock and bell in view at ${width}x${height}`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await startRound(page, side);
		await page.locator(".timer__topic").tap();
		const preview = page.getByRole("region", { name: "Full card" });
		await expect(preview.locator(".topic__text")).toHaveText(cards[pos].topics);
		const clip = (await preview.boundingBox())!;
		for (const text of await preview.locator(".topic__text").all()) {
			const box = (await text.boundingBox())!;
			expect(box.x).toBeGreaterThanOrEqual(clip.x);
			expect(box.x + box.width).toBeLessThanOrEqual(clip.x + clip.width);
			expect(box.y).toBeGreaterThanOrEqual(clip.y);
			expect(box.y + box.height).toBeLessThanOrEqual(clip.y + clip.height);
		}
		const before = await seconds(page);
		await expect.poll(() => seconds(page)).toBeLessThan(before);
		const bell = page.getByRole("button", { name: "Bell" });
		await expect(page.getByRole("timer")).toBeInViewport({ ratio: 1 });
		await expect(bell).toBeInViewport({ ratio: 1 });
		if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/full-card-${width}.png` });

		// Either target rings. tap() also fails if something covers it.
		await (side === 0 ? preview.locator(".topic__text").first() : bell).tap();
		await expect(page.getByRole("heading", { name: "Good call?" })).toBeVisible();
		await expect(preview).toHaveCount(0);
		const [minutes, rest] = (await page.locator(".paused__time").textContent())!.match(/\d+/g)!.map(Number);
		const paused = minutes * 60 + rest;
		expect(paused).toBeLessThan(before);
		await page.waitForTimeout(650);
		await page.getByRole("button", { name: "Resume" }).tap();
		await expect(page.locator(".timer")).toHaveAttribute("data-status", "running");
		const resumed = await seconds(page);
		expect(resumed).toBeLessThanOrEqual(paused);
		expect(resumed).toBeGreaterThanOrEqual(paused - 2);
	});
}

test("dragging a full card that has to scroll never rings the bell, but a tap does", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 440 });
	await startRound(page);
	await page.locator(".timer__topic").tap();
	const preview = page.locator(".timer__preview");
	await expect(preview).toBeVisible();
	expect(await preview.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
	const box = (await preview.boundingBox())!;
	const x = box.x + box.width / 2;
	const y = box.y + box.height - 12;
	const touch = await page.context().newCDPSession(page);
	await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
	for (let moved = 7; moved <= 84; moved += 7)
		await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - moved }] });
	await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
	await expect.poll(() => preview.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
	expect(await status(page)).toBe("running");
	await preview.tap();
	await expect(page.locator(".timer")).toHaveAttribute("data-status", "paused");
});

test("leaving the page pauses the round and closes the full card", async ({ page }) => {
	await startRound(page);
	await page.locator(".timer__topic").tap();
	await expect(page.locator(".timer__preview")).toBeVisible();
	await page.evaluate(() => {
		Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
		document.dispatchEvent(new Event("visibilitychange"));
	});
	await expect(page.getByRole("heading", { name: "Paused" })).toBeVisible();
	await expect(page.locator(".timer__preview")).toHaveCount(0);
});

test("the sound choice survives a reload", async ({ page }) => {
	await page.goto("/manic-minute");
	const sounds = page.getByRole("combobox", { name: "Sounds" });
	await expect(sounds).toHaveValue("classic");
	await sounds.selectOption("Off");
	await expect.poll(() => page.evaluate(() => localStorage.getItem("manic-minute:extras"))).toContain('"off"');
	await page.reload();
	await expect(sounds).toHaveValue("off");
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/home.png` });
});
