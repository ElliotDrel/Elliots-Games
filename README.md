# Games

My favorite games to play with friends around a table. This repository is the shared home for Manic Minute, Mafia, Night Shift and Paircast.

## Develop locally

Use Node.js 24 or 26 and npm. Install with `npm ci`. Run `npm run check` for types, lint, tests and a production build. Run `npm run dev` during development. This foundation includes the data layer and database tests. Playable routes arrive with the game ports.

The local games and test suite need no hosted credentials. Database tests run both migrations in an isolated PostgreSQL engine with test identities and a stub for Realtime.

## Connect a Supabase project

The sign-in callback requires the playable hub. Wait for its `/groups` page before enabling hosted sign-in.

Copy `.env.example` to `.env.local` and use your own project. Only the server can use `SUPABASE_SECRET_KEY`. The browser uses the publishable key. Keep local environment files and real player data out of commits.

For an empty project apply both files in [migration order](supabase/migrations). On the existing Paircast project verify the rooms migration is already present and apply only [the additive hub migration](supabase/migrations/20261227000000_games_hub.sql). The original rooms table stores expiring gameplay. Saved groups and completed replays live separately. Configure Google and email links in Supabase Auth, with the app's `/groups` callback including invitation query strings allowed on trusted origins. Finish sign-in in the same browser that started it.

## Storage and privacy

Guests keep results on this browser. Signing in moves all guest groups and completed history on this browser into that account and starts automatic sync. Use separate browser profiles on shared devices. Signing out switches back to a fresh guest library. Each account has a separate local cache. Reconnect to sync pending changes and refresh membership.

Play without a group to keep results personal. Assigning a result shares its full timeline with current and future group members. Joining a live game does not grant access to a saved group. Invitation links last seven days. Removing a member revokes outstanding links. Removal ends server access to shared results, including games the member submitted. Offline copies remain visible until the next successful sync and previously exported copies cannot be recalled. Personal results remain private. Another member must approve a guest profile claim.

## Connect a game

Keep its rules and assets under its own slug. Use [the bridge](lib/hub/bridge.ts) to load the selected roster and record completed matches. Generate a stable UUID per result, retain it for retries, and use a fresh ID for each rematch. Use epoch milliseconds and keep the ordered event list intact. Include only postgame information intended for everyone in the group. Exclude seat tokens, invitation links and device secrets. See the [match types](lib/hub/model.ts) and [storage tests](tests/hub/library.test.ts).
