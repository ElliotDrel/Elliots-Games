---
name: add-game
description: Add a playable game to Elliot’s Games and verify its integration.
---

Start with the table. Identify who holds each phone, what stays secret,
how a turn ends and how the group wins. Use sensible defaults for the rest.

Read CONTRIBUTING.md. Run `npm run create-game -- <slug>` for a new game.
Reuse navigation, groups and history. Keep local play independent of a server.
For rooms, send each player only what they can see. Test reconnects and retries.

Play a round and rematch on a narrow screen. Interrupt a private reveal and
check that returning is safe. Verify the directory, share image and offline
behavior. Run `npm run verify-game -- <slug>` and `npm run test:verify`.
Report the checks you ran, any gaps and how a reviewer can play the game.
