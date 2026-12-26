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

- Choose **Play**, set the number of cards and pick Auto or Human. The gear opens roles and house rules.
- Everyone privately holds to reveal, releases to hide and advances before passing the phone.
- In Auto, listen to the sample with the speaker turned up. The phone runs the first night. The first player voted out reads the script or taps Next after observing each action.
- In Human, a volunteer or the randomly dealt narrator runs the game from the start.
- Vote in person. The narrator tracks outcomes and selects **End game** to declare the winner.

## Storage and sound

No account, names or remote game service. This browser stores the setup, sound levels and active game, including the shuffled cards while dealing. Anyone with access to the browser's developer tools can inspect that save. The game discards the deck after the last reveal and clears progress on victory or confirmed exit. The app cache includes illustrations, fonts and voice cues. Wait for the initial load to complete before going offline.

The included narrator was synthesized locally using Windows Speech. The [render recipe](scripts/render-voice.ps1) needs Windows PowerShell, Microsoft David Desktop and FFmpeg. It prints start offsets and durations. If rerendering, update the millisecond boundaries in [audio.ts](src/audio.ts) to match. Night wind and game effects use Web Audio.

## Verification

`pnpm check` runs lint, type checking, rule tests, production build and Playwright. Browser tests use Edge on Windows, Chromium elsewhere. Install Chromium with `pnpm exec playwright install chromium` if needed. Set `MAFIA_BROWSER` to override the channel. Browser tests start their own loopback server on port 3472 unless `MAFIA_URL` is set.

See the [launch plan](docs/plan.md) and [design history](docs/history.md).
