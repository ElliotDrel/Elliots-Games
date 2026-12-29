import { expect, test } from "@playwright/test";

const site = "https://games.elliotdrel.com";
const games = ["/manic-minute", "/mafia/home", "/night-shift", "/impostor", "/paircast"];

test("the homepage links to a public privacy notice without scripts or an account", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    await page.goto("/");
    await page.getByRole("link", { name: "Privacy" }).click();
    await expect(page).toHaveURL("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/privacy/i);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", site + "/privacy");
    await expect(page.locator('a[href^="mailto:"]')).toBeVisible();
  } finally {
    await page.close();
  }
});

test("guests can open the privacy notice from Account and a group invitation", async ({ page }) => {
  for (const path of ["/settings", "/groups?invite=example"]) {
    await page.goto(path);
    await page.getByRole("link", { name: "Privacy", exact: true }).click();
    await expect(page).toHaveURL("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/privacy/i);
  }
});

test("the directory, canonical game pages and rules are readable without scripting", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/favorite games/i);
    const sitemap = await (await page.request.get("/sitemap.xml")).text();
    const targets = await page
      .locator("main a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    for (const path of games) {
      expect(targets).toContain(path);
      expect(sitemap).toContain(`<loc>${site}${path}</loc>`);
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", site + path);
      await expect(page.locator("#game-help")).toBeVisible();
      await expect(page.getByText("Questions people ask")).toBeVisible();
    }
    for (const path of ["/history", "/settings", "/groups", "/paircast?room=SHARE"]) {
      expect(sitemap).not.toContain(site + path);
      await page.goto(path);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    }
  } finally {
    await page.close();
  }
});

for (const width of [320, 390, 1280]) {
  test(`game search, direct play and the arcade picker at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    if (width === 320) await page.emulateMedia({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    const search = page.getByRole("searchbox");
    await search.fill("nonsensezz");
    await expect(page.getByText(/Nothing matches/)).toBeVisible();
    await search.fill("codenames");
    await expect(page.getByRole("link", { name: "Play Paircast" })).toHaveAttribute(
      "href",
      "/paircast",
    );
    await search.fill("six people bluffing");
    const crank = page.getByRole("button", { name: /Turn the crank/ });
    await crank.press("Enter");
    const machine = page.getByRole("region", { name: /machine pick/i });
    const result = machine.getByRole("link", { name: /Play / });
    await expect(result).toHaveAttribute("href", /^\/(night-shift|impostor|mafia\/home)$/);
    await machine.getByRole("button", { name: "Turn again" }).click();
    await expect(machine.getByRole("button", { name: "Turn again" })).toBeVisible();
    await expect(result).toHaveAttribute("href", /^\/(night-shift|impostor|mafia\/home)$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await search.fill("Maniac Minute");
    await page.locator("#lid-manic-minute").getByRole("link", { name: "Play Manic Minute" }).click();
    await expect(page).toHaveURL(/\/manic-minute$/);
    expect(errors).toEqual([]);
  });
}
