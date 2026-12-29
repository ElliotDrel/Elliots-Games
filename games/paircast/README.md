# Paircast

Rules live in [`lib/game.ts`](lib/game.ts). The [room API](../../app/api/room/route.ts) runs them, so phones only send actions.

## Tell the room if I wander off

Players can agree to have the room told when Paircast leaves their screen. It is off by default. Each person turns it on for themselves, and nobody else can do it for them. They can turn it off at any time.

A phone reports itself only when all of this is true:

- Its player agreed and is an operator or guesser. Watchers, room screens and pass-around devices never report.
- Clues or guesses are open. The lobby, introduction, results and finished games don't count.
- The browser said the page was hidden, and it stayed hidden for at least 8 seconds.
- The page left the screen during the same turn, no more than 5 minutes ago.
- The phone was online and holding a screen wake lock, so its idle timer didn't cause it.
- The same seat isn't visible in another tab.

The server never treats silence as leaving. A lost connection, closed tab, reload or dead battery produces no note. A report that fails to send is dropped.

### What is stored

The room keeps the IDs of seats that agreed and, for each current note, a seat ID and time. The server stops showing a note after 10 seconds. The next change to the room erases it, so one can remain in the room record until then. Notes and agreements never enter the game log, history or replay. The room's own expiry covers whatever is left.

### What it can't know

- **Why the page left.** Browsers report an app switch, a full-screen call and a manually locked phone the same way. The note says the screen wandered off and makes no claim about the person.
- **Some distractions.** Split screen, a notification shade or a second device may leave the page visible.
- **Suspended pages.** Phones, especially iPhones, often pause a hidden page. The note then appears when the player returns, if the turn is still open.
- **Unsupported browsers.** With no wake lock, including on plain `http` or when a low battery blocks it, nothing is reported.
- **Covered windows.** A desktop browser may report a fully covered window as hidden.
- **Slow second tabs.** If the same seat takes more than 8 seconds to open in another tab, the first tab may report.
- **Honesty.** The phone reports on itself, so a modified client can stay silent. Notes never affect the score.
