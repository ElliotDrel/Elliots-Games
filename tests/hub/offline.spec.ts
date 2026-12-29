import { expect, type Page, test } from "@playwright/test";

async function install(page: Page, game: string) {
  await page.goto(`/${game}${game === "manic-minute" ? "?group=friday" : ""}`);
  await page.waitForFunction(
    (slug) => navigator.serviceWorker.controller?.scriptURL.endsWith(`/${slug}/sw.js`),
    game,
    { timeout: 15000 },
  );
  return page.evaluate(async (slug) => {
    const key = (await caches.keys()).find((name) => name.startsWith(`games-${slug}-`));
    if (!key) throw new Error(`Missing cache for ${slug}`);
    const cache = await caches.open(key);
    return (await cache.keys()).map((request) => {
      const url = new URL(request.url);
      if (url.searchParams.has("group")) throw new Error("A personal URL was cached");
      return url.pathname;
    });
  }, game);
}

test("Manic Minute restores the roster offline without caching account or other game pages", async ({
  page,
  context,
}) => {
  const files = await install(page, "manic-minute");
  const installFiles = [
    "icon.svg",
    "icon-180.png",
    "icon-192.png",
    "icon-512.png",
    "manifest.webmanifest",
  ].map((name) => "/manic-minute/" + name);
  expect(files).toEqual(expect.arrayContaining(["/manic-minute", ...installFiles]));
  expect(files.some((file) => file.endsWith(".js"))).toBe(true);
  expect(files.filter((file) => file.endsWith(".woff2"))).toHaveLength(3);
  expect(
    files.every(
      (file) =>
        file.startsWith("/_next/static/") ||
        file === "/manic-minute" ||
        installFiles.includes(file),
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Groups & scores" }).click();
  await page.getByText("Manage groups").click();
  await page.getByPlaceholder("Group name").fill("Friday Night");
  await page.getByRole("button", { name: "Create group" }).click();
  await page.getByPlaceholder("Player name").fill("Alex");
  await page.getByRole("button", { name: "Add player" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("Alex", { exact: true })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Friday Night" })).toBeVisible();
  await expect(page.getByText("Alex", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Groups & scores" }).click();
  await expect(page.getByRole("button", { name: "Give Alex a point" })).toBeVisible();
  for (const url of ["/api/room", "/history", "/paircast", "/night-shift"]) {
    expect(
      await page.evaluate(
        (path) =>
          fetch(path).then(
            () => true,
            () => false,
          ),
        url,
      ),
    ).toBe(false);
  }
});

test("installing Mafia keeps Night Shift available offline and skips unrelated fonts", async ({
  page,
  context,
}) => {
  const night = await install(page, "night-shift");
  expect(night.filter((file) => file.endsWith(".woff2"))).toHaveLength(0);
  const mafia = await install(page, "mafia");
  expect(mafia).toContain("/mafia/audio/narrator.mp3");
  const fonts = mafia.filter((file) => file.endsWith(".woff2"));
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.every((file) => /\/(dm-sans-|bodoni-moda-)/.test(file))).toBe(true);
  await context.setOffline(true);
  await page.goto("/night-shift");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Who’s on tonight?" })).toBeVisible();
});
