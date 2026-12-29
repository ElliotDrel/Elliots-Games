# Games

My favorite games to play with friends around a table. [Pick a game](https://games.elliotdrel.com), or turn the arcade machine’s crank to pick one at random.

| Game | At the table | Source |
| --- | --- | --- |
| [Manic Minute](https://games.elliotdrel.com/manic-minute) | One phone, a topic and 60 seconds | [Timer, cards and scoring](games/manic-minute) |
| [Mafia](https://games.elliotdrel.com/mafia/home) | One phone deals roles and narrates | [Roles and narration](games/mafia) |
| [Night Shift](https://games.elliotdrel.com/night-shift) | Pass a phone to plan a museum heist | [Crew votes and outcomes](games/night-shift) |
| [Paircast](https://games.elliotdrel.com/paircast) | Teams share a live word board across phones | [Rules](games/paircast) and [room API](app/api/room/route.ts) |
| [Impostor](https://games.elliotdrel.com/impostor) | Pass a phone or scan a code to play on separate screens | [Offline](games/impostor) and [online](games/impostor-online) |

[Browse by group size](https://games.elliotdrel.com/games) · [Describe a game idea](https://games.elliotdrel.com/create) · [Contribute](CONTRIBUTING.md)

## Develop locally

Use Node.js 24 or 26 and npm. Run `npm ci`, then `npm run dev`. Open [localhost:3000](http://localhost:3000). You can play the four single-phone games and use local groups and history with no environment file. Open a game online once so its production service worker can cache its files for offline play. Paircast, online Impostor and cloud sync require a Supabase connection.

### Check a change

Run `npm run check` for types, lint, unit tests, database tests and a production build. Install browsers once with `npx playwright install chromium webkit firefox`. Run `npm run test:verify` for the complete isolated check, including preview images and browser tests. The suites also run separately.

- `npm run test:e2e` runs the production build locally for the directory, guest groups, replays, offline recovery and Mafia.
- `npm run test:account` exercises email and Google flows, invitations, claims and removal with simulated authentication and the real SQL migration on PGlite.
- `npm run test:paircast` connects independent browsers to a local app with simulated Supabase HTTP and Realtime backed by PGlite.

These tests use synthetic data and need no hosted credentials. For a new game or fix, open a pull request with steps to reproduce it and tests for the affected rules. Mention what you tried on a phone, including what happens on reload.

## Connect a Supabase project

Copy `.env.example` to `.env.local` and use your own project. Only the server can use `SUPABASE_SECRET_KEY`. The browser uses the publishable key. Keep local environment files and real player data out of commits.

For an empty project apply all files in [migration order](supabase/migrations). If you already run Paircast, compare the migration history with this folder and apply only missing migrations in order. Online Impostor uses [server-only rooms](supabase/migrations/20261229000000_impostor_rooms.sql). Rooms become inaccessible after 24 hours of inactivity. Creating a room triggers an attempt to delete expired rooms. Saved groups and completed replays live separately.

Paircast works without account providers. For sign-in, allow the app's `/groups` callback on trusted origins, including the invitation query string. Configure the Google web client and a sender for email links as needed. Set `NEXT_PUBLIC_GAME_SIGN_IN_METHODS` to `google`, `email` or `google,email` only after those methods work, then rebuild. Leaving it blank keeps play and history local and hides sign-in. Finish sign-in in the same browser that started it.

Before publishing your own hub, adapt the [privacy notice](app/privacy/page.tsx) to your services and contact address. Run `git grep -n -F games.elliotdrel.com` and replace the host with your own throughout the fork. Check the [origin used by the sitemap](lib/preview.ts), [Paircast canonical URL](app/paircast/page.tsx), [share image footer](app/share/[card]/route.tsx), [robots file](app/robots.ts) and [preview checks](scripts/check-previews.mjs). Use your privacy page's URL for the Google app's privacy policy and set its homepage to your site's root.

Put the Google client secret and email sender credentials in Supabase Auth settings. Public email links require [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp). Disable link tracking on those emails so the sign-in URL reaches the player unchanged.

## Storage and privacy

Guests keep results on this browser. Signing in leaves the guest library in place. Players choose which guest groups and finished games to move into their account. New results sync automatically. Use separate browser profiles on shared devices. Signing out switches back to the guest library. Each account has a separate local cache. Reconnect to sync pending changes and refresh membership.

Play without a group to keep results personal. Assigning a result shares its full timeline with current and future group members. Joining a live game does not grant access to a saved group. Invitation links last seven days. Removing a member revokes outstanding links. Removal ends server access to shared results, including games the member submitted. Offline copies remain visible until the next successful sync and previously exported copies cannot be recalled. Personal results remain private. Another member must approve a guest profile claim.

## Connect a game

Keep its rules and assets under its own slug. Use [the bridge](lib/hub/bridge.ts) to load the selected roster and record completed matches. Generate a stable UUID per result, retain it for retries, and use a fresh ID for each rematch. Use epoch milliseconds and keep the ordered event list intact. Include only postgame information intended for everyone in the group. Exclude seat tokens, invitation links and device secrets. See the [match types](lib/hub/model.ts) and [storage tests](tests/hub/library.test.ts).

Add a route under [app](app) with a canonical URL, and an entry in the [directory](components/home/games.ts) and [play instructions](components/game-help/content.ts). Keep a selected group in internal navigation with [keepGroup](lib/hub/scope.ts). Room invitations omit the group. For a local game, use a [scoped cache](games/offline/shell.ts) for public assets and the anonymous game page. To sync a new game slug, extend the allowed values in a new database migration.

## License

Elliot’s original code is available under the [MIT License](LICENSE). Third-party material retains its own terms. The [local font licenses](components/hub/fonts/licenses) cover the bundled typefaces. Fonts installed through npm include their licenses in the corresponding packages.

## Original game resources

- [Mafia voice cue timings](https://github.com/ElliotDrel/Elliots-Games/blob/archive/mafia/docs/voice.md) belong to the bundled recording. Recheck the offsets if you replace it. Roles stay on the device during play and can appear in a completed replay.
- Night Shift’s [design decisions](https://github.com/ElliotDrel/Elliots-Games/blob/archive/night-shift/docs/02-build.md) and [table test checklist](https://github.com/ElliotDrel/Elliots-Games/blob/archive/night-shift/docs/03-testing.md) explain its voting and handoff rules.
- Paircast’s original [local Supabase setup](https://github.com/ElliotDrel/paircast/blob/10fd13d/supabase/README.md) and [two-client Realtime check](https://github.com/ElliotDrel/paircast/blob/10fd13d/scripts/check-supabase.mjs) document the server contract. Use a disposable database for experiments.
- [Manic Minute](games/manic-minute/README.md) documents the timer, sound choices, decks and save compatibility.
