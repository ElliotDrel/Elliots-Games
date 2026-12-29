import { expect, type Page, test } from "@playwright/test";

test.use({ viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });

async function checkScreen(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  for (const role of ["button", "link", "textbox", "combobox", "searchbox"] as const) {
    await expect(page.getByRole(role, { name: /^\s*$/ }), `Unnamed ${role}`).toHaveCount(0);
  }
}

test("keyboard search and touch reach a playable table on a small phone", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", /^en\b/);
  await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
  const search = page.getByRole("searchbox", { name: /search/i });
  await search.fill("museum");
  const games = page.getByRole("region", { name: "Games", exact: true });
  await expect(games.getByRole("status")).toHaveText("1 game found");
  const link = games.getByRole("link", { name: "Play Night Shift", exact: true });
  await search.press("Enter");
  await expect(link).toBeFocused();
  await checkScreen(page);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/night-shift");
  const play = page.getByRole("button", { name: "Play", exact: true });
  await expect(play).toBeEnabled();
  await checkScreen(page);
  const target = await play.boundingBox();
  expect(target?.height).toBeGreaterThanOrEqual(44);
  expect(target?.width).toBeGreaterThanOrEqual(44);
  await play.tap();
  await expect(page.getByRole("heading", { name: "Who’s on tonight?" })).toBeVisible();
  await checkScreen(page);
  expect(errors).toEqual([]);
});
