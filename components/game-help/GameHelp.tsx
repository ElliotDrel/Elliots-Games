import type { ReactNode } from "react";
import { type HelpGame, help } from "./content";
import "@/components/hub/fonts.css";
import styles from "./help.module.css";

/** Goes below a game's home screen. `rules` replaces the steps when a game brings its own text. */
export function GameHelp({ game, rules }: { game: HelpGame; rules?: ReactNode }) {
	const { title, players, equipment, lead, steps, faqs } = help[game];
	return (
		<section className={styles.help} data-game={game} aria-labelledby="game-help">
			<div className={styles.inner}>
				<header className={styles.head}>
					<h2 id="game-help">{title}</h2>
					<dl className={styles.facts}>
						<div>
							<dt>Players</dt>
							<dd>{players}</dd>
						</div>
						<div>
							<dt>You need</dt>
							<dd>{equipment}</dd>
						</div>
					</dl>
				</header>
				{rules && <div className={styles.rules}>{rules}</div>}
				{lead && <p className={styles.lead}>{lead}</p>}
				{steps && (
					<ol className={styles.steps}>
						{steps.map(([name, text]) => (
							<li key={name}>
								<h3>{name}</h3>
								<p>{text}</p>
							</li>
						))}
					</ol>
				)}
				<div className={styles.faqs}>
					<h2>Questions people ask</h2>
					{faqs.map(([question, answer]) => (
						<details key={question}>
							<summary>{question}</summary>
							<p>{answer}</p>
						</details>
					))}
				</div>
				<p className={styles.source}>
					This site is open source. <a href="https://github.com/ElliotDrel/Elliots-Games">See the code on GitHub</a>.
				</p>
			</div>
		</section>
	);
}
