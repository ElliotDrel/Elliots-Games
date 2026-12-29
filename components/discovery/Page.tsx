import type { ReactNode } from "react";
import { repository } from "@/components/hub/links";
import { Top } from "@/components/hub/Shell";
import type { Listing } from "@/lib/discovery/games";
import { guideGroups, guides } from "@/lib/discovery/guides";
import { origin } from "@/lib/preview";
import styles from "./discovery.module.css";

/** Describes the page to search engines. */
export function Facts({ data }: { data: object[] }) {
  const graph = JSON.stringify({ "@context": "https://schema.org", "@graph": data });
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: Our own copy as JSON, with < escaped so it can’t close the tag.
      dangerouslySetInnerHTML={{ __html: graph.replace(/</g, "\\u003c") }}
    />
  );
}
export function breadcrumbs(...trail: (readonly [name: string, path: string])[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: new URL(path, origin).href,
    })),
  };
}
export function gameList(games: readonly Listing[]) {
  return {
    "@type": "ItemList",
    itemListElement: games.map(({ name, slug }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      url: `${origin}/games/${slug}`,
    })),
  };
}

export function Actions({ game, separate }: { game: Listing; separate?: boolean }) {
  return (
    <div className={styles.acts}>
      <a
        className={styles.play}
        href={separate && game.separatePlay ? game.separatePlay : game.play}
        aria-label={`Play ${game.name}`}
      >
        Play
      </a>
      <a className={styles.more} href={`/games/${game.slug}`}>
        Learn more<span className={styles.hidden}>&nbsp;about {game.name}</span>
      </a>
    </div>
  );
}

/** Links to every guide, grouped by the question they answer. */
export function GuideLinks({ title, current }: { title: string; current?: string }) {
  return (
    <section className={styles.band} aria-labelledby="find">
      <div>
        <h2 id="find">{title}</h2>
        <div className={styles.guides}>
          {guideGroups.map((group) => (
            <div key={group}>
              <h3>{group}</h3>
              <ul>
                {guides
                  .filter((guide) => guide.group === group)
                  .map(({ path, label }) => (
                    <li key={path}>
                      <a href={path} aria-current={path === current ? "page" : undefined}>
                        {label}
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Page({ children }: { children: ReactNode }) {
  return (
    <div className={`hub ${styles.wall}`}>
      <Top view="games" />
      <main>{children}</main>
      <footer className={styles.foot}>
        <a href="/games">All games</a>
        <a href="/create">Create a game</a>
        <a href={repository}>Open source on GitHub</a>
        <a href="/privacy">Privacy</a>
      </footer>
    </div>
  );
}
