import { expect, type Page, test } from "@playwright/test";

const players = ["Alex", "Bea", "Cal", "Dee", "Elliot"];
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

async function createGroup(page: Page) {
  await page.goto("/groups");
  await page.getByLabel("Group name").fill("Friday Night");
  await page.getByLabel("Who’s in it?").fill(players.join(", "));
  await button(page, "Create group").click();
  await expect(heading(page, "Friday Night")).toBeVisible();
  await expect(page.locator(".hub-people li b")).toHaveText(players);
  return page.url();
}

async function openResult(page: Page) {
  await page.getByRole("navigation").getByRole("link", { name: "See results" }).click();
  await expect(heading(page, "Final result")).toBeVisible();
}

async function finishManicMinute(page: Page) {
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "Finish game").click();
  await openResult(page);
}

test("a guest group keeps its scored card, replay and roster across games", async ({ page }) => {
  const group = await createGroup(page);
  await page.getByRole("link", { name: "Manic Minute" }).click();
  await expect(page.locator(".scores__row span:first-child")).toHaveText(players);
  await button(page, "Just the cards").click();
  await button(page, "Skip").click();
  await button(page, "Who won the card?").click();
  // Hold through the winner screen's 600 ms guard against accidental double taps.
  await button(page, "Bea 0").press("Space", { delay: 700 });
  await button(page, "Bea 1").click();
  await finishManicMinute(page);
  await expect(heading(page, "Bea won")).toBeVisible();
  await page.reload();
  await expect(heading(page, "Saved to Friday Night")).toBeVisible();
  await expect(page.locator(".hub-result li[data-won] b")).toHaveText("Bea");
  await expect(page.locator(".hub-result li[data-won] strong")).toHaveText("1");
  const slider = page.getByRole("slider", { name: "Replay step" });
  await expect(slider).toHaveValue("0");
  await button(page, "Next").click();
  await expect(slider).toHaveValue("1");
  await expect(page.locator(".hub-step")).toContainText("Cards only");
  await page.getByText("Every step", { exact: true }).click();
  await page.getByRole("button", { name: /Card awarded/ }).click();
  await expect(page.locator(".hub-step")).toContainText("Bea scored, total 1");
  await page.getByRole("link", { name: "Open Friday Night" }).click();
  await expect(page).toHaveURL(group);
  await expect(page.locator(".hub-games a")).toContainText("Bea won");
  await expect(page.getByRole("row", { name: /Bea/ })).toContainText("1 of 1");
  await page.getByRole("link", { name: "Night Shift" }).click();
  await button(page, "Play").click();
  await expect(button(page, "Start the night with 5")).toBeEnabled();
  await expect(page.locator(".ns-names button[aria-pressed=true] span:nth-child(2)")).toHaveText(
    players,
  );
});

test("a group follows the Mafia deal through a town victory and reload", async ({ page }) => {
  await createGroup(page);
  await page.getByRole("link", { name: "Mafia", exact: true }).click();
  await button(page, "Play").click();
  await expect(button(page, "5 players, type a number")).toBeVisible();
  await button(page, "Human").click();
  await button(page, "Deal Cards").click();
  for (const [index, name] of players.entries()) {
    await expect(heading(page, `${name} - Player ${index + 1} of 5`)).toBeVisible();
    await page.getByRole("button", { name: /Hold to reveal/ }).press("Space");
    await button(page, index === players.length - 1 ? "Start game" : "Next Player").click();
  }
  for (const action of [
    "Take the phone",
    "Wake the town",
    "Go to the vote",
    "Someone was voted out",
    "The game is over",
    "Town wins",
    "Save result",
  ]) {
    await button(page, action).click();
  }
  await openResult(page);
  await page.reload();
  await expect(heading(page, "Saved to Friday Night")).toBeVisible();
  await expect(heading(page, "Town won")).toBeVisible();
  await expect(page.locator(".hub-result li b")).toHaveCount(players.length);
  expect((await page.locator(".hub-result li b").allTextContents()).sort()).toEqual(players);
  await page.getByRole("slider", { name: "Replay step" }).press("End");
  await expect(page.locator(".hub-step")).toContainText("Town wins");
});

test("Night Shift saves both crew votes, robberies and the winning team in group history", async ({
  page,
}) => {
  const group = await createGroup(page);
  await page.clock.install();
  await page.getByRole("link", { name: "Night Shift" }).click();
  await button(page, "Play").click();
  await button(page, "Start the night with 5").click();

  // Advance past the game's double-tap guard only after the next screen mounts.
  async function advance(name: string | RegExp) {
    const action = page.getByRole("button", { name, exact: true });
    await expect(action).toBeEnabled();
    await page.clock.fastForward(400);
    await action.click();
  }

  // Read the real shuffled deal, then choose a safe crew and a rival with one thief.
  await advance("Deal the roles");
  const guards: string[] = [];
  const thieves: string[] = [];
  for (const [seat, name] of players.entries()) {
    await advance(`I am ${name}`);
    await button(page, "Hold to see your role").focus();
    await page.keyboard.down("Space");
    const role = page.getByRole("heading", { name: /^You are a (Guard|Thief)$/ });
    ((await role.textContent()) === "You are a Guard" ? guards : thieves).push(name);
    await page.keyboard.up("Space");
    await expect(role).toHaveCount(0);
    await advance(seat === players.length - 1 ? "Start the first round" : "Done, pass the phone");
  }
  expect(guards).toHaveLength(3);
  expect(thieves).toHaveLength(2);

  for (const [round, gallery] of [
    "Amber Hall",
    "Jade Room",
    "Star Atlas",
    "Glass Garden",
  ].entries()) {
    const robbed = round === 1;
    const winner = robbed ? "B" : "A";
    await button(page, guards[0]).click();
    await button(page, guards[1]).click();
    await advance("Propose crew A");
    await button(page, guards[1]).click();
    await button(page, thieves[0]).click();
    await advance("Propose crew B");
    await advance("Start the countdown");
    for (const count of [3, 2, 1]) {
      await expect(page.getByRole("main").getByRole("status")).toHaveText(String(count));
      await page.clock.fastForward(1000);
    }
    await button(page, robbed ? "Crew A" : "Crew B").click();
    await button(page, "Alex").click();
    if (robbed) await button(page, "Bea").click();
    await button(page, robbed ? "Record 2 for A, 3 for B" : "Record 1 for B, 4 for A").click();
    await expect(heading(page, `Crew ${winner} won the vote`)).toBeVisible();
    await expect(page.getByText(robbed ? "A got 2, B got 3." : "A got 4, B got 1.")).toBeVisible();
    await advance(`Send in crew ${winner}`);
    const crew = [guards[0], robbed ? thieves[0] : guards[1]];
    for (const name of players.filter((player) => crew.includes(player))) {
      await button(page, `Hold to open as ${name}`).focus();
      await page.keyboard.down("Space");
      await page.clock.fastForward(500);
      await expect(button(page, "Release to open")).toBeVisible();
      await page.keyboard.up("Space");
      const guard = guards.includes(name);
      if (guard) await expect(button(page, "Steal")).toBeDisabled();
      await button(page, guard ? "Guard" : "Steal").click();
      await advance("Seal my card");
    }
    await advance("Show what happened");
    await expect(heading(page, `${gallery} ${robbed ? "was robbed" : "is safe"}`)).toBeVisible();
    if (round === 3) {
      // Simulate an IndexedDB quota error exactly when the score is submitted.
      await page.evaluate(() => {
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (value, key) {
          if (this.name === "shelves")
            throw new DOMException("Storage is full", "QuotaExceededError");
          return put.call(this, value, key);
        };
      });
    }
    await advance(round === 3 ? "See who won" : /^Pass the lead to /);
  }

  await expect(heading(page, "The Guards win the night")).toBeVisible();
  const staged = () =>
    page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith("games:result:night-shift")),
    );
  await expect.poll(staged).toHaveLength(1);
  const original = page.url();
  await page.goto("/night-shift");
  await expect(button(page, "Play")).toBeVisible();
  await expect.poll(staged).toHaveLength(1);
  await page.goto(original);
  await expect.poll(staged).toHaveLength(0);
  await openResult(page);
  const replay = page.url();
  await page.getByRole("link", { name: "Open Friday Night" }).click();
  await expect(page).toHaveURL(group);
  await page.reload();
  await page.getByRole("link", { name: /See all games and stats/ }).click();
  await expect(heading(page, "Friday Night history")).toBeVisible();
  await expect(page.locator(".hub-games a")).toContainText("Guards won");
  await page.locator(".hub-games a").click();
  await expect(page).toHaveURL(replay);
  await expect(page.locator(".hub-result li[data-won] b")).toHaveText(guards);
  await page.getByText("Every step", { exact: true }).click();
  const votes = page.getByRole("button", { name: /Vote$/ });
  await expect(votes).toHaveCount(4);
  await votes.nth(1).click();
  await expect(page.locator(".hub-step")).toContainText(
    "Alex -> A, Bea -> A, Cal -> B, Dee -> B, Elliot -> B",
  );
  await button(page, "Next").click();
  await expect(page.locator(".hub-step")).toContainText("Crew B selected");
  await page.getByRole("button", { name: /Gallery robbed/ }).click();
  await expect(page.locator(".hub-step")).toContainText("Thefts 1 - Guards 1, Thieves 1");
  await page.getByRole("slider", { name: "Replay step" }).press("End");
  await expect(page.locator(".hub-step")).toContainText("Guards win");
});

test("personal scores stay out of a group until explicitly added", async ({ page }) => {
  const group = await createGroup(page);
  await page.goto("/manic-minute");
  await button(page, "Groups & scores").click();
  await page.getByLabel("Player name").fill("Avery");
  await button(page, "Add player").click();
  await button(page, "Give Avery a point").click();
  await finishManicMinute(page);
  const replay = page.url();
  await expect(heading(page, "Add this game to a group")).toBeVisible();
  await expect(page.locator(".hub-result li b")).toHaveText(["Avery"]);
  await page.goto(group);
  await expect(page.getByText(/Pick a game above/)).toBeVisible();
  await page.goto("/history?group=none");
  await expect(heading(page, "Your own games")).toBeVisible();
  await page.locator(".hub-games a").click();
  await expect(page).toHaveURL(replay);
  await page.getByLabel("Your groups").selectOption({ label: "Friday Night" });
  await button(page, "Add game").click();
  await expect(heading(page, "Saved to Friday Night")).toBeVisible();
  await page.reload();
  await expect(heading(page, "Saved to Friday Night")).toBeVisible();
  await expect(button(page, "Add game")).toHaveCount(0);
  await page.goto("/history?group=none");
  await expect(page.getByText(/No games match/)).toBeVisible();
  await page.getByRole("combobox", { name: "Show" }).selectOption({ label: "Friday Night" });
  await expect(heading(page, "Friday Night history")).toBeVisible();
  await expect(page.locator(".hub-games a")).toHaveText(/Avery won/);
});
