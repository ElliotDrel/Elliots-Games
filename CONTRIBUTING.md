# Bring a game to the table

[Describe your idea](https://games.elliotdrel.com/create) or [suggest it on GitHub](https://github.com/ElliotDrel/Elliots-Games/issues/new).
A useful idea describes what each friend does on their turn, what the others see and how the round ends. Leave real names, invitations and secrets out of examples.

## Try a new game locally

Fork the repo, clone your fork and start a branch. With Node 24 or 26 installed, run these commands from the project folder. Replace `table-talk` with an unused lowercase name.

```sh
npm ci
npm run create-game -- table-talk
npm run verify-game -- table-talk
npm run dev
```

Open [the example on your phone-sized browser](http://localhost:3000/table-talk). A local game works without Supabase. Change the rules and tests together. Edit `games/<slug>/definition.ts` (here, `games/table-talk/definition.ts`) for public facts, including the name and tagline on the share card. The generator adds the entry to the [game registry](games/registry.ts) for you.

## Connect the pieces

| Concern | Example |
| --- | --- |
| Deal privately and recover after a lock | [One-phone Impostor](games/impostor) |
| Let a group play again and save one result per match | [Shared bridge](lib/hub/bridge.ts) |
| Keep private views separate in an online game | [Room server](games/impostor-online/server.ts) |
| Add artwork and safe share text | [Card definitions](lib/preview.ts) |
| Help players find a game | [Directory data](lib/discovery/games.ts) |

Keep game logic out of the directory bundle. Use a stable result ID across retries and a new one for rematches. Only put information the group may see into history. For cloud history add an additive migration for the game slug, preserving all previously valid games. Use a disposable local database for tests. See [setup and guest privacy](README.md).

## Check and share

Install the browser engines once with `npx playwright install chromium webkit firefox`. Run `npm run test:verify`. It builds an isolated copy, checks page previews and exercises browser flows. For a built site run `npm run check-previews` alone. Set `PREVIEW_CHECK_ORIGIN` to check the same build on a deployment.

Try a full round at 320px, interrupt a turn, reopen the page, finish, then play again. For offline play, load the production build once online and disconnect. For rooms, use separate browsers and reconnect during voting. Confirm nobody sees another player’s secret.

Open a pull request from your branch. Include the player count, setup, what changed, what you tested and any gaps. Attach a screenshot or short recording without private information. If you used someone else’s work, include permission and credit.
