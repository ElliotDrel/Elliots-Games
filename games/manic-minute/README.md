# Manic Minute

Talk for a minute while your friends try to catch you slipping up. One phone, no setup.

## Cards

- [`data/cards.json`](data/cards.json) holds the 135 original pairs, each with an `id` and two `topics`.
- [`data/mixed-topics.json`](data/mixed-topics.json) holds 28 single topics. Every shuffle pairs them into 14 new cards.

Keep ids permanent and topics short. Add single topics two at a time so each one is played in every shuffle. New decks put the last 20 cards seen toward the back.

## Saves

Each account and hub group has its own copy of these browser keys:

- `manic-minute:v2`: groups, scores, history and replays, in the format earlier versions read and write. Don't change that format or its card numbers.
- `manic-minute:extras`: the full deck with mixed cards, recent cards and the sound setting.
- `manic-minute:pending`: exists only while both are being replaced. If the save was interrupted, loading goes back to the extras that match.
- `manic-minute:damaged:...`: the original text of a save that could not be read in full, copied before it is replaced. The app has no way to restore these.

Move `v2`, `extras` and `pending` together, or the deck and sound setting are lost.

## Test

```sh
node --import tsx --test tests/manic-minute/state.test.cjs
npx playwright test tests/manic-minute
```

## Credits

[avitaldrel](https://github.com/avitaldrel) built the full-card view, sound presets and smarter deals, and wrote the 28 single topics in [manic-minute-online #3](https://github.com/ElliotDrel/manic-minute-online/pull/3).

Based on the [Manic Minute card game](https://www.amazon.com/SolidRoots-Manic-Minute-Game-Model/dp/B08XG8Q1L3) by Solid Roots. Code and topics are under the [MIT License](LICENSE).
