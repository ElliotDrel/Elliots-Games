import GitHub from "@/components/hub/GitHub";
import { ideaLink, repository } from "@/components/hub/links";
import styles from "./make-your-own.module.css";

/** A box with nothing printed on it yet. */
export default function MakeYourOwn() {
  return (
    <section className={styles.make} aria-labelledby="make">
      <div className={styles.lid}>
        <h2 id="make">Make your own game</h2>
        <p>
          Elliot’s games is free and open source. Anyone can add a game, improve one that’s here or
          suggest an idea. You don’t need to know how to code.
        </p>
        <div className={styles.links}>
          <a className={styles.create} href="/create">
            Create a game
          </a>
          <a href={ideaLink}>Suggest an idea</a>
          <a href={repository}>
            <GitHub />
            View on GitHub
          </a>
        </div>
      </div>
    </section>
  );
}
