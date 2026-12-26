# Mafia

One phone for the whole table. The deck, night script, narration and timer run locally. Players talk, point and decide who won.

## Run

Use Node 24 or newer and pnpm. The project pins the same Next.js, React and TypeScript stack as Manic Minute.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

For the production game with offline support, use `pnpm build` and then `pnpm start`. Open [localhost](http://localhost:3000/). Use a separate port for development if you already installed the production game in this browser. A phone needs its own secure origin for installation and offline caching. A computer's loopback address works only on that computer.

## Play

- Choose **Play**, set the number of cards and pick Auto or Human. Adjust the core roles directly. **More roles** opens advanced roles and house rules. Hover or tap ⓘ for help.
- The player count sets the suggested deck. The Civilian buttons change the total while keeping the other cards. Other roles take a Civilian's seat.
- Check the player number on the card. Hold to reveal, release to hide and advance before passing the phone.
- In Auto, listen to the sample with the speaker turned up. The phone runs the first night. The first player voted out reads the script or taps Next after observing each action.
- In Human, a volunteer or the randomly dealt narrator runs the game from the start.
- Once someone is narrating, switch between **Read it myself** and **Use phone voice** at the current cue. The bar shows the day or night and completed rounds against the starting estimate.
- Vote in person. The narrator tracks outcomes and selects **End game** to declare the winner. **New game** lets you start over.

## Storage and sound

No account, names or remote game service. This browser stores setup, sound switches and the active game, including the shuffled cards while dealing. Anyone with access to the browser's developer tools can inspect that save. The game discards the deck after the last reveal. Reopening offers **Resume game** or **New game**. Progress clears on victory, confirmed exit or 24 hours without game progress. Settings stay saved.

The sample and the first spoken cue use the same [OpenAI Sound recording](docs/voice.md). Adjust volume on the device. Night wind and game effects use Web Audio. Wait for the first production load to finish before going offline. The cache includes all [page URLs](src/paths.ts), illustrations, fonts and voice cues.

## Verification

`pnpm check` runs lint, type checking, rule tests, production build and Playwright. Browser tests use Edge on Windows, Chromium elsewhere. Install Chromium with `pnpm exec playwright install chromium` if needed. Set `MAFIA_BROWSER` to override the channel. Browser tests start their own loopback server on port 3472 unless `MAFIA_URL` is set.

See the [launch plan](docs/plan.md) and [design history](docs/history.md).
