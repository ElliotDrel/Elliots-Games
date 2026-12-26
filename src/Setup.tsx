// biome-ignore-all lint/performance/noImgElement: static local SVGs
"use client";

/* eslint-disable @next/next/no-img-element -- static local SVGs */

import { type ReactNode, useEffect, useRef, useState } from "react";
import { balance, type Config, defaults, maxPlayers, type Role, roles, setRole, update } from "./game";
import "./setup.css";

const core: Role[] = ["Mafia", "Detective", "Doctor", "Civilian"];
const advanced: Role[] = ["Jester", "Vigilante", "Godfather", "Bodyguard"];
const timers = [0, 60, 120, 180, 300];

type Info = { title: string; art?: Role; lines: string[] };

function roleInfo(role: Role): Info {
	const { team, goal, ability } = roles[role];
	const more =
		role === "Godfather"
			? ["Counts toward the Mafia total. To replace a regular Mafia instead of adding one, lower Mafia by one."]
			: role === "Narrator"
				? [
						"With a human narrator, Include narrator picks one of your players at random. Leave it off if an outside volunteer narrates.",
						"A randomly picked narrator takes one of the player seats, so one fewer person plays.",
					]
				: [];
	return { title: role, art: role, lines: [`Team: ${team}`, `Goal: ${goal}`, ability, ...more] };
}

function InfoButton({ about, onClick }: { about: string; onClick: () => void }) {
	return (
		<button type="button" className="info" aria-label={`About ${about}`} onClick={onClick}>
			ⓘ
		</button>
	);
}

function Sheet({ info, close }: { info: Info; close: () => void }) {
	const ref = useRef<HTMLDialogElement>(null);
	useEffect(() => ref.current?.showModal(), []);
	return (
		<dialog
			ref={ref}
			className="sheet"
			aria-label={info.title}
			onClose={close}
			onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
		>
			<div>
				{info.art && <img src={`/art/${info.art}.svg`} alt="" width="96" height="96" />}
				<h2>{info.title}</h2>
				{info.lines.map((line) => (
					<p key={line}>{line}</p>
				))}
				<button type="button" className="secondary" onClick={() => ref.current?.close()}>
					Got it
				</button>
			</div>
		</dialog>
	);
}

function Stepper({
	label,
	value,
	canLower,
	canRaise,
	set,
}: {
	label: string;
	value: number;
	canLower: boolean;
	canRaise: boolean;
	set: (n: number) => void;
}) {
	return (
		<span className="stepper">
			<button type="button" aria-label={`Fewer ${label}`} disabled={!canLower} onClick={() => set(value - 1)}>
				−
			</button>
			<output aria-label={label}>{value}</output>
			<button type="button" aria-label={`More ${label}`} disabled={!canRaise} onClick={() => set(value + 1)}>
				+
			</button>
		</span>
	);
}

function Toggle({
	label,
	on,
	set,
	blocked,
}: {
	label: string;
	on: boolean;
	set: (on: boolean) => void;
	blocked?: () => void;
}) {
	return (
		<div className={blocked ? "rule off" : "rule"}>
			<button
				type="button"
				role="switch"
				aria-checked={on}
				aria-disabled={!!blocked}
				onClick={() => (blocked ? blocked() : set(!on))}
			>
				<span>{label}</span>
				<i aria-hidden="true" />
			</button>
		</div>
	);
}

export default function Setup({
	config,
	onChange,
	onDeal,
	back,
}: {
	config: Config;
	onChange: (c: Config) => void;
	onDeal: () => void;
	back: () => void;
}) {
	const [custom, setCustom] = useState(false);
	const [info, setInfo] = useState<Info | null>(null);
	// Text of the player count while it is being typed, otherwise null.
	const [draft, setDraft] = useState<string | null>(null);
	const { players, auto, narrator, counts } = config;
	const { rounds, error } = balance(config);
	const change = (changes: Parameters<typeof update>[1]) => onChange(update(config, changes));
	const outsideHelps = !!error && narrator && !balance(update(config, { narrator: false })).error;

	// A blank entry keeps the old count; update() clamps anything out of range.
	const commit = () => {
		if (draft) change({ players: Number(draft) });
		setDraft(null);
	};

	const show = (next: boolean) => {
		setCustom(next);
		window.scrollTo(0, 0);
	};

	const row = (role: Role, control: ReactNode) => (
		<li key={role}>
			<img src={`/art/${role}.svg`} alt="" width="44" height="44" />
			<span className="name">{role}</span>
			<InfoButton about={role} onClick={() => setInfo(roleInfo(role))} />
			{control}
		</li>
	);

	const adjust = (role: Role) => {
		if (role === "Civilian") return <b className="count">{counts.Civilian}</b>;
		const single = advanced.includes(role);
		return (
			<Stepper
				label={role}
				value={counts[role]}
				canLower={counts[role] > 0}
				canRaise={counts.Civilian > 0 && !(single && counts[role] >= 1)}
				set={(n) => onChange(setRole(config, role, n))}
			/>
		);
	};

	const explain = (title: string, ...lines: string[]) => setInfo({ title, lines });
	const status = error ? (
		<p className="problem" role="alert">
			{error}
			{outsideHelps && " Or turn off Include narrator and use an outside volunteer."}
		</p>
	) : (
		<p className="rounds">
			<span>
				Estimated {rounds}+ rounds. <strong>{rounds === 2 ? "Short game" : "Recommended"}</strong>
			</span>
			<InfoButton
				about="estimated rounds"
				onClick={() =>
					explain(
						"Estimated rounds",
						"A round is one night and one day.",
						"Votes, saves and special roles can change the length.",
					)
				}
			/>
		</p>
	);

	return (
		<div className="setup">
			{custom ? (
				<>
					<header className="bar">
						<h1>Customize</h1>
						<button
							type="button"
							className="link"
							onClick={() => onChange(update(defaults, { players, auto, narrator }))}
						>
							Restore defaults
						</button>
					</header>

					<section>
						<h2>Roles</h2>
						<p className="hint">Civilians fill the seats left over.</p>
						<ul className="cast">{core.map((role) => row(role, adjust(role)))}</ul>
						<details>
							<summary>Advanced roles</summary>
							<ul className="cast">{advanced.map((role) => row(role, adjust(role)))}</ul>
						</details>
					</section>

					<section>
						<h2>House rules</h2>
						<Toggle
							label="First-night kill"
							on={config.firstKill}
							blocked={
								auto
									? () =>
											explain(
												"First-night kill",
												"Needs a human narrator. In Auto, nobody is out before they've played.",
											)
									: undefined
							}
							set={(firstKill) => change({ firstKill })}
						/>
						<Toggle
							label="First-night investigation"
							on={config.firstInvestigate}
							blocked={
								auto || !counts.Detective
									? () =>
											explain(
												"First-night investigation",
												auto
													? "Needs a human narrator. Auto gives the Detective no head start."
													: "Add a Detective to use this.",
											)
									: undefined
							}
							set={(firstInvestigate) => change({ firstInvestigate })}
						/>
						<Toggle label="Reveal role when a player is out" on={config.reveal} set={(reveal) => change({ reveal })} />
						<Toggle label="Last words" on={config.lastWords} set={(lastWords) => change({ lastWords })} />
						<Toggle
							label="Doctor can protect themself"
							on={config.selfProtect}
							set={(selfProtect) => change({ selfProtect })}
						/>
						<Toggle
							label="Doctor can protect the same player twice in a row"
							on={config.repeatProtect}
							set={(repeatProtect) => change({ repeatProtect })}
						/>
						<label className="rule timer">
							<span>Discussion timer</span>
							<select value={config.timer} onChange={(e) => change({ timer: Number(e.target.value) })}>
								{timers.map((seconds) => (
									<option key={seconds} value={seconds}>
										{seconds ? `${seconds / 60} min` : "Off"}
									</option>
								))}
							</select>
						</label>
					</section>

					<footer>
						{status}
						<button type="button" className="primary" onClick={() => show(false)}>
							Done
						</button>
					</footer>
				</>
			) : (
				<>
					<header className="bar">
						<button type="button" className="link" onClick={back}>
							Back
						</button>
						<button type="button" className="gear" aria-label="Customize roles and rules" onClick={() => show(true)}>
							<svg
								viewBox="0 0 24 24"
								width="24"
								height="24"
								fill="none"
								stroke="currentColor"
								strokeWidth="1.8"
								strokeLinejoin="round"
								aria-hidden="true"
							>
								<path d="M10.3 2h3.4l.5 2.7 1.8.8 2.3-1.6 2.4 2.4-1.6 2.3.8 1.8 2.1.5v3.4l-2.7.5-.8 1.8 1.6 2.3-2.4 2.4-2.3-1.6-1.8.8-.5 2.7h-3.4l-.5-2.7-1.8-.8-2.3 1.6-2.4-2.4 1.6-2.3-.8-1.8-2.1-.5v-3.4l2.7-.5.8-1.8-1.6-2.3 2.4-2.4 2.3 1.6 1.8-.8z" />
								<circle cx="12" cy="12" r="3.2" />
							</svg>
						</button>
					</header>

					<section className="marquee">
						<h1>
							<span>
								{draft === null ? (
									<button
										type="button"
										aria-label={`${players} players, type a number`}
										onClick={() => setDraft(String(players))}
									>
										{players}
									</button>
								) : (
									<input
										autoFocus
										type="text"
										inputMode="numeric"
										enterKeyHint="done"
										aria-label="Player count"
										value={draft}
										onFocus={(e) => e.target.select()}
										onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 2))}
										onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
										onBlur={commit}
									/>
								)}
							</span>{" "}
							players
						</h1>
						<Stepper
							label="players"
							value={players}
							canLower={players > 5}
							canRaise={players < maxPlayers}
							set={(n) => change({ players: n })}
						/>
					</section>

					<section>
						<fieldset className="mode">
							<legend>Who narrates?</legend>
							<button type="button" aria-pressed={auto} onClick={() => change({ auto: true })}>
								Auto
							</button>
							<button type="button" aria-pressed={!auto} onClick={() => change({ auto: false })}>
								Human
							</button>
						</fieldset>
						<p className="hint">
							{auto
								? "This phone narrates, so everyone plays. The first player eliminated helps run it."
								: narrator
									? "One of your players narrates and doesn't play."
									: "Everyone gets a role. A volunteer who isn’t playing narrates from the start."}
						</p>
						<div className="narrator">
							{auto ? (
								<span className="rule">No narrator seat needed</span>
							) : (
								<Toggle label="Include narrator" on={narrator} set={(on) => change({ narrator: on })} />
							)}
							<InfoButton about="the narrator" onClick={() => setInfo(roleInfo("Narrator"))} />
						</div>
					</section>

					<section>
						<h2>In this deal</h2>
						<ul className="cast">
							{[
								...core,
								...advanced.filter((role) => counts[role] > 0),
								...(narrator ? (["Narrator"] as const) : []),
							].map((role) => row(role, <b className="count">{counts[role]}</b>))}
						</ul>
					</section>

					<footer>
						{status}
						<button type="button" className="primary" disabled={!!error} onClick={onDeal}>
							Deal Cards
						</button>
					</footer>
				</>
			)}
			{info && <Sheet info={info} close={() => setInfo(null)} />}
		</div>
	);
}
