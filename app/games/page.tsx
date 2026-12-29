import type { Viewport } from "next";
import Directory from "@/components/discovery/Directory";
import styles from "@/components/discovery/discovery.module.css";
import Page, { Actions, Facts, GuideLinks, gameList } from "@/components/discovery/Page";
import Poster from "@/components/discovery/Poster";
import { listings } from "@/lib/discovery/games";
import { preview } from "@/lib/preview";

export const metadata = preview(
  "/games",
  "Party games to play in person | Elliot’s Games",
  "Find a free party game for your group. Filter by players, time, phones, equipment, category and internet, then play in your browser.",
);
export const viewport: Viewport = { themeColor: "#1b2350" };

export default function Games() {
  const posters = Object.fromEntries(
    listings.map((game) => [
      game.slug,
      <>
        <Poster slug={game.slug} />
        <div className={styles.info}>
          <h2 className={styles.let}>{game.name}</h2>
          <p>
            {game.tagline} {game.people}.
          </p>
          <Actions game={game} />
        </div>
      </>,
    ]),
  );
  return (
    <Page>
      <Facts data={[gameList(listings)]} />
      <Directory games={listings} posters={posters} />
      <GuideLinks title="Find one another way" />
    </Page>
  );
}
