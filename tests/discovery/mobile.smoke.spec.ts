import { expect, test } from "@playwright/test";
import { guides } from "../../lib/discovery/guides";

test("the Manic Minute sample exposes time remaining to the bell control", async ({ page }) => {
  await page.goto("/games/manic-minute");
  await page.getByRole("button", { name: "Hot tubs" }).click();
  await expect(page.getByRole("timer")).toHaveText(/\d+ seconds? left/);
  await expect(page.getByRole("button", { name: "Tap to ring the bell" })).toHaveAccessibleDescription(
    /\d+ seconds? left/,
  );
});

test("filter a three-person game and open the separate-phone setup", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/games");
  await page.locator("#filters select").first().selectOption("3");
  await page.getByRole("button", { name: "More filters" }).click();
  await page.locator("#filters select").nth(2).selectOption("several");
  await expect(page.locator("li[data-g]")).toHaveCount(1);
  await page.reload();
  await expect(page.locator("li[data-g]")).toHaveCount(1);
  await page.getByRole("link", { name: /Learn more about Impostor/ }).click();
  await expect(page).toHaveURL("/games/impostor");
  await page.getByRole("link", { name: "Play on separate phones" }).click();
  await expect(page).toHaveURL("/impostor/room");
});

test("the guides and posters fit a small phone and include structured data", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of [
    "/games",
    ...["impostor", "paircast", "night-shift", "mafia", "manic-minute"].map((s) => "/games/" + s),
    ...guides.map((g) => g.path),
  ]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('a[href="/"][aria-current="page"]')).toHaveCount(0);
    const data = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(JSON.parse(data ?? "{}")["@graph"]?.length, path).toBeGreaterThan(0);
    expect(
      await page.evaluate(async () => {
        await document.fonts.ready;
        return document.documentElement.scrollWidth;
      }),
      path,
    ).toBe(320);
  }
  await page.goto("/games/for/own-phones");
  await expect(page.getByRole("link", { name: "Play Impostor", exact: true })).toHaveAttribute(
    "href",
    "/impostor/room",
  );
});
