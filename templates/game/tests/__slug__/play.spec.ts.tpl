import { expect, test } from "@playwright/test";

test("a second tab follows the round without playing a stale turn", async ({ page, context }) => {
  await page.goto("/__slug__");
  const other = await context.newPage();
  await other.goto("/__slug__");
  await expect(other.getByRole("button", { name: "Start game" })).toBeEnabled();
  await page.getByRole("button", { name: "Start game" }).click();
  await other.getByRole("button", { name: "Take 1" }).click();
  await expect(page.getByText("Player 2 to play · 8 left")).toBeVisible();
});

test("__title__ resumes offline, finishes and swaps the starting player", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/__slug__");
  await expect(page.getByRole("heading", { name: "How to play __title__" })).toBeVisible();
  await expect(page.getByText("Ready to play offline")).toBeVisible();
  await page.getByRole("button", { name: "Start game" }).click();
  await page.getByRole("button", { name: "Take 2" }).click();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Player 2 to play · 7 left")).toBeVisible();
  const two = page.getByRole("button", { name: "Take 2" });
  for (let i = 0; i < 3; i++) await two.click();
  await expect(two).toBeDisabled();
  await page.getByRole("button", { name: "Take 1" }).click();
  await expect(page.getByText("Player 1 wins!")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Last game" })).toBeVisible();
  await page.getByRole("button", { name: "Play again" }).click();
  await expect(page.getByText("Player 2 to play · 9 left")).toBeVisible();
});
