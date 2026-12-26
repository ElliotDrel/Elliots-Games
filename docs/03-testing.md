# Night Shift playtest record

## Local release checks

On Windows, use Node.js 24 and pnpm 12. Run `pnpm test`, then `pnpm check`. Start the production server with `pnpm start -H 127.0.0.1 -p 3269`. Use a fresh browser profile and fictitious names for the checks below. Never clear a real group's history to run a test.

- All 19 automated tests passed. The engine suite plays through both winners with 5, 6, 7, 8, 9 and 10 seats, restoring the game after each move. It checks illegal moves, early sweeps, leadership rotation, simultaneous thefts, save consistency and duplicate scoring. The storage tests distinguish missing, unavailable and damaged saves.
- ESLint, Biome, Knip, type checking, production compilation and offline asset generation passed.
- Browser playtests used local production builds and Chromium with mobile dimensions and emulated touch. The browser checks are a manual regression guide. Only the engine and storage suites run under `pnpm test`.

## What we exercised during development

| Area | Checks |
| --- | --- |
| Home and setup | First visit, rules, guided and returning groups, named groups, regulars, guests, duplicate names, full table, reseating, drag and move buttons, back navigation and draft recovery. |
| Private screens | Cover, reveal, release, quick taps, interrupted holds, focus loss, reload, thief partners, Guard restrictions, alternative card positions, sealing and public results. |
| Public turns | Crew choice, single substitution, vote countdown, zero minority votes, ties, vote correction, both winning crews, rotation, score, identity reveal, replay, change players and finish. |
| Settings | All 15 history and timer combinations. Pause, resume, restart, expiry, leaving and returning to the timer, feedback toggles, reduced motion and restoring defaults. |
| Records | Group separation, roster edits, completed results, statistics, JSON export and import, invalid backup rejection, confirmations, blocked storage, competing tabs and damaged-save recovery. |
| Offline | Wait for the ready message, disable the network, reload, resume a private handoff, complete a game and verify the result persists. |
| Layout | Narrow portrait and short landscape screens, including 320 × 568 and 740 × 340. Check the seat map with ten long names and the role title while holding. |

## Issues addressed

The first seat map collapsed on mobile. It now keeps its circular layout, and pressing a seat no longer shifts it. Renaming a player preserves their seat. A draft survives a refresh in the same tab. Setup navigation, timer continuity, keyboard dismissal and backup feedback were also corrected.

A damaged save can be downloaded independently of a confirmed reset. A second tab changing the save blocks an outdated write. The app warns when it cannot save. Short landscape screens keep the role title in view. Handoffs now explain when to pass the phone. The voting screen identifies the smaller side and disables excess selections.

## Independent controls review

On the build immediately before the last touch and wording changes, Terra finished two five-round games without browser errors. The controls suite passed 67 checks. Two further checks passed after correcting test assumptions about Escape and the seat boundary. Reloading a finished game, reviewing the result, finishing, downloading a damaged save and confirming a fresh start all worked. The review found no remaining issues in the controls tested.

## Retest on `36551aa`

On a fresh production build, six-, eight- and nine-player games finished offline with Guard wins. These exercised Optional, Visible and Memory history, keyboard role reveals, Finish and Change players. The six-player result appeared in group history. Returning to setup after a win switched guidance off. Separate checks passed for assisted double activation and automatic concealment, offline handoff recovery, conflicting tabs, damaged-save download and reset, blocked storage, guest-name collisions, preserving a renamed player's seat and clearing setup drafts.

### Final touch review

Sonnet played a ten-player game through four galleries to a Guards win in a fresh 390 × 740 Chromium touch session. There were no console errors, page errors or remaining defects in the tested flows. All ten handoffs, nomination and voting limits, a 5–5 tie, a corrected vote, zero votes, both card choices, reload, history, timer and the end-of-game controls passed. The reviewer found the revised prompts clear.

Sliding off in any direction cancelled the hold, even after returning to the button. Small finger movements still allowed a deliberate hold. Short taps, touch cancellation, simulated focus loss before and after the hold threshold, focus loss immediately after release and a hidden page all left the card covered.

## Physical playtest still needed

Run a real table with beginners and a second game with the same group. Check whether anyone sees a private choice, whether both factions have a fair chance, whether the board reads clearly from across the table and whether recording a minority vote interrupts discussion. Vary the group size before changing the rules.

On an iPhone and Android phone, test home-screen installation over HTTPS, app switching and lock-screen previews, offline relaunch, export and restore, long presses, screen readers, vibration, sound and screen wake. Emulation and mocked device APIs cannot establish how those behave on hardware.
