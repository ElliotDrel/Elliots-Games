import assert from "node:assert/strict";
import test from "node:test";
import sitemap from "@/app/sitemap";
import { catalog } from "@/components/home/games";
import { impostorCount } from "@/games/impostor/engine";
import { defaults, update } from "@/games/mafia/game";
import { crewSize, thiefCount } from "@/games/night-shift/engine";
import { matches, noFilters } from "@/lib/discovery/filter";
import { bySlug, listing, listingFrom, listings, relatedTo } from "@/lib/discovery/games";
import { guideAt, guides } from "@/lib/discovery/guides";
import { guideMetadata } from "@/lib/discovery/metadata";

test("every game in the homepage catalog gets a page", () => {
  assert.deepEqual(
    listings.map(({ slug }) => slug),
    catalog.map(({ game }) => game),
  );
  for (const game of listings) {
    assert(relatedTo(game).length > 0, `${game.slug} suggests nothing next`);
    for (const [slug] of game.related) assert(bySlug(slug), `${game.slug} links to ${slug}`);
  }
});

test("a new game works with nothing but a catalog entry", () => {
  const game = listingFrom(
    {
      game: "starter",
      name: "Starter",
      tagline: "Press the button.",
      people: "2 people",
      needs: "One phone.",
      min: 2,
      max: 2,
      phones: 1,
    },
    "/starter",
  );
  assert(matches(game, { ...noFilters, players: 2, phones: "one", net: "offline", time: 5 }));
  assert.equal(game.lead, "Press the button.");
  assert.deepEqual([game.steps, game.faqs, game.demo], [[], [], null]);
  assert.equal(relatedTo(game).length, 2);
});

test("guides only recommend games that fit", () => {
  const checks = {
    "/games/for/one-phone": { phones: "one" },
    "/games/for/own-phones": { phones: "several" },
    "/games/for/no-internet": { net: "offline" },
  } as const;
  for (const guide of guides) {
    const filters = {
      ...noFilters,
      players: guide.players ?? null,
      ...checks[guide.path as keyof typeof checks],
    };
    for (const [slug] of guide.picks)
      assert(matches(listing(slug), filters), `${slug} doesn’t fit ${guide.path}`);
    assert.equal(new Set(guide.picks.map(([slug]) => slug)).size, guide.picks.length);
    if (guide.compare) assert.equal(guide.compare.ours, listing(guide.picks[0][0]).name);
  }
});

test("each guide says something of its own", () => {
  const copy = guides.flatMap(({ title, description, intro, picks, tips }) => [
    title,
    description,
    intro,
    ...picks.map(([, why]) => why),
    ...tips.items.map(([, text]) => text),
  ]);
  assert.equal(new Set(copy).size, copy.length);
  for (const { title, description } of guides) {
    assert(title.length <= 60, title);
    assert(description.length <= 160, description);
  }
});

test("numbers in the guides match the games", () => {
  assert.deepEqual([5, 6, 8].map(thiefCount), [2, 2, 3]);
  assert.deepEqual([5, 6, 8].map(crewSize), [2, 2, 3]);
  assert.deepEqual(
    [4, 5, 6, 7, 8].map((n) => impostorCount(n, null)),
    [1, 1, 1, 2, 2],
  );
  const mafia = (players: number) => update(defaults, { players }).counts;
  assert.deepEqual(
    [5, 6, 8, 11, 12, 15, 20, 30].map((n) => mafia(n).Mafia),
    [1, 1, 1, 3, 3, 5, 6, 10],
  );
  assert.deepEqual(
    [6, 7, 8].map((n) => mafia(n).Detective),
    [0, 1, 1],
  );
  assert.equal(mafia(8).Civilian, 6);
});

test("the sitemap lists every page once, and routes exist for them", () => {
  const paths = sitemap().map(({ url }) => new URL(url).pathname);
  assert.equal(new Set(paths).size, paths.length);
  for (const path of ["/", "/games", "/create", "/mafia/home", "/games/impostor"])
    assert(paths.includes(path), path);
  for (const { path } of guides) assert(paths.includes(path), path);
  // The route modules import poster assets. Next loads the artwork at build time.
  require.extensions[".css"] = require.extensions[".svg"] = () => {};
  for (const kind of ["for", "like"]) {
    const { generateStaticParams } = require(`../../app/games/${kind}/[topic]/page.tsx`);
    const prefix = `/games/${kind}/`;
    const generated = generateStaticParams().map(({ topic }: { topic: string }) => prefix + topic);
    assert.deepEqual(generated.sort(), paths.filter((path) => path.startsWith(prefix)).sort());
  }
});

test("guides preview under their own address", () => {
  const path = "/games/like/codenames";
  assert.equal(guideMetadata(path).alternates?.canonical, `https://games.elliotdrel.com${path}`);
  assert.equal(guideAt("/games/like/nothing"), undefined);
  assert.deepEqual(guideMetadata("/games/like/nothing"), {});
});
