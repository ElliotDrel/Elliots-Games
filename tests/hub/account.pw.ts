import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { expect, type Page, test } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const db = new PGlite();

test.beforeAll(async () => {
  await db.exec(`
    create role authenticated;
    create role anon;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
  `);
  await db.exec(await readFile("supabase/migrations/20261227000000_games_hub.sql", "utf8"));
});
test.afterAll(() => db.close());

// Mock delivery and the Supabase HTTP layer. Every group and history request
// still executes the real migration as the user authenticated by this browser.
async function fakeAccount(page: Page, email: string, id = randomUUID()) {
  const accessToken = randomUUID();
  const code = randomUUID();
  let challenge = "";
  let callback = "";
  await db.query("insert into auth.users values ($1)", [id]);
  await page.context().route("**/auth/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === "/auth/v1/logout") return route.fulfill({ status: 204 });
    if (url.pathname === "/auth/v1/otp" || url.pathname === "/auth/v1/authorize") {
      const oauth = url.pathname === "/auth/v1/authorize";
      if (oauth) expect(url.searchParams.get("provider")).toBe("google");
      else expect(req.postDataJSON().email).toBe(email);
      challenge = oauth
        ? url.searchParams.get("code_challenge")
        : req.postDataJSON().code_challenge;
      const link = new URL(url.searchParams.get("redirect_to") ?? "");
      expect(link.origin).toBe(url.origin);
      link.searchParams.set("code", code);
      callback = link.href;
      if (oauth) return route.fulfill({ status: 302, headers: { location: callback } });
      return route.fulfill({ json: {} });
    }
    expect(url.pathname).toBe("/auth/v1/token");
    const body = req.postDataJSON();
    expect(body.auth_code).toBe(code);
    expect(createHash("sha256").update(body.code_verifier).digest("base64url")).toBe(challenge);
    await route.fulfill({
      json: {
        access_token: accessToken,
        refresh_token: randomUUID(),
        token_type: "bearer",
        expires_in: 3600,
        user: { id, email, aud: "authenticated", app_metadata: {}, user_metadata: {} },
      },
    });
  });
  await page.context().route("**/rest/v1/rpc/**", async (route) => {
    const req = route.request();
    expect(req.headers().authorization).toBe(`Bearer ${accessToken}`);
    const rpc = new URL(req.url()).pathname.split("/").at(-1);
    const args = req.postDataJSON();
    expect(rpc).toMatch(/^hub_[a-z_]+$/);
    const params = Object.keys(args).map((name, i) => {
      expect(name).toMatch(/^p_[a-z_]+$/);
      return `${name} => $${i + 1}`;
    });
    const values = Object.values(args).map((v) =>
      v && typeof v === "object" ? JSON.stringify(v) : v,
    );
    try {
      const result = await db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [id]);
        const { rows } = await tx.query<{ result: unknown }>(
          `select public.${rpc}(${params.join(",")}) as result`,
          values,
        );
        return rows[0].result;
      });
      if (!result) return route.fulfill({ status: 204 });
      return route.fulfill({ json: result });
    } catch (e) {
      const { code, message } = e as Error & { code: string };
      return route.fulfill({ status: 400, json: { code, message } });
    }
  });
  return async (target = page) => {
    await page.getByText("Sign in by email", { exact: true }).click();
    await page.getByLabel("Email address").fill(email);
    await button(page, "Email me a link").click();
    await expect(page.getByText("We sent a sign-in link", { exact: false })).toBeVisible();
    await target.goto(callback);
  };
}

test("guest upload, QR invitation, approved claim and equal removal rights", async ({
  page: a,
  browser,
}) => {
  const b = await browser.newPage();
  const signInA = await fakeAccount(a, "alex@example.test");
  await fakeAccount(b, "bea@example.test");
  await a.goto("/groups");
  await a.getByLabel("Group name").fill("Friday Night");
  await a.getByLabel("Who’s in it?").fill("Alex, Bea");
  await button(a, "Create group").click();
  await expect(a.getByRole("heading", { name: "Friday Night" })).toBeVisible();
  const group = a.url();
  await a.getByRole("link", { name: "Manic Minute" }).click();
  await button(a, "Groups & scores").click();
  await button(a, "Give Bea a point").click();
  a.once("dialog", (dialog) => dialog.accept());
  await button(a, "Finish game").click();
  await expect(a.getByRole("navigation").getByText("See results")).toBeVisible();
  expect((await db.query("select id from games_hub.sessions")).rows).toHaveLength(0);

  await a.goto("/settings");
  await expect(a.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  await signInA();
  await expect(a).toHaveURL("/settings");
  await expect(a.getByText("0 groups and 0 finished games, all synced.")).toBeVisible();
  const pick = a.getByRole("checkbox", { name: /Friday Night/ });
  await expect(pick).not.toBeChecked();
  await expect(button(a, "Add selected")).toBeDisabled();
  expect((await db.query("select id from games_hub.groups")).rows).toHaveLength(0);
  await pick.check();
  await button(a, "Add selected").click();
  await expect(a.getByText("1 group and 1 finished game, all synced.")).toBeVisible();
  await expect(pick).toHaveCount(0);
  await a.goto(group);
  await button(a, "Invite with a QR code").click();
  await expect(a.getByRole("img", { name: "QR code to join Friday Night" })).toHaveJSProperty(
    "naturalWidth",
    640,
  );
  const invite = await a.getByLabel("Invite link").inputValue();

  await b.goto(invite);
  await button(b, "Continue with Google").click();
  await button(b, "Join the group").click();
  await expect(b).toHaveURL(group);
  await expect(b.locator(".hub-games a")).toContainText("Bea won");
  const bea = b.locator(".hub-people li").filter({ hasText: "Bea" });
  await bea.getByRole("button", { name: "This is me" }).click();
  await button(b, "I’m Bea").click();
  await expect(bea).toContainText("Waiting for confirmation");
  await expect(button(b, "Confirm who Bea is")).toHaveCount(0);

  await a.reload();
  await button(a, "Confirm who Bea is").click();
  await button(a, "Yes, that’s Bea").click();
  await expect(a.locator(".hub-people li").filter({ hasText: "Bea" })).toContainText(
    "Has an account",
  );
  await b.reload();
  await expect(bea).toContainText("You");
  await b.getByText("2 people have access").click();
  await button(b, "Remove").click();
  await b.getByRole("group", { name: "Remove" }).getByRole("button", { name: "Remove" }).click();
  await expect(b.getByText("2 people have access")).toHaveCount(0);
  await a.reload();
  await expect(a.getByRole("heading", { name: "This group isn’t here" })).toBeVisible();
  await a.goto(invite);
  await button(a, "Join the group").click();
  await expect(a.getByRole("main").getByRole("alert")).toContainText("new QR code");
  await b.goto("/settings");
  await button(b, "Sign out").click();
  await expect(b.getByText("0 groups and 0 finished games saved", { exact: false })).toBeVisible();
  await b.close();
});

test("a guest picks what to keep after sign-in, then returns to the group's active game", async ({
  page,
}) => {
  const signIn = await fakeAccount(page, "picker@example.test");
  for (const name of ["Theirs", "Friday Night"]) {
    await page.goto("/groups");
    await page.getByLabel("Group name").fill(name);
    await page.getByLabel("Who’s in it?").fill("Alex, Bea");
    await button(page, "Create group").click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
  }
  await page.getByRole("link", { name: "Manic Minute" }).click();
  await button(page, "Groups & scores").click();
  await button(page, "Give Bea a point").click();
  await expect(page.locator(".plist__score").filter({ hasText: "1" })).toHaveCount(1);
  const game = page.url();
  const bar = page.getByRole("navigation", { name: "Elliot’s games" });

  // A cancelled attempt leaves the guest library alone.
  await bar.getByRole("link", { name: "Sign in" }).click();
  await page.goto("/groups?error=access_denied&error_description=Cancelled");
  await expect(page.locator(".hub-groups li")).toHaveCount(2);
  await page.goto(game);
  await bar.getByRole("link", { name: "Sign in" }).click();
  await signIn();

  await expect(page).toHaveURL(/\/settings\?next=/);
  const boxes = page.getByRole("checkbox");
  await expect(boxes).toHaveCount(2);
  await expect(boxes.first()).toHaveAccessibleName(/^Friday Night.*You were just using this group/);
  await boxes.first().check();
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/pick.png`, fullPage: true });
  // Mocked routes still answer while the browser is offline, so fail them too.
  // Stay on this page: a document can't load offline in development.
  const rpc = "**/rest/v1/rpc/**";
  await page.route(rpc, (route) => route.abort());
  await page.context().setOffline(true);
  await page.evaluate(() => window.history.replaceState(null, "", "/settings"));
  await button(page, "Add selected").click();
  await expect(boxes).toHaveCount(1);
  await expect(page.getByText(/waiting to sync/)).toBeVisible();
  await page.unroute(rpc);
  await page.context().setOffline(false);
  await expect(page.getByText("1 group and 0 finished games, all synced.")).toBeVisible();

  await page.goto(game);
  await expect(page.locator(".scores__row").filter({ hasText: "Bea" })).toContainText("1");
  await button(page, "Groups & scores").click();
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "Finish game").click();
  await bar.getByText("See results").click();
  await expect(page.getByRole("heading", { name: "Saved to Friday Night" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Choose what to add" })).toBeVisible();

  await page.goto("/settings");
  await button(page, "Sign out").click();
  await expect(
    page.getByText("1 group and 0 finished games saved", { exact: false }),
  ).toBeVisible();
  await page.goto("/groups");
  await expect(page.locator(".hub-groups li")).toHaveText(/Theirs/);
});

test("declining keeps guest games and returns to the page", async ({ page }) => {
  await fakeAccount(page, "decline@example.test");
  await page.goto("/groups");
  await page.getByLabel("Group name").fill("Not mine");
  await button(page, "Create group").click();
  await expect(page.getByRole("heading", { name: "Not mine" })).toBeVisible();
  await page.goto("/history?game=mafia");
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await button(page, "Continue with Google").click();
  await page.getByRole("link", { name: "Not now" }).click();
  await expect(page).toHaveURL("/history?game=mafia");
  await page.goto("/groups");
  await expect(page.locator(".hub-groups li")).toHaveCount(0);
  await page.goto("/settings?next=%2F%2Foutside.invalid");
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Not now" })).toHaveCount(0);
});

test("an account change in another tab closes an active game before it can save to the next person", async ({
  page,
  context,
}) => {
  const signInFirst = await fakeAccount(page, "first@example.test");
  await page.goto("/settings");
  await signInFirst();
  await expect(page).toHaveURL("/settings");
  await expect(button(page, "Sign out")).toBeVisible();
  const game = await context.newPage();
  await game.route("**/rest/v1/rpc/**", (route) =>
    route.fulfill({ json: { sessions: [], groups: [] } }),
  );
  await game.goto("/manic-minute");
  await button(game, "Groups & scores").click();
  await game.getByLabel("Player name").fill("First player");
  await button(game, "Add player").click();
  await button(game, "Give First player a point").click();
  await expect(button(game, "Finish game")).toBeVisible();
  await button(page, "Sign out").click();
  await expect(game).toHaveURL("/");
  await expect(button(game, "Finish game")).toHaveCount(0);
  const signInSecond = await fakeAccount(page, "second@example.test");
  await signInSecond();
  await expect(page).toHaveURL("/settings");
  await expect(page.getByText("second@example.test")).toBeVisible();
  await game.goto("/manic-minute");
  await button(game, "Groups & scores").click();
  await expect(button(game, "Add player")).toBeVisible();
  await expect(game.getByText("First player", { exact: true })).toHaveCount(0);
  await game.close();
});

test("a saved group can deal while a signed-in phone waits for a token refresh", async ({
  page,
}) => {
  const signIn = await fakeAccount(page, "offline@example.test");
  await page.goto("/settings");
  await signIn();
  await expect(button(page, "Sign out")).toBeVisible();
  await page.goto("/groups");
  await page.getByLabel("Group name").fill("Friday Night");
  await page.getByLabel("Who’s in it?").fill("Alex, Bea, Cal, Dee, Eve");
  await button(page, "Create group").click();
  const link = page.getByRole("link", { name: "Mafia", exact: true });
  await expect(link).toBeVisible();
  const href = await link.evaluate((anchor: HTMLAnchorElement) => anchor.href);
  await page.goto("/settings");
  await expect(page.getByText("1 group and 0 finished games, all synced.")).toBeVisible();
  const session = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("games:auth")!);
    localStorage.setItem("games:auth", JSON.stringify({ ...data, expires_at: 1 }));
    return data;
  });
  const gate = Promise.withResolvers<void>();
  const refreshing = page.waitForRequest("**/auth/v1/token?grant_type=refresh_token");
  await page.route("**/auth/v1/token?grant_type=refresh_token", async (route) => {
    await gate.promise;
    await route.fulfill({ json: session });
  });
  try {
    await page.goto(href);
    await refreshing;
    await button(page, "Play").click();
    await expect(button(page, "5 players, type a number")).toBeVisible();
    await button(page, "Deal Cards").click();
    await expect(page.getByRole("heading", { name: "Alex - Player 1 of 5" })).toBeVisible();
  } finally {
    gate.resolve();
  }
});

test("Google returns to the current history filter and fragment", async ({ page }) => {
  await fakeAccount(page, "history@example.test");
  const path = "/history?game=mafia#scores";
  await page.goto(path);
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await expect(page).toHaveURL("/settings?returnTo=" + encodeURIComponent(path));
  await button(page, "Continue with Google").click();
  await expect(page).toHaveURL(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("email opened in another tab restores a game URL without exposing it to the provider", async ({
  page,
  context,
}) => {
  const signIn = await fakeAccount(page, "player@example.test");
  const game = "/manic-minute?group=" + randomUUID() + "#game-help";
  await page.goto(game);
  await button(page, "Groups & scores").click();
  await page.getByLabel("Player name").fill("Avery");
  await button(page, "Add player").click();
  await button(page, "Give Avery a point").click();
  await expect(page.locator(".plist__score")).toHaveText("1");
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).some(
          (k) => k.startsWith("manic-minute:") && localStorage.getItem(k)?.includes('"score":1'),
        ),
      ),
    )
    .toBe(true);
  await page.goto("/settings?returnTo=" + encodeURIComponent(game), {
    referer: page.url().split("#")[0],
  });
  const tab = await context.newPage();
  const otp = page.waitForRequest("**/auth/v1/otp**");
  await signIn(tab);
  expect(new URL((await otp).url()).searchParams.get("redirect_to")).toBe(
    new URL("/groups", page.url()).href,
  );
  await expect(tab).toHaveURL(game);
  await expect(tab.locator("#game-help")).toBeVisible();
  await expect(tab.locator(".scores__row")).toContainText("Avery");
  await expect(tab.locator(".scores__pts")).toHaveText("1");
  await expect
    .poll(() => tab.evaluate(() => localStorage.getItem("games:sign-in-return")))
    .toBeNull();
});

test("signing in from a game's own bar returns to it with the guest score", async ({ page }) => {
  await fakeAccount(page, "bar@example.test");
  await page.goto("/manic-minute");
  const sounds = page.getByRole("combobox", { name: "Sounds" });
  await sounds.selectOption("Off");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("manic-minute:extras")))
    .toContain('"off"');
  await button(page, "Groups & scores").click();
  await page.getByLabel("Player name").fill("Avery");
  await button(page, "Add player").click();
  await button(page, "Give Avery a point").click();
  await expect(page.locator(".plist__score")).toHaveText("1");
  const bar = page.getByRole("navigation", { name: "Elliot’s games" });
  await bar.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/settings?returnTo=%2Fmanic-minute");

  // Google is the one visible choice until someone asks for email.
  const field = page.getByLabel("Email address");
  await expect(field).toBeHidden();
  await page.getByText("Sign in by email", { exact: true }).click();
  await expect(field).toBeVisible();

  await button(page, "Continue with Google").click();
  await expect(page).toHaveURL("/manic-minute");
  await expect(page.locator(".scores__row")).toContainText("Avery");
  await expect(page.locator(".scores__pts")).toHaveText("1");
  await expect(bar.getByRole("link", { name: "All games" })).toBeVisible();
  await expect(bar.getByRole("link", { name: "Sign in" })).toBeHidden();
  await expect(sounds).toHaveValue("off");
  expect(await page.evaluate(() => localStorage.getItem("manic-minute:extras"))).toBeNull();
});

test("an untrusted return link falls back to Account", async ({ page }) => {
  const signIn = await fakeAccount(page, "safe@example.test");
  await page.goto("/settings?returnTo=%2F%2Foutside.invalid");
  await signIn();
  await expect(button(page, "Sign out")).toBeVisible();
  await expect(page).toHaveURL("/settings");
});

test("an account save wins and the original guest score is kept if both exist", async ({
  page,
}) => {
  const id = randomUUID();
  const signIn = await fakeAccount(page, "both@example.test", id);
  await page.goto("/manic-minute");
  await button(page, "Groups & scores").click();
  await page.getByLabel("Player name").fill("Guest player");
  await button(page, "Add player").click();
  await button(page, "Give Guest player a point").click();
  await expect(page.locator(".plist__score")).toHaveText("1");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("manic-minute:v2")))
    .toContain('"score":1');
  await page.evaluate((user) => {
    const save = localStorage.getItem("manic-minute:v2")!;
    localStorage.setItem(
      "manic-minute:v2:" + JSON.stringify([user, null]),
      save.replace("Guest player", "Account player"),
    );
  }, id);
  await page.goto("/settings?returnTo=%2Fmanic-minute", { referer: page.url() });
  await signIn();
  await expect(page.locator(".scores__row")).toContainText("Account player");
  expect(await page.evaluate(() => localStorage.getItem("manic-minute:v2"))).toContain(
    "Guest player",
  );
});

test("a legacy account score takes precedence over a newer guest save", async ({ page }) => {
  const id = randomUUID();
  const signIn = await fakeAccount(page, "legacy@example.test", id);
  const game = "/manic-minute?group=" + randomUUID();
  await page.goto(game);
  await button(page, "Groups & scores").click();
  await page.getByLabel("Player name").fill("Guest");
  await button(page, "Add player").click();
  await button(page, "Give Guest a point").click();
  const group = new URL(page.url()).searchParams.get("group");
  const guest = "manic-minute:v2:" + JSON.stringify(["", group]);
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), guest))
    .toContain('"score":1');
  await page.evaluate(
    ({ id, group }) => {
      localStorage.setItem(
        "manic-minute:v1:" + JSON.stringify([id, group]),
        JSON.stringify({
          players: [{ id: "original", name: "Original", score: 7 }],
        }),
      );
    },
    { id, group },
  );
  await page.goto("/settings?returnTo=" + encodeURIComponent(game), { referer: page.url() });
  await signIn();
  await expect(page.locator(".scores__row")).toContainText("Original");
  await expect(page.locator(".scores__pts")).toHaveText("7");
  expect(await page.evaluate((key) => localStorage.getItem(key), guest)).toContain('"score":1');
});

test("a legacy guest save survives a provider error and retry through Account", async ({
  page,
  baseURL,
}) => {
  const signIn = await fakeAccount(page, "return@example.test");
  const game = "/manic-minute#game-help";
  await page.goto("/settings?returnTo=" + encodeURIComponent(game), {
    referer: new URL("/manic-minute", baseURL).href,
  });
  await page.evaluate(() => {
    localStorage.setItem(
      "manic-minute:v1",
      JSON.stringify({ players: [{ id: "original", name: "Avery", score: 3 }] }),
    );
  });
  await page.route(
    "**/auth/v1/authorize**",
    (route) =>
      route.fulfill({
        status: 302,
        headers: { location: "/groups?error=access_denied&error_description=Cancelled" },
      }),
    { times: 1 },
  );
  await button(page, "Continue with Google").click();
  await expect(page.getByText(/Sign-in didn’t finish/)).toBeVisible();
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await signIn();
  await expect(page).toHaveURL(game);
  await expect(page.locator(".scores__row")).toContainText("Avery");
  await expect(page.locator(".scores__pts")).toHaveText("3");
  expect(await page.evaluate(() => localStorage.getItem("manic-minute:v1"))).toBeNull();
});

test("an expired error retry cannot claim an old game or return to it", async ({ page }) => {
  const id = randomUUID();
  const signIn = await fakeAccount(page, "expired@example.test", id);
  await page.goto("/mafia");
  await button(page, "Play").click();
  await button(page, "Deal Cards").click();
  await expect(page).toHaveURL("/mafia/deal");
  await page.goto("/groups#error=access_denied");
  const guest = await page.evaluate(() => localStorage.getItem("mafia-v1"));
  expect(JSON.parse(guest ?? "null")?.session?.deck?.length).toBeGreaterThan(0);
  await page.evaluate(() => {
    localStorage.setItem(
      "games:sign-in-return",
      JSON.stringify({
        path: "/mafia/home",
        time: Date.now() - 3600001,
        resume: true,
      }),
    );
  });
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await signIn();
  await expect(button(page, "Sign out")).toBeVisible();
  await expect(page).toHaveURL("/settings");
  const account = "mafia-v1:" + JSON.stringify([id, null]);
  expect(await page.evaluate(() => localStorage.getItem("mafia-v1"))).toBe(guest);
  expect(await page.evaluate((key) => localStorage.getItem(key), account)).toBeNull();
});

test("retry from an invitation keeps only the invite, never the provider error", async ({
  page,
}) => {
  const signIn = await fakeAccount(page, "invite@example.test");
  await page.goto("/groups?invite=example&error_description=Cancelled");
  await expect(page.getByText(/Sign-in didn’t finish/)).toBeVisible();
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await signIn();
  await expect(button(page, "Join the group")).toBeVisible();
  await expect(page).toHaveURL("/groups?invite=example");
});

test("signing in at an Impostor room leaves one-phone guest progress alone", async ({
  page,
  baseURL,
}) => {
  const id = randomUUID();
  const signIn = await fakeAccount(page, "room@example.test", id);
  const game = "/impostor/room";
  await page.goto("/settings?returnTo=" + encodeURIComponent(game), {
    referer: new URL(game, baseURL).href,
  });
  await page.evaluate(() => localStorage.setItem("impostor", "a guest save"));
  await signIn();
  await expect(page).toHaveURL(game);
  expect(
    await page.evaluate(
      (id) => [
        localStorage.getItem("impostor"),
        localStorage.getItem("impostor:" + JSON.stringify([id, null])),
      ],
      id,
    ),
  ).toEqual(["a guest save", null]);
});
