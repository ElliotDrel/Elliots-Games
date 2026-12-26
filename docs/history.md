# Design history

## Discovery

The Manic Minute reference established the interaction principle of optional help, a short rules walkthrough and one shared phone. The original local project is at C:/Users/2supe/All Coding/Manic-Minute-Online/manic-minute-online. Its Next.js, React, TypeScript and pnpm stack carries over. Its visual conventions do not.

The initial research looked at [Mafia Round](https://mafiaround.com/) for configurable narration, [Wolf Village](https://playwolfvillage.com/) for physical votes and narration, [Mafia Night](https://mafianight.hatethespurs.com/) for hosting, [Pabsetchak](https://pabsetchak.github.io/mafia-night/) for pass-and-play, [Play Werewolf](https://play-werewolf.app/) for dealing and [Cho](https://cho.sh/mini/mafia) for voice. The audit included one lobby and a four-player simulated deal into Night 1, not a complete group test. No third-party game code or artwork was incorporated.

## Earlier proposals and decisions

- The first proposal split Just the Cards, Everyone Plays and Guided Host into releases with personal devices, QR joining, simultaneous private actions, digital ballots and an endgame timeline. The group rejected mixed devices, then removed multiplayer entirely. One shared phone is the product. Stages became discussion topics, all in one release.
- A human host can volunteer or draw a narrator card. This makes the player stepper equal the number of cards. The phone can be set aside after dealing. No player names. A hold replaces the tap-to-flip idea. Strategy moved out of cards into Learn.
- Early decks had Doctors, a first-night kill and a first-night investigation. Discussion counts exposed early eliminations. The first kill became opt-in, Doctor off, Detective on. A proposed warnings-only policy was superseded by a hard two-discussion floor. Two gets a warning, three is the recommendation.
- Leaving a phone centrally for players to reach or passing it every night for decoy actions risked noise and delay. Elliot proposed the first eliminated player becoming the narrator. This removed the need for any private action before the first vote. First-night investigation moved to Night 2 in Auto. Optional runoff replaces mandatory runoff.
- The first eliminated player can either read a one-page script or tap Next to guide spoken cues. All three audio channels start enabled. Human-only first-night settings stay visible when unavailable. No player tracking, no forced voting method and no extra moderator screens.
- Later implementation directions supersede preliminary concepts. Use Astra for engineering, Claude for UI, Sonnet or Terra for simplicity and playthrough checks, one Opus review before handoff. Fable is reserved for unresolved engineering questions.

## Visual and implementation notes

Claude frontend-design direction. A midnight theatre poster replaces a generic dashboard. Ink #101426, gold #efc581, warm ivory, rose and dusty blue. Bodoni Moda carries the title and DM Sans keeps instructions legible. One tall cover scene, a compact control column and private framed character portraits.

    Home                  Deal                  Night
    [noir cover]          Player 3 of 10        [spoken line]
       MAFIA              [face down]           private reminder
       Play               hold to reveal        [Next]
    rules learn sound     [Next player]         repeat pause

A single centered column keeps the handoff predictable. Controls take precedence over art during setup and play. Local state owns deck order and current progress. Face visibility is ephemeral. A generated service worker precaches the production shell, fonts, art and voice. Rules and scripts stay separate from presentation.

## Implementation and local review

- Astra built the game rules, audio, browser storage, offline support and automated checks. Claude handled the screens, original SVG portraits, cover and help. The recorded prompts use a local Windows voice with numbered calls through 50. The player control supports 5–50 cards, subject to the balance floor.
- Sonnet and Terra played Auto and Human routes. Early checks caught overflow on compact screens, confusing narrator instructions, a timer reset, a pause lost on navigation and a double-tap that could skip the handoff. The game now saves the setup and pause state, protects the first handoff tap, accepts a typed head count and allows correcting the winner.
- Opus flagged four release issues. The short-screen layout now reserves space for the next-player button. Returning from a vote preserves time without replaying dawn. Repeat waits for audio to resume. A hidden last Mafia must announce the Town win.
- The local production checks cover 4,784 deck scenarios, both first-night actions, voice recovery, hidden cards after touch cancellation, tab blur and reload, a 16-card advanced game and an offline default game through rematch. The production cache includes all portraits and spoken prompts. These are browser and simulation checks. They do not establish audibility in a crowded room, real-device behavior or competitive balance.

## 2026-12-26 · Table feedback

- Put the player number on both sides of the card. Start over from home, dealing or play. Reopening a deal requires a tap to resume. Expire it after 24 hours without game progress. Older undated games have one day from first load after upgrading.
- Put Civilian, Mafia, Detective and Doctor on setup in that order. The head count suggests roles. Editing Civilian changes the total directly. More roles opens advanced roles and house rules. Each info button supports hover, keyboard and tap.
- Suggest a Detective from seven active seats, excluding a narrator. With one Mafia and a peaceful first night, the baseline is `ceil((players - 2) / 2)` discussions if Town always misses. Five and six give two, seven gives three. This is a default the table can override.
- Number duplicate Doctors and Detectives before a Fisher–Yates shuffle. Draw each index with Web Crypto, rejecting the incomplete range. Across all 120 possible five-card orders each distinct card occupies each seat 24 times. Previously the earliest Doctor always received number one.
- Use one [Sound recording](voice.md) for preview and gameplay. Players control volume on the device. A human narrator can switch between reading and playback at the current cue. Show completed rounds beside the estimate.
- Pre-render the [nine routes](../src/paths.ts) and include them in the offline cache. Never put card details or player numbers in the URL.
