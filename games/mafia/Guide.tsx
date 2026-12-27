/* eslint-disable @next/next/no-img-element -- static local SVGs */

import type { ReactNode } from "react";
import { type Role, roles } from "./game";
import "./guide.css";

type Seat = "" | "red" | "out" | "phone";

const listed = [...new Set<Role>(["Civilian", "Mafia", ...(Object.keys(roles) as Role[])])];

const spots = Array.from({ length: 8 }, (_, i) => {
	const angle = (i * Math.PI) / 4 - Math.PI / 2;
	return { id: i, x: Math.round(50 + 36 * Math.cos(angle)), y: Math.round(50 + 36 * Math.sin(angle)) };
});

// The table seen from above: the same eight seats tell each part of the game.
function Table({
	seats = {},
	point,
	night,
	label,
}: {
	seats?: Record<number, Seat>;
	point?: number;
	night?: boolean;
	label: string;
}) {
	return (
		<svg className={night ? "guide-table night" : "guide-table"} viewBox="0 0 100 100" role="img" aria-label={label}>
			<circle className="felt" cx="50" cy="50" r="23" />
			{night && <path className="moon" d="M54 39a12 12 0 1 0 8 19 10 10 0 0 1-8-19Z" />}
			{point !== undefined &&
				spots
					.filter((spot) => spot.id !== point)
					.map((spot) => (
						<line
							key={spot.id}
							x1={spot.x}
							y1={spot.y}
							x2={spot.x + (spots[point].x - spot.x) * 0.55}
							y2={spot.y + (spots[point].y - spot.y) * 0.55}
						/>
					))}
			{spots.map((spot) => {
				const seat = seats[spot.id] ?? "";
				return (
					<g key={spot.id} transform={`translate(${spot.x} ${spot.y})`}>
						<circle className={`seat ${seat}`} r="8" />
						{seat === "phone" && <rect className="phone" x="-3" y="-5" width="6" height="10" rx="1.5" />}
						{seat === "out" && <path className="cross" d="M-3-3 3 3M3-3-3 3" />}
					</g>
				);
			})}
		</svg>
	);
}

function Step({ art, title, children }: { art: ReactNode; title: string; children: ReactNode }) {
	return (
		<li>
			{art}
			<div>
				<h3>{title}</h3>
				{children}
			</div>
		</li>
	);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<details>
			<summary>{title}</summary>
			{children}
		</details>
	);
}

export function How() {
	return (
		<div className="guide">
			<p className="guide-lead">
				A few players are secretly Mafia. Everyone else is trying to find them. One phone, one table, and a lot of
				straight faces.
			</p>

			<ol className="guide-steps">
				<Step title="Take your secret role" art={<Table seats={{ 0: "phone" }} label="One player holds the phone" />}>
					<p>
						Pass the phone around. Hold to see your card and let go to hide it. Tap Next Player, then pass the phone.
					</p>
				</Step>
				<Step
					title="The first night"
					art={<Table night seats={{ 2: "red", 5: "red" }} label="Two Mafia are awake at night" />}
				>
					<p>
						In Auto, put the phone in the middle with the volume up and follow its voice. A Human narrator runs the game
						from the start. The Mafia find each other. Nobody is attacked unless first-night kill is on.
					</p>
				</Step>
				<Step title="Talk it out" art={<Table label="Everyone is awake around the table" />}>
					<p>Open your eyes and discuss. Accuse, defend, bluff. Never show your card.</p>
				</Step>
				<Step title="Point to vote" art={<Table point={2} label="Everyone points at one player" />}>
					<p>Count to three, then everyone points at once. The player with the most fingers is voted out.</p>
					<p>
						On a tie, we suggest a runoff: the tied players each speak once more, then everyone votes between them only.
					</p>
				</Step>
				<Step
					title="In Auto, first out hosts"
					art={<Table seats={{ 2: "phone" }} label="The eliminated player takes the phone" />}
				>
					<p>
						In Auto, the first vote must eliminate someone. That player narrates the rest of the game without giving
						hints.
					</p>
					<p>They can read a one-page script aloud, or keep the phone’s voice and tap Next.</p>
				</Step>
				<Step
					title="Night and day repeat"
					art={<Table night seats={{ 2: "out", 4: "red" }} label="The game continues with one player out" />}
				>
					<p>Night attacks happen from now on. Announce the results at dawn, discuss and vote until a side wins.</p>
					<p>If roles stay hidden, anyone out privately tells the narrator their role.</p>
				</Step>
			</ol>

			<h2>At night</h2>
			<p>Roles wake one at a time, in this order, then close their eyes. Only roles in your game are called.</p>
			<dl className="guide-night">
				<dt>Mafia</dt>
				<dd>Agree on one victim and point. The Godfather also raises a thumb.</dd>
				<dt>Detective</dt>
				<dd>Points at one player. The narrator gives a thumbs up for Mafia or a thumbs down if not.</dd>
				<dt>Doctor</dt>
				<dd>Points at one player to protect from every attack tonight.</dd>
				<dt>Bodyguard</dt>
				<dd>Points at another player to guard.</dd>
				<dt>Vigilante</dt>
				<dd>Shoots one player or passes. Only one shot per game.</dd>
			</dl>

			<h2>Who wins</h2>
			<dl className="guide-wins">
				<dt>Town</dt>
				<dd>Every Mafia member, Godfather included, is out.</dd>
				<dt>Mafia</dt>
				<dd>Living Mafia equal or outnumber all other living players.</dd>
				<dt>Jester</dt>
				<dd>The Jester is voted out. The game ends right there.</dd>
			</dl>

			<h2>The roles</h2>
			<ul className="guide-roles">
				{listed.map((role) => (
					<li key={role}>
						{/* biome-ignore lint/performance/noImgElement: static local SVG */}
						<img src={`/mafia/art/${role}.svg`} alt="" loading="lazy" />
						<div>
							<h3>
								{role} <span className={roles[role].team === "Mafia" ? "mafia" : ""}>{roles[role].team}</span>
							</h3>
							<p>{roles[role].ability}</p>
						</div>
					</li>
				))}
			</ul>

			<h2>Fine print</h2>
			<Section title="Secrets to keep">
				<ul>
					<li>Don’t show your card, even after you’re out, unless the rules reveal it.</li>
					<li>Eliminated players stay silent and give no signals.</li>
					<li>Eyes stay closed unless your role is called. Make some table noise to cover movement.</li>
					<li>
						Keep calling a role after its player is out, and pause as usual. Skipping it tells everyone who is gone.
					</li>
					<li>You may claim to be any role. Claiming is allowed, showing proof is not.</li>
				</ul>
			</Section>
			<Section title="Advanced interactions">
				<ul>
					<li>The narrator gives the Detective a thumbs down for the Godfather and the Jester.</li>
					<li>Doctor protection applies first, and blocks Mafia and Vigilante attacks alike.</li>
					<li>
						The Bodyguard takes one unblocked attack in their target’s place. If both the Mafia and the Vigilante hit
						that player, the second attack still lands.
					</li>
					<li>A Jester killed at night loses. Only the vote wins it for them.</li>
					<li>By default the Doctor can protect themself, but not the same player two nights in a row.</li>
					<li>With two Detectives or Doctors, each is called separately by number.</li>
				</ul>
			</Section>
			<Section title="Playing with a narrator from the start">
				<ul>
					<li>Choose Human in setup. The narrator runs the game from the start and doesn’t vote.</li>
					<li>Turn on Include narrator if they are one of your players.</li>
					<li>You can also turn on a first-night kill or a first-night investigation.</li>
					<li>The narrator reads the script aloud or uses the phone’s voice.</li>
				</ul>
			</Section>
		</div>
	);
}

export function Learn() {
	return (
		<div className="guide">
			<p className="guide-lead">Six short reads to make you harder to catch, and harder to fool.</p>

			<Section title="How to bluff">
				<p>Decide who you are before anyone asks. A good lie is a Civilian’s ordinary evening, told calmly.</p>
				<ul>
					<li>Keep it small. Every extra detail is something to get wrong.</li>
					<li>Behave the same as you do when you’re innocent: same volume, same jokes.</li>
					<li>Have a real suspect and a reason. Players with no opinion look like they’re hiding.</li>
					<li>Sometimes vote against your own teammate. It buys trust later.</li>
				</ul>
			</Section>

			<Section title="Spotting deception">
				<p>Nervousness proves little. Innocent people fidget too. Track what people do instead.</p>
				<ul>
					<li>Remember who pointed at whom. Votes are the hardest evidence on the table.</li>
					<li>Watch for late voters who join whichever side is already winning.</li>
					<li>Ask for specifics, like “Who would you vote for, and why?”</li>
					<li>Notice stories that change, and pairs who never accuse each other.</li>
					<li>After a night kill, ask who benefits from that player being gone.</li>
				</ul>
			</Section>

			<Section title="Detective and Doctor strategy">
				<h3>Detective</h3>
				<ul>
					<li>Check the loud and influential players. Their alignment changes the most votes.</li>
					<li>Stay hidden until you find Mafia or are about to be voted out.</li>
					<li>When you reveal, give every result in order. Remember the Godfather reads as innocent.</li>
				</ul>
				<h3>Doctor</h3>
				<ul>
					<li>Protect whoever the Mafia most want gone, such as a trusted leader or a revealed Detective.</li>
					<li>Don’t be predictable. Self-protect sometimes, not by habit.</li>
					<li>A night with no deaths is a clue. Think about who you guarded before you speak.</li>
				</ul>
			</Section>

			<Section title="Optional role mixes">
				<p>Good starting points. Everyone not listed is a Civilian.</p>
				<table className="guide-mix">
					<thead>
						<tr>
							<th scope="col">Players</th>
							<th scope="col">Mafia</th>
							<th scope="col">Add</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<th scope="row">5–6</th>
							<td>1</td>
							<td>Civilians only</td>
						</tr>
						<tr>
							<th scope="row">7–8</th>
							<td>1</td>
							<td>Detective, Doctor</td>
						</tr>
						<tr>
							<th scope="row">9–10</th>
							<td>2</td>
							<td>Detective, Doctor</td>
						</tr>
						<tr>
							<th scope="row">11–12</th>
							<td>3</td>
							<td>Detective, Doctor, then Jester</td>
						</tr>
						<tr>
							<th scope="row">13–14</th>
							<td>4</td>
							<td>Detective, Doctor, Vigilante or Bodyguard</td>
						</tr>
						<tr>
							<th scope="row">15–16</th>
							<td>5</td>
							<td>Detective, Doctor, Vigilante or Bodyguard</td>
						</tr>
					</tbody>
				</table>
				<p>Suggested: no Detective with 5–6 active players, one from 7.</p>
				<p>Adding a Godfather adds to the Mafia team. To replace one Mafia, also lower Mafia by one.</p>
				<p>Add one new role at a time with a new group.</p>
			</Section>

			<Section title="Hosting a great game">
				<ul>
					<li>Sit in a circle so everyone can see every finger.</li>
					<li>For beginners, play a quick first round with Mafia and Civilians, plus a Detective from 7 players.</li>
					<li>Set a discussion timer of a few minutes if debates drag.</li>
					<li>Read calmly, and give every night action the same pause.</li>
					<li>Announce results without hints. Don’t look at anyone in particular.</li>
					<li>Save the post-game debate for the end. It’s the best part.</li>
				</ul>
			</Section>

			<Section title="Variations and house rules">
				<p>Agree on these before dealing.</p>
				<ul>
					<li>
						<b>Secret exits</b> keep roles hidden when players are out. Much harder for the Town.
					</li>
					<li>
						<b>No last words</b> is faster, with fewer final accusations.
					</li>
					<li>
						<b>Stricter or looser Doctor</b> bans self-protection or allows repeat targets.
					</li>
					<li>
						<b>Mercy vote</b> lets the table eliminate nobody. In Auto, not on the first vote.
					</li>
					<li>
						<b>Sudden runoff</b> means nobody goes on a second tie. In Auto, the first vote must still remove someone.
					</li>
					<li>
						<b>Defence speeches</b> give the top two suspects 30 seconds each before the final point.
					</li>
				</ul>
			</Section>
		</div>
	);
}
