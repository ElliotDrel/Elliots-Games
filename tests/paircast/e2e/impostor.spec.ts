import { expect, type Locator, type Page, test } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QRCode } from "react-qr-code";
import type { View } from "@/games/impostor-online/types";

const names = ["Alex", "Bea", "Cal"];
const answers = names.map((name) => `Answer from ${name}`);
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });

// Fresh ignores stray taps for the first 350 ms after a phase change.
async function tap(target: Locator) {
  await expect(target).toBeEnabled();
  await target.page().waitForTimeout(400);
  await target.click();
}

async function question(page: Page, name: string) {
  const card = page.locator(".im-card");
  await expect(card).toHaveText(`Only ${name} should look.`);
  await button(page, "Hold to see your card").focus();
  await page.keyboard.down("Space");
  const text = await card.locator("strong").innerText();
  await page.keyboard.up("Space");
  await expect(card.locator("strong")).toHaveCount(0);
  return text;
}

// Check what each phone actually received, including background refreshes.
async function observe(page: Page) {
  const replies: { room: View }[] = [];
  const notices: unknown[] = [];
  // A reload can discard the network log before Playwright gets the body.
  await page.route("**/api/impostor", async (route) => {
    const response = await route.fetch();
    expect(response.headers()["cache-control"]).toContain("no-store");
    replies.push(await response.json());
    await route.fulfill({ response });
  });
  page.on("websocket", (socket) => {
    if (!socket.url().includes("/realtime/v1/websocket")) return;
    socket.on("framereceived", ({ payload }) => {
      const frame = JSON.parse(payload.toString());
      if (frame[3] === "broadcast") notices.push(frame);
    });
  });
  return { replies, notices };
}

test("three phones join by QR, answer together, vote privately and rematch", async ({
  page: host,
  browser,
}) => {
  const phones = [host, await browser.newPage(), await browser.newPage()];
  const wire = await Promise.all(phones.map(observe));
  await host.goto("/impostor/room");
  await host.getByLabel("Your name").fill(names[0]);

  // Drop the reply after the insert. Retrying must recover this room by ID.
  let created: View | undefined;
  await host.route(
    "**/api/impostor",
    async (route) => {
      const response = await route.fetch();
      expect(response.ok()).toBeTruthy();
      created = (await response.json()).room;
      await route.abort();
    },
    { times: 1 },
  );
  await button(host, "Start a room").click();
  await expect(host.getByRole("heading", { name: "Get everyone in" })).toBeVisible();
  if (!created) throw new Error("Missing original room");
  const { id, code } = created;
  const invite = new URL(`/impostor/room?room=${code}`, host.url()).href;
  await expect(host).toHaveURL(invite);

  // Check the rendered QR pattern against the exact URL the guests will open.
  const qr = host.getByRole("img", { name: `QR code to join room ${code}` });
  await expect(qr).toBeVisible();
  const svg = renderToStaticMarkup(createElement(QRCode, { value: invite }));
  const paths = Array.from(svg.matchAll(/<path d="([^"]+)"/g), (match) => match[1]);
  expect(paths).toHaveLength(2);
  expect(
    await qr.locator("path").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("d"))),
  ).toEqual(paths);
  for (const [i, phone] of phones.entries()) {
    if (phone === host) continue;
    await phone.goto(invite);
    await expect(phone.getByLabel("Room code")).toHaveValue(code);
    await phone.getByLabel("Your name").fill(names[i]);
    await button(phone, "Join room").click();
    await expect(phone.getByRole("heading", { name: /in the room/ })).toBeVisible();
  }
  await tap(host.getByRole("main").getByText("Secret question", { exact: true }));
  await expect(host.getByRole("radio", { name: /A different question/ })).toBeChecked();
  await tap(button(host, "Play with 3"));

  const prompts = await Promise.all(
    phones.map(async (phone, i) => {
      const prompt = await question(phone, names[i]);
      await phone.getByLabel("Your answer").fill(answers[i]);
      return prompt;
    }),
  );
  expect(new Set(prompts).size).toBe(2);
  // Checking the question again must not leave the draft on display.
  expect(await question(host, names[0])).toBe(prompts[0]);
  await expect(host.getByLabel("Your answer")).toHaveCount(0);
  await tap(button(host, "Continue my answer"));
  await expect(host.getByLabel("Your answer")).toHaveValue(answers[0]);
  const odd = prompts.findIndex((p) => prompts.filter((other) => other === p).length === 1);
  const crew = (odd + 1) % 3;

  // Keep one answer back so all phones see the same partially answered round.
  // Release the first two requests together, even if one phone is slower to tap.
  const ready = Promise.withResolvers<void>();
  const versions: number[] = [];
  const pair = phones.slice(0, 2);
  for (const phone of pair) {
    await phone.route("**/api/impostor", async (route) => {
      const body = route.request().postDataJSON();
      if (body.action?.type === "answer") {
        versions.push(body.version);
        if (versions.length === 2) ready.resolve();
        await ready.promise;
      }
      await route.fallback();
    });
  }
  await Promise.all(pair.map((p) => tap(button(p, "Lock in my answer"))));
  for (const phone of phones) {
    await expect(phone.getByText(/2 of 3 answered/)).toBeVisible();
    await expect(phone.getByText(/^Answer from /)).toHaveCount(0);
  }
  expect(versions).toEqual([expect.any(Number), versions[0]]);
  await phones[1].reload();
  await expect(phones[1].getByRole("heading", { name: "Your answer is in" })).toBeVisible();
  await tap(button(phones[2], "Lock in my answer"));
  for (const phone of phones) {
    await expect(phone.getByRole("heading", { name: prompts[crew] })).toBeVisible();
    await expect(phone.locator(".im-answers b")).toHaveText(answers);
  }

  await tap(button(host, "Time to vote"));
  const picks = names.map((_, i) => (i === odd ? crew : odd));
  for (const [i, phone] of phones.entries()) {
    await expect(phone.locator(".im-suspects button")).toHaveCount(2);
    await button(phone, new RegExp(`^${names[picks[i]]}`)).click();
  }
  await tap(button(host, "Lock in my vote"));
  await expect(host.getByRole("heading", { name: "Your vote is in" })).toBeVisible();
  await expect(phones[1].getByText(/1 of 3 voted/)).toBeVisible();
  await host.reload();
  await expect(host.getByRole("heading", { name: "Your vote is in" })).toBeVisible();
  await expect(host.locator(".im-suspects")).toHaveCount(0);
  await Promise.all(phones.slice(1).map((p) => tap(button(p, "Lock in my vote"))));
  for (const phone of phones) {
    await expect(phone.getByRole("heading", { name: "The crew wins" })).toBeVisible();
    await expect(phone.getByText(`${names[odd]} was the impostor.`)).toBeVisible();
    await expect(phone.locator("ul.im-scores")).toHaveCount(0);
    await expect(phone.locator("ol.im-scores b")).toHaveText(["1", "1", "0"]);
  }
  await tap(button(host, "Play again"));
  for (const [i, phone] of phones.entries()) {
    await expect(phone.getByText(/0 of 3 answered/)).toBeVisible();
    await expect(phone.getByLabel("Your answer")).toHaveCount(0);
    expect(prompts).not.toContain(await question(phone, names[i]));

    const { replies, notices } = wire[i];
    expect(notices.length).toBeGreaterThan(0);
    for (const frame of notices) {
      expect(frame).toEqual([
        null,
        null,
        `realtime:room:${id}`,
        "broadcast",
        {
          type: "broadcast",
          event: "changed",
          payload: { version: expect.any(Number) },
        },
      ]);
    }
    expect(replies.map(({ room }) => room.phase)).toEqual(
      expect.arrayContaining(["lobby", "answer", "talk", "vote", "results"]),
    );
    for (const body of replies) {
      const { room } = body;
      expect(Object.keys(body)).toEqual(["room"]);
      expect(room.id).toBe(id);
      expect(room.me).toBe(room.seats[i].id);
      const raw = JSON.stringify({ ...room, replays: undefined });
      expect(raw).not.toMatch(/"(deal|state|used|ballots|token|prompt)":/);
      if (room.phase !== "results") {
        expect(room.caught).toBeNull();
        expect(room.result).toBeNull();
        expect(room.replays.every((r) => r.round < room.round)).toBe(true);
        if (i !== odd) expect(raw).not.toContain(prompts[odd]);
      }
      if (room.phase === "answer") {
        expect(room.secret).toBeNull();
        expect(room.answers).toEqual([]);
        expect(room.card?.impostor).toBe(false);
        if (i === odd) expect(raw).not.toContain(prompts[crew]);
        for (const [j, answer] of answers.entries()) {
          if (i !== j || room.round === 2) expect(raw).not.toContain(answer);
        }
      }
      if (room.phase === "vote") expect(room.sent).toEqual([]);
      const voted =
        room.phase === "results" || (room.phase === "vote" && room.votes.length > 0);
      expect(room.votes).toEqual(voted ? [room.players[picks[i]].id] : []);
    }
  }
  for (const phone of phones.slice(1)) await phone.context().close();
});
