import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import Demo from "@/components/discovery/demos";
import styles from "@/components/discovery/discovery.module.css";
import Page, { breadcrumbs, Facts } from "@/components/discovery/Page";
import Poster from "@/components/discovery/Poster";
import { stepArt } from "@/components/discovery/StepArt";
import { repository } from "@/components/hub/links";
import { bySlug, type Listing, listings, relatedTo } from "@/lib/discovery/games";
import { guidesFor } from "@/lib/discovery/guides";
import { origin, preview } from "@/lib/preview";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => listings.map(({ slug }) => ({ slug }));
export const viewport: Viewport = { themeColor: "#1b2350" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const game = bySlug((await params).slug);
  if (!game) return {};
  const { slug, name, lead, people } = game;
  return preview(
    `/games/${slug}`,
    `How to play ${name} with friends | Elliot’s Games`,
    `${lead} For ${people}. Try a sample, read the rules and play free.`,
    slug,
  );
}

function structured({ slug, name, lead, min, max, play, faqs }: Listing) {
  return [
    breadcrumbs(["All games", "/games"], [name, `/games/${slug}`]),
    {
      "@type": "VideoGame",
      name,
      description: lead,
      url: `${origin}/games/${slug}`,
      gamePlatform: "Web browser",
      numberOfPlayers: {
        "@type": "QuantitativeValue",
        minValue: min,
        ...(Number.isFinite(max) && { maxValue: max }),
      },
      isAccessibleForFree: true,
      potentialAction: { "@type": "PlayAction", target: origin + play },
    },
    ...(faqs.length
      ? [
          {
            "@type": "FAQPage",
            mainEntity: faqs.map(([question, answer]) => ({
              "@type": "Question",
              name: question,
              acceptedAnswer: { "@type": "Answer", text: answer },
            })),
          },
        ]
      : []),
  ];
}

export default async function GamePage({ params }: Props) {
  const game = bySlug((await params).slug);
  if (!game) notFound();
  const { slug, name, demo, steps, faqs } = game;
  const facts = [
    ["Players", game.people],
    ["Time", game.time],
    ["You need", game.needs],
    ["Connection", game.connection],
  ].filter(([, value]) => value);
  const guides = guidesFor(slug);
  const report = `${repository}/issues/new?title=${encodeURIComponent(`${name}: `)}`;

  return (
    <Page>
      <Facts data={structured(game)} />
      <div data-g={slug}>
        <div className={styles.bill} data-g={slug}>
          <a className={styles.crumb} href="/games">
            All games
          </a>
          <Poster slug={slug} />
          <div className={styles.title}>
            <h1 className={styles.let}>{name}</h1>
            <p>{game.tagline}</p>
            <a className={styles.play} href={game.play}>
              {game.separatePlay ? "Pass one phone" : "Play now"}
            </a>
            {game.separatePlay && (
              <a className={styles.more} href={game.separatePlay}>
                Play on separate phones
              </a>
            )}
          </div>
        </div>
        <section className={styles.band} aria-label="About the game">
          <div>
            <p className={styles.lead}>{game.lead}</p>
            <dl className={styles.facts}>
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        {steps.length > 0 && (
          <section className={`${styles.band} ${styles.tint}`} aria-labelledby="rules">
            <div>
              <h2 id="rules" className={styles.let}>
                How to play
              </h2>
              <ol className={styles.steps}>
                {steps.map(([title, text], i) => (
                  <li key={title}>
                    {stepArt(slug, i)}
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}
        {demo && (
          <section className={`${styles.band} ${styles.deep}`} aria-labelledby="try">
            <div className={styles.try}>
              <div>
                <h2 id="try" className={styles.let}>
                  {demo[0]}
                </h2>
                <p>{demo[1]}</p>
              </div>
              <Demo slug={slug} />
            </div>
          </section>
        )}
        {faqs.length > 0 && (
          <section className={styles.band} aria-labelledby="questions">
            <div className={styles.help}>
              <h2 id="questions" className={styles.let}>
                Questions people ask
              </h2>
              <div className={styles.faqs}>
                {faqs.map(([question, answer]) => (
                  <details key={question}>
                    <summary>{question}</summary>
                    <p>{answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )}
        <section className={`${styles.band} ${styles.tint}`} aria-labelledby="improve">
          <div className={styles.help}>
            <h2 id="improve" className={styles.let}>
              Make it better
            </h2>
            <div>
              <p>
                {name} is open source. Fix a rule, add to it or tell us what went wrong at your
                table. You don’t need to know how to code to make a game of your own.
              </p>
              <div className={styles.links}>
                <a href={`${repository}/tree/main/games/${slug}`}>See the code</a>
                <a href={report}>Suggest a change</a>
                <a href="/create">Create a game</a>
              </div>
              {guides.length > 0 && (
                <>
                  <h3 style={{ marginTop: 24 }}>Find more games like this</h3>
                  <div className={styles.links}>
                    {guides.map(({ path, title }) => (
                      <a key={path} href={path}>
                        {title}
                      </a>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      </div>
      <h2 className={styles.hidden}>Play next</h2>
      <ul className={styles.next}>
        {relatedTo(game).map(([other, why]) => (
          <li key={other.slug}>
            <a href={`/games/${other.slug}`} data-g={other.slug}>
              <Poster slug={other.slug} />
              <span>
                <b className={styles.let}>{other.name}</b>
                {why}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Page>
  );
}
