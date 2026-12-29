import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { roomServer } from "./fixture";

// Each worker has its own rooms, so these can run side by side.
test.describe.configure({ mode: "parallel" });

// Pages come from the site. The rooms API runs here, on an in-memory database.
let server: Awaited<ReturnType<typeof roomServer>>;
test.beforeAll(async () => {
  server = await roomServer();
});
test.afterAll(() => server.db.close());

let lost = 0;
let down = false;
async function connect(context: BrowserContext) {
  await context.route("**/api/impostor", async (route) => {
    if (down) return route.abort();
    const reply = await server.raw(route.request().postData() ?? "");
    // The write happened, but the phone never hears back.
    if (lost > 0) {
      lost--;
      return route.abort();
    }
    await route.fulfill({
      status: reply.status,
      contentType: "application/json",
      body: await reply.text(),
    });
  });
}
async function look(page: Page) {
  const button = page.getByRole("button", { name: "Hold to see your card" });
  await button.hover();
  await settle(page);
  await page.mouse.down();
  const card = page.locator(".im-card");
  await expect(card).not.toContainText("should look");
  const seen = { text: await card.innerText(), height: (await card.boundingBox())?.height };
  await page.mouse.up();
  await expect(card).toContainText("should look");
  return seen;
}
// A new screen ignores taps for a moment.
const settle = (page: Page) => page.waitForTimeout(400);

test("three phones play a word round through lost replies and a reload", async ({ browser }) => {
  const names = ["Ana", "Bo", "Cy"];
  const pages: Page[] = [];
  let invite = "/impostor/room";
  for (const [i, name] of names.entries()) {
    const context = await browser.newContext();
    await connect(context);
    const page = await context.newPage();
    pages.push(page);
    await page.goto(invite);
    await page.getByLabel("Your name").fill(name);
    lost = 1;
    await page.getByRole("button", { name: i ? "Join room" : "Start a room" }).click();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    invite = page.url();
    expect(invite).toMatch(/\?room=[A-Z2-9]{5}$/);
  }
  const [host] = pages;
  await expect(host.getByRole("img", { name: /QR code/ })).toBeVisible();
  await host.getByRole("button", { name: "Play with 3" }).click();

  const cards = [];
  for (const page of pages) {
    await expect(page.getByRole("heading", { name: /first$/ })).toBeVisible();
    await expect(page.locator(".game-bar")).toBeHidden();
    cards.push(await look(page));
  }
  const fake = cards.findIndex((c) => c.text.includes("You’re the impostor"));
  const crew = cards.filter((_, i) => i !== fake);
  expect(fake).toBeGreaterThanOrEqual(0);
  expect(crew[0].text).toBe(crew[1].text);
  expect(cards[0].height).toBe(cards[1].height);
  expect(cards[1].height).toBe(cards[2].height);
  await pages[1].reload();
  expect((await look(pages[1])).text).toBe(cards[1].text);

  await settle(host);
  await host.getByRole("button", { name: "Time to vote" }).click();
  for (const [i, page] of pages.entries()) {
    const target = names[i === fake ? (i + 1) % 3 : fake];
    await expect(page.getByRole("heading", { name: "Who’s the impostor?" })).toBeVisible();
    await settle(page);
    await page.getByRole("button", { name: target }).click();
    lost = 1;
    await page.getByRole("button", { name: "Lock in my vote" }).click();
    await expect(page.getByRole("heading", { name: /Your vote is in|caught/ })).toBeVisible();
  }
  await expect(pages[fake].getByRole("heading", { name: "They caught you" })).toBeVisible();
  const show = host.getByRole("button", { name: "Show everyone the word" });
  await expect(show).toBeVisible();
  await settle(host);
  await show.click();
  await expect(host.getByRole("heading", { name: "Did they get it?" })).toBeVisible();
  await settle(host);
  await host.getByRole("button", { name: "They missed" }).click();
  for (const page of pages) {
    await expect(page.getByRole("heading", { name: "The crew wins" })).toBeVisible();
    await expect(page.getByRole("link", { name: "See results" }).first()).toBeVisible();
  }
  for (const page of pages) await page.context().close();
});

test("a saved seat waits out a dropped connection", async ({ browser }) => {
  const context = await browser.newContext();
  await connect(context);
  const page = await context.newPage();
  await page.goto("/impostor/room");
  await page.getByLabel("Your name").fill("Ana");
  await page.getByRole("button", { name: "Start a room" }).click();
  await expect(page.getByRole("heading", { name: "Get everyone in" })).toBeVisible();
  down = true;
  await page.reload();
  await expect(page.getByText("Your seat is saved")).toBeVisible();
  await expect(page.getByLabel("Your name")).toBeHidden();
  down = false;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByRole("heading", { name: "Get everyone in" })).toBeVisible();
  await context.close();
});

test("history catches up on a round that ended while a phone was away", async ({ browser }) => {
  const contexts = await Promise.all([0, 1, 2].map(() => browser.newContext()));
  const pages = await Promise.all(contexts.map((context) => context.newPage()));
  for (const context of contexts) await connect(context);
  const [host, second, away] = pages;
  await host.goto("/impostor/room");
  await host.getByLabel("Your name").fill("P0");
  await host.getByRole("button", { name: "Start a room" }).click();
  await expect(host.getByRole("heading", { name: "Get everyone in" })).toBeVisible();
  for (const page of [second, away]) {
    await page.goto(host.url());
    await page.getByLabel("Your name").fill(page === away ? "P2" : "P1");
    await page.getByRole("button", { name: "Join room" }).click();
    await expect(page.getByText("in the room")).toBeVisible();
  }
  await host.getByRole("button", { name: "Play with 3" }).click();
  await settle(host);
  await host.getByRole("button", { name: "Time to vote" }).click();
  // Everyone picks a different person, so the vote is split and the round ends at once.
  for (const [i, page] of pages.entries()) {
    if (page === away) continue;
    await expect(page.getByRole("heading", { name: "Who’s the impostor?" })).toBeVisible();
    await settle(page);
    await page.getByRole("button", { name: `P${i + 1}` }).click();
    await page.getByRole("button", { name: "Lock in my vote" }).click();
    await expect(page.getByRole("heading", { name: "Your vote is in" })).toBeVisible();
  }
  await expect(away.getByRole("heading", { name: "Who’s the impostor?" })).toBeVisible();
  await settle(away);
  await away.getByRole("button", { name: "P0" }).click();
  // The last vote lands, but this phone loses its connection before it hears the result.
  await contexts[2].unroute("**/api/impostor");
  await contexts[2].route("**/api/impostor", async (route) => {
    await server.raw(route.request().postData() ?? "");
    await route.abort();
  });
  await away.getByRole("button", { name: "Lock in my vote" }).click();
  await expect(host.getByRole("button", { name: "Play again" })).toBeVisible();
  await settle(host);
  await host.getByRole("button", { name: "Play again" }).click();
  await expect(host.getByRole("heading", { name: /first$/ })).toBeVisible();
  await away.close();

  await contexts[2].unroute("**/api/impostor");
  await connect(contexts[2]);
  const back = await contexts[2].newPage();
  // A full localStorage must not create a second history entry on reload.
  await back.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("impostor-room:match:"))
        throw new DOMException("Full", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  for (let visit = 0; visit < 2; visit++) {
    const saved = back.waitForRequest(
      (request) => request.url().endsWith("/api/impostor") && request.postDataJSON()?.since === 1,
    );
    await back.goto(host.url());
    await expect(back.getByRole("heading", { name: /first$/ })).toBeVisible();
    await saved;
  }
  await back.goto("/history");
  await expect(back.locator('.hub-games a[data-game="impostor"]')).toHaveCount(1);
  for (const context of contexts) await context.close();
});
