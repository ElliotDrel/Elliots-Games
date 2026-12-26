# Game plan — V1

**The goal is to let a group of friends sit around a table and play a social deduction game using a single phone, without owning the physical game.**

Everything should be optimized for getting people playing quickly, keeping them engaged with each other and eliminating administrative work.

I'm incorporating all our previous decisions and making recommendations for everything we haven't discussed yet.

---

# 1. Design principles

- **One phone.** Passed around when necessary, otherwise sitting in the middle of the table.
- **Zero onboarding friction.** No accounts, installations or internet dependency after initial loading.
- **Minimal screen time.** The entertainment comes from the people.
- **Self-explanatory.** A group of complete beginners should be able to play without someone teaching them.
- **No moderator.** Everyone participates.
- **Fast replay.** Starting another game should take seconds.
- **Forgiving.** Accidental refreshes, double taps and interruptions shouldn't ruin a game.

# 2. Overall user flow

```text
Home
 ├── Play
 │    ├── Select group
 │    ├── Select players and seating order
 │    ├── Configure game
 │    └── Start
 │         ├── Introduction (optional)
 │         ├── Private role distribution
 │         ├── Main game
 │         │    ├── Discussion
 │         │    ├── Team selection
 │         │    ├── Voting
 │         │    ├── Secret actions
 │         │    └── Results
 │         └── Game over
 │              ├── Reveal identities
 │              ├── Review game
 │              └── Play again
 ├── Resume game (if applicable)
 ├── How to play
 ├── Groups & history
 └── Settings
```

# 3. Home screen

Minimal, similar in philosophy to Manic Minute.

```text
┌─────────────────────────────┐
│                          ⚙  │
│                             │
│         GAME LOGO           │
│                             │
│        5–10 players         │
│                             │
│    ┌───────────────────┐    │
│    │       PLAY        │    │
│    └───────────────────┘    │
│                             │
│        How to play          │
│      Groups & history       │
│                             │
└─────────────────────────────┘
```

An unfinished game would make **Resume Game** the primary action.

# 4. Game setup

```text
┌─────────────────────────────┐
│  ←       GAME SETUP      ⚙  │
│                             │
│  Friday Night Crew       ▾  │
│                             │
│  Tap players clockwise      │
│                             │
│  ① Elliot       ② Sarah    │
│  ③ David        ④ Jake     │
│  ⑤ Rachel       ⑥ Josh     │
│    Michael        Emma      │
│                             │
│  + Add player               │
│                             │
│  6 players                  │
│                             │
│  Show instructions    [ON]  │
│  Game settings           ›  │
│                             │
│    ┌───────────────────┐    │
│    │    START GAME     │    │
│    └───────────────────┘    │
└─────────────────────────────┘
```

### Groups

- Automatically create **My Group** on first use.
- Remember the most recently used group.
- Support multiple named groups.
- Create, rename and delete groups.
- Maintain independent rosters, history and statistics.

### Players

- Enter names rapidly using `Enter` to advance.
- Tap existing players clockwise to establish attendance and seating order.
- Drag to correct seating order.
- Remember previous seating for subsequent games.
- Allow temporary guests without requiring permanent group membership.
- Prevent duplicate display names within a game.

### Guided play

As agreed, we'll automatically determine the default using local play history.

| Scenario                        | Instructions     |
| ------------------------------- | ---------------- |
| New device                      | On               |
| Previously completed a game     | Off              |
| New group on an existing device | On               |
| Manual override                 | Always available |

# 5. Teaching the game

Three layers of instruction.

### A. Introduction

A short, swipeable explanation before the game starts.

- What's the objective?
- What are the opposing sides?
- What happens during a round?
- How does each side win?

Aim for under a minute.

### B. Contextual instructions

Explain each mechanic the first time players encounter it. Avoid repeating explanations every round.

### C. Reference guide

A permanently accessible `?` button that opens the relevant instructions without interrupting or resetting the game.

# 6. Private role distribution

This is one of the most important interactions to get right on a shared phone.

```text
┌─────────────────────────────┐
│                             │
│         PASS TO             │
│                             │
│          ELLIOT             │
│                             │
│     Make sure nobody        │
│    can see your screen.     │
│                             │
│    ┌───────────────────┐    │
│    │  HOLD TO REVEAL   │    │
│    └───────────────────┘    │
│                             │
│        Player 1 of 6        │
└─────────────────────────────┘
```

- The phone travels clockwise.
- Each player privately discovers their identity.
- Players receive whatever additional information their role permits.
- Releasing the button immediately conceals the information.
- A neutral handoff screen appears before passing the phone.

Everyone goes through the same interaction, regardless of identity.

We'll also conceal private information when the browser loses focus.

# 7. Core gameplay

I'd develop an original social deduction ruleset around the familiar mechanics we've discussed, with original characters, terminology, balancing and presentation.

The high-level experience would be:

| Phase             | Experience                                    |
| ----------------- | --------------------------------------------- |
| **Leadership**    | The game identifies whose turn it is to lead. |
| **Discussion**    | Everyone argues about who can be trusted.     |
| **Nomination**    | The leader selects participants.              |
| **Decision**      | The table decides who proceeds.               |
| **Secret action** | Selected players privately make decisions.    |
| **Reveal**        | Everyone discovers the collective outcome.    |
| **Progression**   | The board updates and leadership rotates.     |

One gameplay variation I'd prototype is allowing a challenger to propose an alternative lineup before the collective vote. That could create interesting arguments while preventing repeated voting from stalling the game.

I'd keep the rules configurable internally while we playtest and balance them.

# 8. Public voting

**I would avoid passing the phone around for public votes.**

Instead:

1. Display the proposed team.
2. Give everyone time to discuss.
3. Start a synchronized countdown.
4. Everyone votes simultaneously using physical hand gestures.
5. One person records the votes on the phone.
6. The game displays and stores the result.

To minimize administration, the person recording can select whichever voting side has fewer people. Everyone else is automatically assigned the opposite vote.

There should be a confirmation step before locking in the result.

# 9. Secret actions

This is where the phone genuinely replaces the physical cards.

- Pass the phone only to participating players.
- Display a neutral handoff screen before each player.
- Allow each player to submit their private decision.
- Use consistent interaction patterns to avoid revealing identities.
- Conceal each submission immediately.
- Reveal only the collective result once everyone has finished.

No individual secret submission should be accessible through the public history.

# 10. The game board

This is the screen that should remain visible for most of the game.

It should be readable from across the table, with large typography and clear visual distinctions.

```text
┌─────────────────────────────┐
│  ☰                       ?  │
│                             │
│          2  –  1            │
│                             │
│       ●   ●   ●   ○   ○     │
│                             │
│          ROUND 4            │
│                             │
│        SARAH LEADS          │
│                             │
│     Elliot       Sarah      │
│     David        Jake       │
│     Rachel       Josh       │
│                             │
│    ┌───────────────────┐    │
│    │    SELECT TEAM    │    │
│    └───────────────────┘    │
│                             │
│         View history        │
└─────────────────────────────┘
```

The board should always answer:

- Who's winning?
- Whose turn is it?
- What's happening?
- What do we do next?

I'd also support landscape orientation for the shared board if it improves visibility during testing.

# 11. Game history

As agreed, three modes.

| Mode                   | Behavior                                |
| ---------------------- | --------------------------------------- |
| Memory only            | Current board and outcomes              |
| **Optional — Default** | Full public history available on demand |
| Always visible         | Public history permanently displayed    |

History would include:

- Previous leaders.
- Proposed teams.
- Individual public votes.
- Collective outcomes.
- Round-by-round progression.

I'd favor a compact visual matrix so players can identify patterns quickly.

# 12. Game over

Make this a satisfying collective reveal.

- Announce the winning side.
- Reveal everyone's identities.
- Display the complete public timeline.
- Update group statistics.
- Offer an immediate rematch.

Three actions:

**Play again** — Same players, fresh identities.

**Change players** — Return to setup with the existing group.

**Finish** — Return home.

# 13. Groups and statistics

I'd bring over the useful concepts from Manic Minute.

### Group history

- Date and time.
- Participants.
- Winning side.
- Game duration.
- Final outcome.
- Individual identities, disclosed after completion.

### Player statistics

- Games played.
- Games won.
- Win percentage.
- Performance by allegiance.
- Number of times assigned each allegiance.

I'd avoid elaborate rankings and achievements initially.

# 14. Settings

Keep settings out of the way during normal gameplay.

| Setting                      | Proposed default    |
| ---------------------------- | ------------------- |
| Guided play                  | Automatic           |
| Voting history               | Optional            |
| Sound effects                | On                  |
| Haptic feedback              | On, where supported |
| Discussion timer             | Off                 |
| Keep screen awake            | On, where supported |
| Reduced motion               | Follow device       |
| Confirm irreversible actions | On                  |

Also include:

- Backup and restore.
- Manage saved groups.
- Reset preferences.
- Clear saved data with confirmation.

# 15. Reliability

These are things I'd handle from day one.

- Autosave after every confirmed action.
- Resume after refreshing or closing the browser.
- Prevent accidental double submissions.
- Protect against accidental navigation.
- Recover interrupted private handoffs safely.
- Preserve saved games across app updates.
- Support installation to the home screen.
- Support offline gameplay after the initial load.
- Allow JSON export and import of saved data.

# 16. Visual direction

I'd give this game its own identity while retaining the usability principles of Manic Minute.

My preliminary preference:

- An original espionage-inspired visual identity.
- Bold, distinctive typography.
- Strong faction colors.
- High contrast and excellent readability.
- Large, tactile controls.
- Original illustrations for identities.
- Short, satisfying reveal animations.
- Subtle sound effects that enhance suspense.

The game should feel like a premium physical board game that happens to live on a phone.

I'd settle the specific theme and branding separately.

# 17. Technical approach

I'd use a similar foundation to [Manic Minute](https://github.com/ElliotDrel/manic-minute-online).

| Component       | Technology                              |
| --------------- | --------------------------------------- |
| Framework       | Next.js                                 |
| Language        | TypeScript                              |
| Interface       | React and CSS                           |
| Storage         | Local browser storage                   |
| Offline support | PWA                                     |
| Hosting         | Vercel                                  |
| Game logic      | Independent, testable TypeScript engine |
| Backend         | None                                    |
| Database        | None                                    |
| Authentication  | None                                    |
| Analytics       | None                                    |

The game engine should be independent of the interface so we can change the balancing, test different rules and introduce variations later without rebuilding the UI.

# 18. What I would explicitly exclude

- Online multiplayer.
- Multiple connected devices.
- AI players.
- Accounts and authentication.
- Public matchmaking.
- Chat and voice communication.
- Cloud synchronization.
- Monetization.
- Achievements.
- Multiple game variants at launch.
- Unnecessary dependencies.

# 19. Build order

I'd work toward a playable game as quickly as possible.

| Phase                      | Deliverable                                                       |
| -------------------------- | ----------------------------------------------------------------- |
| **1. Foundation**          | Original rules, game engine and automated tests                   |
| **2. First playable game** | Setup, identities, decisions, secret actions, results and rematch |
| **3. Usability**           | Guided play, history, private handoffs and recovery               |
| **4. Persistence**         | Saved groups, statistics, backups and offline support             |
| **5. Polish**              | Visual identity, illustrations, animations, sounds and haptics    |
| **6. Validation**          | Mobile testing, real-world playtesting and refinement             |

**The first milestone is a complete game playable from beginning to end on one phone.** We should reach that before investing heavily in secondary features.

---

# My recommendation

The product direction is sufficiently clear to move forward.

I'd treat everything above as the proposed V1 specification, subject to your comments. You don't need to approve each individual decision. Just flag anything you disagree with, anything I've missed, or anything you'd simplify.

Once we've addressed those, we can move into building.
