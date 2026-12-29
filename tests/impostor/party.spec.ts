import { expect, type Page, test } from "@playwright/test";

const players = ["Alex", "Bea", "Cal", "Dee"];
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string | RegExp) =>
  page.getByRole("heading", { name, exact: true });
const card = (page: Page) => page.locator(".im-card");

/** New screens ignore taps for a moment, so wait that out as a person would. */
async function tap(page: Page, name: string | RegExp) {
  await expect(button(page, name)).toBeEnabled();
  await page.waitForTimeout(400);
  await button(page, name).click();
}
async function seat(page: Page) {
  await page.goto("/impostor");
  await page.getByLabel("Player names").fill(players.join(", "));
  await button(page, "Add").click();
}
/** Holds the card as a finger would and returns what it said. */
async function peek(page: Page) {
  await page.waitForTimeout(400);
  const box = await button(page, "Hold to see your card").boundingBox();
  if (!box) throw new Error("No card to hold");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(button(page, "Let go to hide")).toBeVisible();
  const text = await card(page).locator("strong").innerText();
  await page.mouse.up();
  await expect(card(page).locator("strong")).toHaveCount(0);
  return text;
}

test("a sliding finger conceals the card before release", async ({ page }) => {
  await seat(page);
  await tap(page, "Play with 4");
  await expect(heading(page, "Alex")).toBeVisible();
  const hold = button(page, "Hold to see your card");
  await hold.hover();
  await page.waitForTimeout(400);
  await page.mouse.down();
  await expect(card(page).locator("strong")).toBeVisible();
  await page.mouse.move(1, 1);
  await expect(card(page)).toHaveText("Only Alex should look.");
  await page.mouse.up();
});

test("a word round deals, votes, scores and goes straight to a rematch", async ({ page }) => {
  await seat(page);
  await tap(page, "Play with 4");
  await expect(page.locator("[data-live-round]")).toBeVisible();
  let impostor = "";
  let word = "";
  for (const [i, name] of players.entries()) {
    await expect(heading(page, name)).toBeVisible();
    const done = i === 3 ? "Everyone’s ready" : "Done, pass it on";
    await expect(button(page, done)).toBeDisabled();
    const text = await peek(page);
    if (text === "You’re the impostor") impostor = name;
    else word = text;
    await tap(page, done);
  }
  expect(impostor).not.toBe("");
  await expect(heading(page, /goes first$/)).toBeVisible();
  expect(await page.locator("body").innerText()).not.toContain(word);
  await tap(page, "Time to vote");
  await button(page, impostor).click();
  await tap(page, `Accuse ${impostor}`);
  await expect(heading(page, `You caught ${impostor}`)).toBeVisible();
  await tap(page, "Show the word");
  await expect(card(page)).toHaveText(word);
  await tap(page, "They missed");
  await expect(heading(page, "The crew wins")).toBeVisible();
  await expect(page.locator("[data-live-round]")).toHaveCount(0);
  await expect(page.locator(".im-scores small")).toHaveCount(3);
  await page.reload();
  await expect(page.locator(".im-chips small")).toHaveText(
    players.map((name) => (name === impostor ? "0" : "1")),
  );
  await tap(page, "Play with 4");
  await expect(heading(page, "Alex")).toBeVisible();
});

test("a question round hides answers and votes when the page reloads or loses focus", async ({
  page,
}) => {
  await seat(page);
  await page.getByRole("main").getByText("Secret question").click();
  await page.getByRole("main").getByText("Change the rules").click();
  await page.getByRole("main").getByText("No question").click();
  await page.getByRole("main").getByText("Secret vote").click();
  await page.getByLabel("Question", { exact: true }).fill("Best hiding place?");
  await button(page, "Add question").click();
  await page.getByLabel("Only use ours").check();
  await tap(page, "Play with 4");

  let impostor = "";
  for (const [i, name] of players.entries()) {
    await expect(heading(page, name)).toBeVisible();
    await expect(page.getByLabel("Your answer")).toHaveCount(0);
    if ((await peek(page)) === "You’re the impostor") impostor = name;
    await page.getByLabel("Your answer").fill(`Answer ${name}`);
    if (i === 1) {
      // A locked phone covers a half-written answer, and the answer survives.
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await expect(page.getByLabel("Your answer")).toHaveCount(0);
      await peek(page);
      await expect(page.getByLabel("Your answer")).toHaveValue("Answer Bea");
    }
    if (i === 2) {
      await page.reload();
      await expect(heading(page, "You have a round going")).toBeVisible();
      expect(await page.locator("body").innerText()).not.toMatch(/Answer (Alex|Bea)/);
      await tap(page, "Resume round");
      await expect(heading(page, "Cal")).toBeVisible();
      await expect(card(page)).toHaveText("Only Cal should look.");
      await peek(page);
      await page.getByLabel("Your answer").fill("Answer Cal");
    }
    await tap(page, i === 3 ? "Lock in the last answer" : "Done, pass it on");
  }
  await tap(page, "Show the answers");
  await expect(heading(page, "Best hiding place?")).toBeVisible();
  await expect(page.locator(".im-answers b")).toHaveText(players.map((name) => `Answer ${name}`));
  await tap(page, "Time to vote");
  for (const name of players) {
    await tap(page, `I’m ${name}`);
    await expect(page.locator(".im-suspects button")).toHaveCount(3);
    const pick = name === impostor ? players.find((p) => p !== name) : impostor;
    await page.locator(".im-suspects button", { hasText: `Answer ${pick}` }).click();
    if (name === "Cal") {
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await tap(page, "I’m Cal");
      await expect(button(page, "Lock in my vote")).toBeDisabled();
      await page.locator(".im-suspects button", { hasText: `Answer ${pick}` }).click();
    }
    await tap(page, "Lock in my vote");
  }
  await tap(page, "Show the result");
  await expect(heading(page, "The crew wins")).toBeVisible();
  await expect(page.locator(".im-votes li")).toHaveCount(4);
});

test("two tabs can't both play the same turn", async ({ page, context }) => {
  await seat(page);
  await tap(page, "Play with 4");
  const other = await context.newPage();
  await other.goto("/impostor");
  await tap(other, "Resume round");
  await peek(other);
  await tap(other, "Done, pass it on");
  await expect(heading(other, "Bea")).toBeVisible();
  await expect(heading(page, "Bea")).toBeVisible();
  await expect(button(page, "Done, pass it on")).toBeDisabled();
});

test("a round resumes offline, and separate-phone rooms are never cached", async ({
  page,
  context,
}) => {
  await seat(page);
  await expect(page.getByText("One-phone play is ready offline", { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      if (!name.startsWith("games-impostor-")) continue;
      for (const { url } of await (await caches.open(name)).keys())
        urls.push(new URL(url).pathname);
    }
    return urls;
  });
  expect(cached).toContain("/impostor");
  expect(cached.filter((path) => /^\/(api|impostor\/room)/.test(path))).toEqual([]);
  expect(cached.filter((path) => path.endsWith(".woff2"))).toHaveLength(2);
  await tap(page, "Play with 4");
  await peek(page);
  await tap(page, "Done, pass it on");
  await context.setOffline(true);
  await page.reload();
  await tap(page, "Resume round");
  await expect(heading(page, "Bea")).toBeVisible();
});
