import { expect, test } from "@playwright/test";

declare global {
	interface Window {
		speaker: AudioContext;
		calls: number;
	}
}

test("one Repeat restores suspended speech and Back doesn't repeat dawn", async ({ page }) => {
	await page.addInitScript(() => {
		window.calls = 0;
		const start = AudioBufferSourceNode.prototype.start;
		AudioBufferSourceNode.prototype.start = function (...args) {
			if (this.buffer && this.buffer.duration > 60) {
				window.speaker = this.context as AudioContext;
				window.calls++;
			}
			return start.apply(this, args);
		};
	});
	await page.goto("/mafia");
	const tap = (name: string) => page.getByRole("button", { name, exact: true }).tap();
	await tap("Play");
	await tap("10 players, type a number");
	const input = page.getByLabel("Player count");
	await input.fill("5");
	await input.press("Enter");
	await tap("Human");
	await tap("Deal Cards");
	for (let i = 0; i < 5; i++) {
		await page.getByRole("button", { name: /Hold to reveal/ }).tap();
		await tap(i === 4 ? "Start game" : "Next Player");
	}
	await tap("Use phone narration");
	const calls = () => page.evaluate(() => window.calls);
	await expect.poll(calls).toBe(1);
	await page.evaluate(() => window.speaker.suspend());
	await tap("Repeat");
	await expect.poll(calls).toBe(2);
	await tap("Next");
	await tap("Next");
	await tap("Wake the town");
	await expect(page.getByText("Day 1", { exact: true })).toBeVisible();
	await expect.poll(calls).toBe(6);
	await tap("Go to the vote");
	await tap("Back to discussion");
	await tap("Sound");
	await tap("Back");
	await expect(page.getByText("Day 1", { exact: true })).toBeVisible();
	expect(await calls()).toBe(6);
});
