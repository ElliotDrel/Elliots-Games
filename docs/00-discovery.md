# Discovery archive

Earlier proposals and audit notes, preserved in order. The later [V1 plan](01-original-plan.md) supersedes earlier suggestions for online play. See the [implementation record](02-build.md) for final choices.

# Resistance Online — Competitive audit

**I'd play [the-resistance-game.com](https://the-resistance-game.com/) first.** It's remarkably close to what I imagined we'd want to build. Free, no accounts, private rooms, mobile-friendly, and playable with bots.

I found several worthwhile alternatives and tested four of them directly in the browser.

## 1. Existing games

| Game                                                     |     Players | What makes it interesting                                  | Verdict                          |
| -------------------------------------------------------- | ----------: | ---------------------------------------------------------- | -------------------------------- |
| [The Resistance](https://the-resistance-game.com/)       |        3–12 | Private rooms, bots, QR invites, voice and text chat       | **Best overall**                 |
| [CSIESheep](https://games.csiesheep.com/the_resistance/) |        5–10 | Solo play, adjustable bot difficulty, automated discussion | **Best for exploring gameplay**  |
| [Resistance Game](https://resistancegame.win/)           |        5–10 | Prison-break theme, four visual styles, immersive lobby    | **Best design inspiration**      |
| [TheSilican](https://thesilican.com/resistance/)         |        5–10 | Simple interface, classic and customizable modes           | Best simplicity reference        |
| [Avalon Online](https://avalon-game.com/)                |        5–10 | Extensive roles, expansions, spectators, history           | Best advanced features           |
| [ProAvalon](https://www.proavalon.com/)                  | Multiplayer | Competitive community, statistics, extensive settings      | Too complicated for our audience |
| [nrebel](https://nrebel.com/)                            |        5–10 | Instant matchmaking and automatic bot filling              | Interesting onboarding           |

The first four were browser-tested. The remaining three were reviewed through their published information.

## 2. What I learned from playing

### [The Resistance](https://the-resistance-game.com/)

This is our primary benchmark.

I successfully:

- Created a private room and joined from a second browser.
- Started a five-player game with four bots.
- Revealed and concealed my secret identity.
- Reloaded the page and recovered my seat.
- Voted on three proposed teams.
- Watched a mission get sabotaged and the score update.

**What I'd borrow:** frictionless onboarding, private information handling, synchronized gameplay and reconnection.

**What I'd improve:** reduce the number of screens, simplify the presentation and make historical voting information easier to reference during an argument.

### [CSIESheep](https://games.csiesheep.com/the_resistance/?play)

This is the one I'd recommend you personally try right now. You don't need friends available.

I played through a seven-player mission with six bots. They proposed teams, expressed suspicion, voted and reacted to the outcome.

**What I'd borrow:** hold-to-reveal identities, visible mission progression, voting history and the ability to learn by playing.

### [Resistance Game](https://resistancegame.win/)

The most interesting creative interpretation I found. It places players aboard a prison transport and offers four distinct visual themes.

**What I'd borrow:** a memorable visual identity and a lobby that already feels like part of the game.

## 3. How I'd approach our version

I'd apply the same product philosophy we used for [Manic Minute](https://manic-minute.elliotdrel.com/).

**Keep the human interaction. Automate the administrative work.**

The fun comes from lying, accusing, defending yourself and figuring out who to trust. The software should create opportunities for those interactions and otherwise stay out of the way.

### The experience

| Stage      | What the software handles                          |
| ---------- | -------------------------------------------------- |
| Lobby      | Create a room, share a link, enter a name          |
| Identity   | Privately distribute hidden roles                  |
| Discussion | Display relevant information while everyone talks  |
| Selection  | Let players nominate participants                  |
| Voting     | Collect private decisions and reveal them together |
| Resolution | Process anonymous actions and update the board     |
| History    | Preserve previous decisions for deduction          |
| Endgame    | Reveal identities, review the game, play again     |

I'd develop an original ruleset around these familiar social-deduction mechanics.

### What I'd prioritize for V1

- Phone-first, portrait orientation.
- One device per player.
- No accounts or downloads.
- Private rooms with short codes and QR invitations.
- A persistent game board.
- Easily accessible voting and outcome history.
- Automatic reconnection.
- One-tap rematches.

### What I'd deliberately leave out

- AI players.
- Built-in voice and text chat.
- Public matchmaking.
- Profiles and leaderboards.
- Multiple expansions.
- Extensive customization.

Friends can talk in person or over Discord. We don't need to solve communication.

## 4. Where we could genuinely improve

I see three opportunities.

**Better deduction tools.** Give everyone a beautifully designed, persistent record of who proposed what, who supported whom and what happened. This is valuable information when people start contradicting themselves.

**Better in-person gameplay.** Design for five to ten friends sitting around a table, each with a phone. Minimize the time spent looking down at a screen.

**Better visual identity.** Give it the same level of personality as Manic Minute, with its own distinctive art direction and satisfying interactions.

## 5. My recommendation

If our only objective is to play Resistance online, **the problem is already solved.** Use [the-resistance-game.com](https://the-resistance-game.com/).

If our objective is to create another genuinely excellent party game that we own, customize and share with friends, I think it's worth building.

Before writing anything, I'd run one game night using the existing sites. Pay attention to every moment someone asks:

- “What am I supposed to do?”
- “Who voted for that last time?”
- “Whose turn is it?”
- “Can someone explain what just happened?”

**Those moments should become our product requirements.**

No code written or projects created. The audit is complete.

---

## That changes the product direction

**We're building a digital replacement for the contents of the box.** The actual game happens around the table.

Exactly the philosophy behind [Manic Minute](https://manic-minute.elliotdrel.com/).

| Physical component                     | Digital replacement          |
| -------------------------------------- | ---------------------------- |
| Identity cards                         | Private role reveal          |
| Closing eyes and identifying teammates | Private teammate information |
| Leader token                           | Automatic turn rotation      |
| Voting cards                           | Simultaneous private voting  |
| Secret action cards                    | Anonymous submissions        |
| Game board and markers                 | Synchronized scoreboard      |
| Rulebook                               | Contextual instructions      |
| Shuffling and dealing                  | Instant setup and rematches  |

## Our guiding principle

**Minimize screen time. Maximize eye contact.**

Ideally, players put their phones down during discussions and only pick them up when they need to take an action.

That means:

- No chat, voice, matchmaking or bots.
- No unnecessary timers rushing conversations.
- No dedicated moderator.
- No accounts or downloads.
- Large, obvious controls.
- Subtle vibration when someone needs to act.
- An optional shared board on a tablet or TV.

## The experience we're aiming for

Someone says, _“Let's play Resistance.”_

One person opens the website. Everyone scans a QR code, enters their name, and they're playing within **30 seconds**.

Nobody needs to own the game, distribute cards, explain setup or manage bookkeeping.

That's the product I'd design around.

---

# The gameplay

I'd think about the game in three layers:

1. **The social game** — lying, accusing, persuading and deducing.
2. **The mechanical game** — hidden identities, team selection, voting and secret actions.
3. **The digital experience** — everything the phones do to facilitate the first two.

The social game is what we're optimizing for.

## 1. Getting started

Everyone is sitting around a table.

- One person creates a room.
- Everyone else scans a QR code and enters their name.
- Players arrange themselves in seating order.
- The host starts the game.

I'd preserve physical seating order because it makes turn rotation intuitive. Everyone knows who's next.

## 2. Discovering your identity

Everyone privately checks their phone to discover their allegiance and any information they're entitled to know.

Once everyone is ready, phones go down.

**This is where the game really begins.**

## 3. The recurring gameplay loop

I'd center our game around five moments.

| Phase          | Around the table                          | On the phone                   |
| -------------- | ----------------------------------------- | ------------------------------ |
| **Discussion** | Argue about who can be trusted            | Reference the board            |
| **Nomination** | A leader proposes a group                 | Select players                 |
| **Vote**       | Make your case and convince others        | Privately cast a vote          |
| **Action**     | Selected players conceal their intentions | Submit a secret decision       |
| **Reveal**     | React, accuse and reassess                | Display the collective outcome |

Each cycle creates new information, giving everyone more evidence to work with.

## 4. The moments that matter

Imagine this exchange.

> **Elliot:** Why are we sending Jake again? The last time he went, we failed.
>
> **Jake:** So did you. And you approved that team.
>
> **Sarah:** Wait, didn't Jake reject the first team but approve the second one?
>
> **Elliot:** Let's check.

That's the experience I want to enable. The accusations, contradictions, alliances and betrayals are the entertainment.

## 5. The endgame

I'd make the final reveal a memorable collective moment.

- Everyone discovers who was on which side.
- The group can review what actually happened.
- Players can see who deceived them and when.
- One tap starts another game with the same group and fresh identities.

The postgame arguments are half the fun.

---

## First gameplay decision — memory vs. evidence

I've added this as our first discussion item.

In the physical game, part of the challenge is remembering who voted for whom. Software gives us the opportunity to change that.

| Option                  | Experience                                                        |
| ----------------------- | ----------------------------------------------------------------- |
| **A. Memory**           | Players must remember previous decisions themselves.              |
| **B. Optional history** | Players can look up previous public decisions whenever they want. |
| **C. Full history**     | Everyone always sees a complete voting and outcome matrix.        |

**I'd lean toward B.** It rewards logical deduction, makes the game more approachable for newcomers and keeps the table conversation central.

However, it also removes the ability to lie about certain past events, which could change the social dynamics significantly.

That's the first thing I'd settle together.

---

## Decision 1 — Game history

How much past information should players be able to look up during a debate?

- **A. Memory only** — Just like playing physically. Remember who voted for whom.
- **B. Optional history** — Tap to see previous teams, votes and outcomes.
- **C. Always visible** — A complete voting history is permanently displayed on the board.

I'd recommend **B**. It encourages deduction without encouraging everyone to stare at their phones.

What do you think?

---

# 1. Can we play with one phone?

**Yes. And I think we should support it.** It makes the game accessible to any group, anywhere, without requiring everyone to pull out their phones.

We could offer two distinct play modes.

|                   | One phone                           | Everyone's phone            |
| ----------------- | ----------------------------------- | --------------------------- |
| Setup             | Enter everyone's names              | Scan QR code                |
| Secret identities | Pass the phone around               | Check privately             |
| Team selection    | Leader uses shared phone            | Leader uses own phone       |
| Public voting     | Simultaneous thumbs up/down         | Digital voting              |
| Secret actions    | Pass phone between selected players | Submit privately            |
| Game board        | Phone in the middle                 | Synchronized across devices |
| Internet          | Can work offline after loading      | Required for online rooms   |

For one-phone mode, we'd need to be particularly thoughtful about privacy. For example, every handoff would show a neutral screen saying **“Pass to Elliot”** before revealing anything sensitive.

The biggest disadvantage is passing the phone around. The biggest advantage is that everyone stays engaged with each other.

I'd support both.

---

# 2. First visit — Home screen

Let's start from the very beginning.

Someone opens the website for the first time. I'd keep it as simple as we did with [Manic Minute](https://manic-minute.elliotdrel.com/).

Here's my initial concept for the screen structure, before we discuss visual design.

```text
┌─────────────────────────────┐
│                          ⚙  │
│                             │
│                             │
│         GAME LOGO           │
│                             │
│        5–10 players         │
│                             │
│                             │
│    ┌───────────────────┐    │
│    │     NEW GAME      │    │
│    └───────────────────┘    │
│                             │
│    ┌───────────────────┐    │
│    │     JOIN GAME     │    │
│    └───────────────────┘    │
│                             │
│        How to play          │
│                             │
└─────────────────────────────┘
```

Tapping **New Game** would then prompt:

```text
┌─────────────────────────────┐
│  ←                          │
│                             │
│    How are you playing?     │
│                             │
│    ┌───────────────────┐    │
│    │         📱        │    │
│    │    ONE PHONE      │    │
│    │   Pass it around  │    │
│    └───────────────────┘    │
│                             │
│    ┌───────────────────┐    │
│    │       📱📱📱      │    │
│    │  MULTIPLE PHONES  │    │
│    │ Everyone connects │    │
│    └───────────────────┘    │
│                             │
└─────────────────────────────┘
```

Anyone joining through a QR code would bypass both screens and go directly to entering their name.

## First decision — Home screen hierarchy

We have two reasonable approaches.

**A. Organize around actions**

- New Game → Choose number of phones
- Join Game
- How to Play

**B. Organize around play modes**

- Play on One Phone
- Host a Game
- Join a Game
- How to Play

I lean toward **B**. It eliminates a screen, immediately communicates that one-phone play is possible, and makes every action accessible in a single tap.

Which do you prefer?

---

# One phone it is

I'd cut the online version entirely. This becomes a much simpler product, very much in the spirit of Manic Minute.

- No accounts
- No backend
- No rooms or QR codes
- No connectivity issues
- Works offline after initial loading
- Everything stored locally

We can spend all our effort on making the physical experience excellent.

# 1. Home screen

That simplifies our home screen considerably.

```text
┌─────────────────────────────┐
│                          ⚙  │
│                             │
│                             │
│         GAME LOGO           │
│                             │
│        5–10 players         │
│        15–30 minutes        │
│                             │
│                             │
│    ┌───────────────────┐    │
│    │       PLAY        │    │
│    └───────────────────┘    │
│                             │
│        How to play          │
│                             │
│                             │
└─────────────────────────────┘
```

That's it. Three controls.

- **Play** — Start a game.
- **How to play** — Learn the game.
- **Settings** — Customize the experience.

If there's an unfinished game, we'd also display **Resume Game**.

# 2. First-time experience

In Manic Minute, we automatically showed the instructions the first time someone tapped Play.

Should we do the same here?

- **A.** Automatically show instructions on first play, with a skip option.
- **B.** Always go straight to player setup. Instructions are accessible separately.
- **C.** Teach people as they play, with contextual instructions at each stage.

I'd lean toward **C**, combined with a standalone How to Play section. Social deduction games are considerably easier to understand when you're actually playing them.

What do you think?

---

# 2. Guided play — Decided

We'll have a single toggle called **Show instructions** during game setup.

| Scenario                           | Default        |
| ---------------------------------- | -------------- |
| First time on this device          | On             |
| Previously played on this device   | Off            |
| Experienced player on a new device | Can toggle off |
| Returning player with new friends  | Can toggle on  |

The preference applies to the current game. We'll remember locally once a game has been completed.

### When enabled

- **Before the game** — A short introduction explaining the objective, opposing sides and how to win.
- **During the game** — Contextual instructions the first time each new mechanic appears.
- **After that** — No repeating instructions for subsequent rounds.

### When disabled

Straight into gameplay. Instructions remain accessible through a `?` button whenever needed.

# 3. Player setup

Here's what I envision immediately after tapping **Play**.

```text
┌─────────────────────────────┐
│  ←       GAME SETUP      ⚙  │
│                             │
│  Players              5/10  │
│  Add players clockwise      │
│                             │
│  ⠿  Elliot               ×  │
│  ⠿  Jake                 ×  │
│  ⠿  Sarah                ×  │
│  ⠿  David                ×  │
│  ⠿  Rachel               ×  │
│                             │
│  + Add player               │
│                             │
│  ─────────────────────────  │
│                             │
│  Show instructions    [ON]  │
│  Playing with new players?  │
│                             │
│    ┌───────────────────┐    │
│    │    START GAME     │    │
│    └───────────────────┘    │
└─────────────────────────────┘
```

I'd have players entered clockwise around the table, with drag-and-drop reordering. This gives us a natural order for passing the phone and rotating leadership.

## Next decision — Remembering players

In Manic Minute, we introduced persistent friend groups. We could do something similar here.

- **A. Start fresh** — Enter everyone's names every game.
- **B. Remember the last table** — Automatically populate the previous players, allowing additions, removals and reordering.
- **C. Saved groups** — Maintain multiple named groups with their own players and game history.

I'd start with **B**. Almost all the convenience of saved groups with considerably less complexity. We could always introduce groups later.

What do you think?

---

# 3. Saved groups — Decided

We'll follow the approach we took with Manic Minute.

Each group will have its own:

- Group name
- Player roster
- Game history
- Locally saved data

I'd also distinguish between **group membership** and **tonight's players**. If Jake isn't there tonight, you simply deselect him. He remains in the group, and his history is preserved.

# 4. Game setup

When you tap **Play**, I'd take you directly to the last group you played with.

```text
┌─────────────────────────────┐
│  ←       GAME SETUP      ⚙  │
│                             │
│  Friday Night Crew       ▾  │
│                             │
│  Players               5/7  │
│  Arrange clockwise          │
│                             │
│  ⠿  ☑  Elliot               │
│  ⠿  ☑  Jake                 │
│  ⠿  ☑  Sarah                │
│  ⠿  ☑  David                │
│  ⠿  ☑  Rachel               │
│     ☐  Josh                 │
│     ☐  Michael              │
│                             │
│  + Add player               │
│                             │
│  Show instructions    [OFF] │
│                             │
│    ┌───────────────────┐    │
│    │    START GAME     │    │
│    └───────────────────┘    │
└─────────────────────────────┘
```

Tapping the group name opens a selector where you can switch, create, rename or manage groups.

## Next decision — First-time setup

When someone opens the game for the very first time, should we:

**A. Automatically create "My Group"**  
Go straight to entering player names. They can rename the group later.

**B. Require a group name**  
Ask them to name their group before adding players.

**C. Ask after the first game**  
Let them play immediately, then ask whether they'd like to save this group.

I'd recommend **A**, which is also consistent with Manic Minute. Zero additional friction, and nothing gets lost.

What do you think?

---

# 4. First-time setup — Decided

We'll automatically create **My Group** on first launch. Players can rename it whenever they want.

# 5. Entering players

I'd make this as fast as possible.

- Automatically focus the name field when the group is empty.
- Pressing `Enter` adds the player and keeps the keyboard open.
- Enter names clockwise, starting with yourself.
- Allow drag-and-drop reordering.
- Automatically calculate the number of players and team distribution.

For returning groups, I'd introduce one small improvement.

## Next decision — Seating order

Since friends are unlikely to sit in exactly the same order every time, we need an efficient way to establish seating order.

**A. Drag and drop**  
Remember the previous seating order and manually rearrange players.

**B. Tap in seating order**  
Display all saved players. Tap each person's name clockwise around the table. This simultaneously establishes attendance and seating order.

**C. Both**  
Tap to establish seating order, then optionally drag to correct mistakes.

I'd recommend **C**. For a returning group of eight people, setup could take as little as eight taps.

What do you think?
