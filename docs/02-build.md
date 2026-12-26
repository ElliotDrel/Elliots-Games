# Night Shift implementation record

December 26, 2026 · first local build

[Discovery and alternative designs](00-discovery.md) and the [original proposal](01-original-plan.md) preserve the earlier planning discussion. This record describes the choices made when the build began. The archived proposal includes ideas that changed during development.

## Agreed constraints

- One shared phone at a real table. No remote rooms, account, backend, trackers or external game assets.
- Use Manic Minute’s Next.js, React, TypeScript, CSS and pnpm setup. Give the game its own visual identity.
- Create My Group without a prompt. Retain named groups, rosters, previous tables and completed games locally.
- Teach the game up front and at the first relevant step. Offer the switch before the introduction, initially on for a group with no finished game. Never force a returning table through it.
- Default to optional public history. Offer memory and visible modes. Keep private screens private in every mode.
- Work on local main. Do not publish. Use Claude for interface work, Astra for logic, Sonnet and Terra for simplicity and testing, Fable for senior engineering questions and Opus for final review.

## Implementation choices

**One original game.** The working title is Night Shift. A museum at night gives the roles, gallery score and private artwork a shared theme. Hand-drawn SVG lettering and illustration replace remote fonts and asset downloads. The home poster uses midnight blue, brass and vermilion. The table uses high-contrast ivory, a navy handoff screen and a five-arch scoreboard.

**A decision every gallery.** A random first lead nominates Crew A. The next person clockwise must substitute exactly one seat for Crew B. This pins the debate to a single difference and prevents repeated rejections. Everyone shows one hand for A or two for B. Record the smaller side and infer the remainder. Ties go to A. Check the result before passing the phone. Lead rotates one seat clockwise.

**Initial balance.** Five or six people play with two thieves and two crew members. Seven play with two thieves and three crew members. Eight to ten play with three thieves and three crew members. Each Guard protects. A Thief can blend in or steal. Any theft takes the gallery, otherwise the Guards score. The first side to three wins. This is a starting balance for in-person testing.

**Physical privacy.** The device identifies the recipient before a private screen opens. Conceal on interruption. Do not give different sound or vibration feedback for different allegiances. Do not retain individual cards in the public timeline. The device owner can inspect saves. Trust the group with the shared phone and do not inspect backups during play.

**Local data.** One versioned save contains groups, the current group ID, settings and at most one active game. The active group cannot change mid-game. Case-insensitive player names connect a group's results. Guests appear in results without joining the permanent roster. Editing a regular's name updates their history. Changing groups leaves earlier records with their owner. A new game snapshots history mode. Guided play is selectable each time.

**Recovery.** Save confirmed moves immediately. In-progress choices can be made again after interruption. A reload starts at Home with Resume game, preserving the next seat and returning to a neutral handoff. Save the final result exactly once with the identity reveal. A rematch uses the same seats, fresh roles and a new lead. Before changing version 1, add an explicit migration and test real saves from earlier versions.

**Offline.** The production build makes a worker with a per-build cache. Install all required local files together. Wait for earlier clients to close before activating an update. Keep user data separate from the app cache. Test in a clean profile, then reload without network access.

## Simplifications from the proposal

- The introduction fits on one page. The first round teaches each step, and help stays available during the game.
- The public record uses a chronological list with both crews and their voters. This keeps names readable on a phone. Memory mode still shows the final recap after the game.
- Destructive actions always ask for confirmation. A group owns its history, with no editor for individual results.
- The local build uses pnpm 12.30.1, Next.js 16.5.0, React 19.3.1 and TypeScript. It has no deployment configuration or Git remote. The local test address works on the host computer only.

## Verification plan

1. Test both winning sides for every table size, malformed imports, illegal moves, wraparound leadership, reload and duplicate completion.
2. Exercise setup, guests, group and player changes, accessibility alternatives to dragging, instructions, settings, backups, confirmations and recovery.
3. Run browser games through both private handoffs, both crews, voting and correction, thefts, score, reveal, history, replay and exit. Check narrow screens and landscape.
4. Repeat the failing cases after changes. Verify the production build, local branch, clean tree and absence of remotes.
5. In a physical group, observe whether players can read the score across the table, whether handoffs reveal information and whether either faction wins too easily. Browser emulation cannot answer those questions.
