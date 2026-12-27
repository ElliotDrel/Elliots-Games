// biome-ignore-all lint/performance/noImgElement: static local SVGs
"use client";

/* eslint-disable @next/next/no-img-element -- static local SVGs */

import { type CSSProperties, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { balance, type Config, defaults, maxPlayers, type Role, roles, setRole, update } from "./game";
import "./setup.css";

const core: Role[] = ["Civilian", "Mafia", "Detective", "Doctor"];
const advanced: Role[] = ["Jester", "Vigilante", "Godfather", "Bodyguard"];
const timers = [0, 60, 120, 180, 300];

type Info = { title: string; art?: Role; lines: string[] };

function roleInfo(role: Role): Info {
	const { team, goal, ability } = roles[role];
	const more =
		role === "Godfather"
			? ["Counts toward the Mafia total. To replace a regular Mafia instead of adding one, lower Mafia by one."]
			: role === "Civilian"
				? ["Adding or removing a Civilian here also changes the number of players."]
				: role === "Detective"
					? ["Suggested: none with 5–6 active players, one from 7. You can choose otherwise."]
					: role === "Narrator"
						? [
								"With a human narrator, Include narrator picks one of your players at random. Leave it off if an outside volunteer narrates.",
								"A randomly picked narrator takes one of the player seats, so one fewer person plays.",
							]
						: [];
	return { title: role, art: role, lines: [`Team: ${team}`, `Goal: ${goal}`, ability, ...more] };
}

// Tap or click opens the full sheet; a mouse or keyboard focus previews it in a tooltip.
function InfoButton({ about, info, open }: { about: string; info: Info; open: (info: Info) => void }) {
	const id = useId();
	const [tip, setTip] = useState<CSSProperties | null>(null);
	// The sheet hands focus back when it closes, which shouldn't pop the tooltip again.
	const opened = useRef(false);

	const showTip = (button: HTMLElement) => {
		const at = button.getBoundingClientRect();
		const width = Math.min(260, window.innerWidth - 24);
		const left = Math.max(12, Math.min(at.left + at.width / 2 - width / 2, window.innerWidth - width - 12));
		setTip(
			at.top < window.innerHeight / 2
				? { width, left, top: at.bottom }
				: { width, left, bottom: window.innerHeight - at.top },
		);
	};

	useEffect(() => {
		if (!tip) return;
		const hide = () => setTip(null);
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();
		window.addEventListener("keydown", onKey);
		window.addEventListener("scroll", hide);
		return () => {
			window.removeEventListener("keydown", onKey);
			window.removeEventListener("scroll", hide);
		};
	}, [tip]);

	return (
		<span className="tip" onPointerLeave={() => setTip(null)}>
			<button
				type="button"
				className="info"
				aria-label={`About ${about}`}
				aria-describedby={tip ? id : undefined}
				onPointerEnter={(e) => e.pointerType === "mouse" && showTip(e.currentTarget)}
				onFocus={(e) => {
					if (!opened.current && e.currentTarget.matches(":focus-visible")) showTip(e.currentTarget);
					opened.current = false;
				}}
				onBlur={() => setTip(null)}
				onClick={() => {
					opened.current = true;
					setTip(null);
					open(info);
				}}
			>
				ⓘ
			</button>
			{tip && (
				<span className="bubble" style={tip}>
					<span role="tooltip" id={id}>
						{info.lines.map((line) => (
							<span key={line}>{line}</span>
						))}
					</span>
				</span>
			)}
		</span>
	);
}

function Sheet({ info, close }: { info: Info; close: () => void }) {
	const ref = useRef<HTMLDialogElement>(null);
	useEffect(() => ref.current?.showModal(), []);
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: Native modal <dialog>. The backdrop click is a pointer shortcut only; Escape and the "Got it" button already close it from the keyboard.
		<dialog
			ref={ref}
			className="sheet"
			aria-label={info.title}
			onClose={close}
			onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
		>
			<div>
				{info.art && <img src={`/mafia/art/${info.art}.svg`} alt="" width="96" height="96" />}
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
	children,
}: {
	label: string;
	on: boolean;
	set: (on: boolean) => void;
	blocked?: () => void;
	children: ReactNode;
}) {
	return (
		<div className="with-info">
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
			{children}
		</div>
	);
}

export default function Setup({
	config,
	onChange,
	onDeal,
	back,
	custom,
	show,
}: {
	config: Config;
	onChange: (c: Config) => void;
	onDeal?: () => void;
	back: () => void;
	custom: boolean;
	show: (next: boolean) => void;
}) {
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

	const open = (next: boolean) => {
		show(next);
		window.scrollTo(0, 0);
	};

	const row = (role: Role, control: ReactNode) => (
		<li key={role}>
			<img src={`/mafia/art/${role}.svg`} alt="" width="44" height="44" />
			<span className="name">{role}</span>
			<InfoButton about={role} info={roleInfo(role)} open={setInfo} />
			{control}
		</li>
	);

	const adjust = (role: Role) => {
		if (role === "Narrator") return <b className="count">{counts.Narrator}</b>;
		const civilian = role === "Civilian";
		const single = advanced.includes(role);
		return (
			<Stepper
				label={role}
				value={counts[role]}
				canLower={counts[role] > 0 && !(civilian && players <= 5)}
				canRaise={civilian ? players < maxPlayers : counts.Civilian > 0 && !(single && counts[role] >= 1)}
				set={(n) => onChange(setRole(config, role, n))}
			/>
		);
	};

	// One explanation per house rule, shared by its ⓘ and, when blocked, its switch.
	const rule = (title: string, ...lines: string[]) => ({
		info: { title, lines },
		button: <InfoButton about={title} info={{ title, lines }} open={setInfo} />,
	});
	const kill = rule(
		"First-night kill",
		"The Mafia can attack on the very first night.",
		...(auto ? ["Needs a human narrator. In Auto, nobody is out before they've played."] : []),
	);
	const investigate = rule(
		"First-night investigation",
		"The Detective can investigate on the very first night.",
		...(auto
			? ["Needs a human narrator. Auto gives the Detective no head start."]
			: counts.Detective
				? []
				: ["Add a Detective to use this."]),
	);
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
				info={{
					title: "Estimated rounds",
					lines: ["A round is one night and one day.", "Votes, saves and special roles can change the length."],
				}}
				open={setInfo}
			/>
		</p>
	);

	return (
		<div className="setup">
			{custom ? (
				<>
					<header className="bar">
						<h1>Customize</h1>
					</header>

					<section>
						<h2>Advanced roles</h2>
						<p className="hint">Each one takes a Civilian’s seat.</p>
						<ul className="cast">{advanced.map((role) => row(role, adjust(role)))}</ul>
					</section>

					<section>
						<h2>House rules</h2>
						<Toggle
							label="First-night kill"
							on={config.firstKill}
							blocked={auto ? () => setInfo(kill.info) : undefined}
							set={(firstKill) => change({ firstKill })}
						>
							{kill.button}
						</Toggle>
						<Toggle
							label="First-night investigation"
							on={config.firstInvestigate}
							blocked={auto || !counts.Detective ? () => setInfo(investigate.info) : undefined}
							set={(firstInvestigate) => change({ firstInvestigate })}
						>
							{investigate.button}
						</Toggle>
						<Toggle label="Reveal role when a player is out" on={config.reveal} set={(reveal) => change({ reveal })}>
							{
								rule(
									"Reveal role when a player is out",
									"An eliminated player’s role is shown to the table. Off keeps it secret.",
								).button
							}
						</Toggle>
						<Toggle label="Last words" on={config.lastWords} set={(lastWords) => change({ lastWords })}>
							{rule("Last words", "An eliminated player gets one short final statement before going silent.").button}
						</Toggle>
						<Toggle
							label="Doctor can protect themself"
							on={config.selfProtect}
							set={(selfProtect) => change({ selfProtect })}
						>
							{rule("Doctor can protect themself", "The Doctor may choose themself as the player to protect.").button}
						</Toggle>
						<Toggle
							label="Doctor can protect the same player twice in a row"
							on={config.repeatProtect}
							set={(repeatProtect) => change({ repeatProtect })}
						>
							{
								rule(
									"Doctor can protect the same player twice in a row",
									"The Doctor may protect the same player on back-to-back nights.",
								).button
							}
						</Toggle>
						<div className="with-info">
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
							{
								rule("Discussion timer", "A countdown for each day’s discussion. Off means there is no time limit.")
									.button
							}
						</div>
						<button
							type="button"
							className="secondary"
							onClick={() => onChange(update(defaults, { players, auto, narrator }))}
						>
							Restore defaults
						</button>
					</section>

					<footer>
						{status}
						<button type="button" className="primary" onClick={() => open(false)}>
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
						<button type="button" className="gear" aria-label="Customize roles and rules" onClick={() => open(true)}>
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
										// biome-ignore lint/a11y/noAutofocus: Mounts only after the user taps the player count to edit it; focus (and the phone keyboard) must follow that tap.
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
						{(() => {
							const button = <InfoButton about="the narrator" info={roleInfo("Narrator")} open={setInfo} />;
							return auto ? (
								<div className="with-info">
									<span className="rule">No narrator seat needed</span>
									{button}
								</div>
							) : (
								<Toggle label="Include narrator" on={narrator} set={(on) => change({ narrator: on })}>
									{button}
								</Toggle>
							);
						})()}
					</section>

					<section>
						<h2>In this deal</h2>
						<ul className="cast">
							{[
								...core,
								...advanced.filter((role) => counts[role] > 0),
								...(narrator ? (["Narrator"] as const) : []),
							].map((role) => row(role, adjust(role)))}
						</ul>
						<button type="button" className="secondary" onClick={() => open(true)}>
							More roles
						</button>
					</section>

					<footer>
						{status}
						<button type="button" className="primary" disabled={!!error || !onDeal} onClick={onDeal}>
							Deal Cards
						</button>
					</footer>
				</>
			)}
			{info && <Sheet info={info} close={() => setInfo(null)} />}
		</div>
	);
}
