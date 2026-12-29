import { expect, type Page, test } from "@playwright/test";

const games = [
  ["/manic-minute", "Manic Minute"],
  ["/mafia/home", "Mafia"],
  ["/night-shift", "Night Shift"],
  ["/impostor", "Impostor"],
  ["/paircast", "Paircast"],
];
const header = (page: Page) => page.getByRole("navigation", { name: "Elliot’s games" });
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const [path, name] of games) {
  test(`${name} has the shared header and it fits a small phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(path);
    const bar = header(page);
    await expect(bar.getByRole("link", { name: "All games" })).toHaveAttribute("href", "/");
    await expect(bar.getByText(name, { exact: true })).toBeVisible();
    await expect(bar.getByLabel(`How to play ${name}`)).toBeVisible();
    await expect(bar.locator('a[href^="/settings"]')).toBeVisible();
    // Paircast's settings belong to a room, so its first screen has none.
    if (["Manic Minute", "Mafia", "Night Shift"].includes(name))
      await expect(bar.getByLabel(`${name} settings`)).toBeVisible();
    expect(await bar.evaluate((nav) => nav.scrollWidth - nav.clientWidth)).toBe(0);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test("the header opens a game's own screens and steps aside for a round", async ({ page }) => {
  await page.goto("/night-shift");
  // The button replaces the link once the game has loaded its save.
  await header(page).getByRole("button", { name: "How to play Night Shift" }).click();
  await expect(page.locator(".topbar-title")).toHaveText("How to play");
  // Asking again must not add a second step to Back.
  await header(page).getByRole("button", { name: "How to play Night Shift" }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();

  await page.goto("/mafia/home?group=friday");
  await header(page).getByRole("link", { name: "Mafia settings" }).click();
  await expect(page).toHaveURL("/mafia/settings?group=friday");
  await expect(page.getByRole("heading", { name: "Sound" })).toBeVisible();

  await page.goto("/manic-minute");
  await page.getByRole("button", { name: "Just the cards" }).click();
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(header(page)).toBeHidden();
});

test("the homepage links to every game's overview, the directory and the source", async ({
  page,
}) => {
  await page.goto("/");
  for (const [path, name] of games) {
    const slug = path.split("/")[1];
    await page.getByRole("button", { name: new RegExp(`^${name} `) }).click();
    await expect(page.getByRole("link", { name: `Play ${name}` })).toHaveAttribute("href", path);
    await expect(page.getByRole("link", { name: `Learn more about ${name}` })).toHaveAttribute(
      "href",
      `/games/${slug}`,
    );
  }
  await expect(page.getByRole("link", { name: "Browse all games" })).toHaveAttribute(
    "href",
    "/games",
  );
  const repository = "https://github.com/ElliotDrel/Elliots-Games";
  const make = page.getByRole("region", { name: "Make your own game" });
  await expect(make.getByRole("link", { name: "Create a game" })).toHaveAttribute(
    "href",
    "/create",
  );
  await expect(make.getByRole("link", { name: "Suggest an idea" })).toHaveAttribute(
    "href",
    /^https:\/\/github\.com\/ElliotDrel\/Elliots-Games\/issues\/new/,
  );
  await expect(make.getByRole("link", { name: "View on GitHub" })).toHaveAttribute(
    "href",
    repository,
  );
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /GitHub/ }),
  ).toHaveAttribute("href", repository);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: /GitHub/ })).toHaveAttribute(
    "href",
    repository,
  );
});
