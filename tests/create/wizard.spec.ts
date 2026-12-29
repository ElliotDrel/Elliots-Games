import { expect, type Page, test } from "@playwright/test";

const promptBox = (page: Page) => page.getByRole("textbox", { name: /Read it over/ });

/** Records copied text, or refuses to copy, without touching the real clipboard. */
async function clipboard(page: Page, works: boolean) {
  await page.addInitScript((allowed) => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          if (!allowed) throw new Error("blocked");
          document.documentElement.dataset.copied = text;
        },
      },
    });
    if (!allowed) document.execCommand = () => false;
  }, works);
}

async function skipToPrompt(page: Page, rules = "Everyone shares a word except one player.") {
  await page.goto("/create");
  await page.getByRole("textbox", { name: /How do you play/ }).fill(rules);
  await page.getByRole("button", { name: "Skip to my prompt" }).click();
}

for (const width of [320, 390, 1280])
  test(`answers become a prompt and survive a reload at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const fits = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
    await page.goto("/create");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    const rules = page.getByRole("textbox", { name: /How do you play/ });
    await expect(rules).toBeFocused();
    await expect(page.getByText(/Add a sentence or two/)).toBeVisible();
    await rules.fill("Everyone shares a word except one player.");
    await page.getByRole("textbox", { name: /Name/ }).fill("Odd One Out");
    await fits();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Who’s playing?" })).toBeFocused();
    await page.getByRole("button", { name: "3 to 6 players" }).click();
    await page.getByRole("radio", { name: "One phone, passed around" }).check();
    await fits();
    await page.reload();
    await expect(page.getByRole("textbox", { name: "How many players?" })).toHaveValue(
      "3 to 6 players",
    );
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("textbox", { name: "How does someone win?" }).fill("Spot the odd one");
    await page.getByRole("button", { name: "Sneaky and tense" }).click();
    await fits();
    await page.getByRole("button", { name: "Make my prompt" }).click();
    for (const answer of [
      "Odd One Out",
      "Everyone shares a word except one player.",
      "3 to 6 players",
      "One phone that players pass around",
      "Spot the odd one",
      "Sneaky and tense",
    ])
      await expect(promptBox(page)).toHaveValue(new RegExp(answer));
    await fits();
  });

test("opening an AI app copies the prompt first and never puts it in the address", async ({
  page,
  context,
}) => {
  await clipboard(page, true);
  await context.route(/chatgpt\.com|claude\.ai|gemini\.google\.com/, (route) =>
    route.fulfill({ contentType: "text/html", body: "ok" }),
  );
  await skipToPrompt(page);
  for (const [name, url] of [
    ["ChatGPT", "https://chatgpt.com/"],
    ["Claude", "https://claude.ai/new"],
    ["Gemini", "https://gemini.google.com/app"],
  ]) {
    const opened = context.waitForEvent("page");
    await page.getByRole("link", { name, exact: true }).click();
    const tab = await opened;
    await tab.waitForURL(url);
    expect(await tab.evaluate(() => window.opener)).toBeNull();
    await tab.close();
    await expect(page.getByRole("status")).toContainText(`Paste it into ${name}`);
    await expect(page.locator("html")).toHaveAttribute(
      "data-copied",
      await promptBox(page).inputValue(),
    );
  }
});

test("a slow clipboard reserves a tab and a blocked popup leaves a direct link", async ({
  page,
}) => {
  await skipToPrompt(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: () =>
          new Promise<void>((resolve) => {
            document.addEventListener("allow-copy", () => resolve(), { once: true });
          }),
      },
    });
    window.open = (url) => {
      document.documentElement.dataset.requested = String(url);
      return null;
    };
  });
  await page.getByRole("link", { name: "Claude", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-requested", "about:blank");
  await page.evaluate(() => document.dispatchEvent(new Event("allow-copy")));
  await expect(page.getByRole("link", { name: "open Claude" })).toHaveAttribute(
    "href",
    "https://claude.ai/new",
  );
});

test("a blocked clipboard selects the prompt and keeps the player here", async ({
  page,
  context,
}) => {
  await clipboard(page, false);
  await skipToPrompt(page);
  await page.getByRole("link", { name: "Claude", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(/blocked copying/);
  await expect(page.getByRole("link", { name: "open Claude" })).toHaveAttribute(
    "href",
    "https://claude.ai/new",
  );
  await expect.poll(() => context.pages().length).toBe(1);
  const box = promptBox(page);
  expect(await box.evaluate((el: HTMLTextAreaElement) => el.selectionEnd - el.selectionStart)).toBe(
    (await box.inputValue()).length,
  );
});

test("starting over can be undone and the idea can be suggested instead", async ({ page }) => {
  await skipToPrompt(page, "A very good idea");
  await expect(page.getByRole("link", { name: "Make a fork on GitHub" })).toBeVisible();
  await page.getByRole("button", { name: "Start over" }).click();
  const rules = page.getByRole("textbox", { name: /How do you play/ });
  await expect(rules).toHaveValue("");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(rules).toHaveValue("A very good idea");
  await expect(page.getByRole("link", { name: "Suggest your idea on GitHub" })).toHaveAttribute(
    "href",
    /issues\/new\?.*A\+very\+good\+idea/,
  );
});
