import { listing } from "@/lib/discovery/games";
import type { Guide } from "@/lib/discovery/guides";
import styles from "./discovery.module.css";
import Page, { Actions, breadcrumbs, Facts, GuideLinks, gameList } from "./Page";
import Poster from "./Poster";

export default function GuidePage({ guide }: { guide: Guide }) {
  const { path, title, intro, picks, compare, tips } = guide;
  const games = picks.map(([slug]) => listing(slug));
  return (
    <Page>
      <Facts data={[breadcrumbs(["All games", "/games"], [title, path]), gameList(games)]} />
      <div className={styles.top}>
        <a className={styles.crumb} href="/games" style={{ paddingLeft: 0 }}>
          All games
        </a>
        <h1>{title}</h1>
        <p>{intro}</p>
      </div>
      <ol className={styles.picks}>
        {picks.map(([slug, why], i) => {
          const game = games[i];
          return (
            <li key={slug} data-g={slug}>
              <Poster slug={slug} />
              <div className={styles.info}>
                <h2 className={styles.let}>{game.name}</h2>
                <p className={styles.why}>{why}</p>
                <p>
                  {game.people}. {game.needs}.
                </p>
                <Actions game={game} separate={path === "/games/for/own-phones"} />
              </div>
            </li>
          );
        })}
      </ol>
      {compare && (
        <section className={`${styles.band} ${styles.tint}`} aria-labelledby="compare">
          <div>
            <h2 id="compare">
              {compare.other} and {compare.ours}
            </h2>
            {/* biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need focus here to scroll a wide table. */}
            <section className={styles.scroll} tabIndex={0} aria-label="Comparison">
              <table className={styles.compare}>
                <thead>
                  <tr>
                    <td />
                    <th scope="col">{compare.other}</th>
                    <th scope="col">{compare.ours}</th>
                  </tr>
                </thead>
                <tbody>
                  {compare.rows.map(([topic, other, ours]) => (
                    <tr key={topic}>
                      <th scope="row">{topic}</th>
                      <td>{other}</td>
                      <td>{ours}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </section>
      )}
      <section className={`${styles.band} ${compare ? "" : styles.tint}`} aria-labelledby="tips">
        <div>
          <h2 id="tips">{tips.heading}</h2>
          <ul className={styles.tips}>
            {tips.items.map(([name, text]) => (
              <li key={name}>
                <h3>{name}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <GuideLinks title="Look for something else" current={path} />
    </Page>
  );
}
