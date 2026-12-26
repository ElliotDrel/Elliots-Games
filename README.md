# Night Shift

Five to ten friends, one phone and a museum full of things to steal. The lead picks a crew. Their neighbor changes one person. Everyone votes for a lineup. Only the winning crew gets the phone to play secret cards. Take three galleries to win.

## Run locally

Use Node.js 24 or newer and pnpm 12. From the repository root on Windows, run:

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd run build
pnpm.cmd start -H 127.0.0.1 -p 3269
```

Open [Night Shift on this computer](http://127.0.0.1:3269). For development, use `pnpm dev` on a different port. Offline mode is enabled only in production.

The loopback link works only on the computer running the server. A phone needs its own reachable address. A trusted HTTPS origin is required for offline installation on a phone. Nothing in this project publishes the game automatically.

## First game

1. Tap **Play**. Enter names in clockwise order. Press Enter to seat each regular or add a guest for the evening.
2. Leave **Show instructions** on for a new group. Start the game and pass the phone to each named player. Thieves know each other. Guards know only their own role.
3. Compare the two crews aloud. Vote simultaneously, one hand for A or two for B. Record the smaller side and verify the result. A tie sends A.
4. Each selected player privately seals a card. Thieves may steal or protect. Guards protect. Put the phone down before revealing the outcome.
5. One theft wins a gallery for the Thieves. With none, the Guards score. The lead moves one seat clockwise. First side to three wins.

The question mark opens help. Settings controls history, timer and device feedback. For a new crowd, make a group under **Groups & history**.

## Local data

The game saves on this browser and origin. Use **Settings → Export backup** before switching devices, clearing browser data or moving to another site or port. An import replaces local data after confirmation.

Keep backups private. The phone stores hidden roles and the running theft count so it can resume. Round history contains team votes and aggregate outcomes, without an individual card log. Anyone with access to browser storage can read the save. This is designed for friends passing a trusted device.

Names identify players within a group. Use distinct names for different people, including returning guests. History and win rates stay with their group. A confirmed move survives a reload. An unconfirmed selection can be made again.

## Offline play

Open the production game online once and wait for **Ready to play offline**. If installing to a home screen, open the installed copy online as well. Close all open copies and reopen while online to let a waiting update take effect. Sound, vibration and screen wake depend on device support and power settings.

## Development

- `pnpm test` runs the engine and save regression suite.
- `pnpm check` runs ESLint, Biome, Knip, type checking and a production build.
- `pnpm format` formats source files.
- [Discovery and earlier alternatives](docs/00-discovery.md)
- [Original V1 plan](docs/01-original-plan.md)
- [Implementation decisions](docs/02-build.md)
- [Playtest record](docs/03-testing.md)

The production build generates the offline worker from the local Next.js assets. No database, accounts, external fonts or environment variables are needed.
