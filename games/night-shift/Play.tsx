"use client";

import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Emblem } from "./Art";
import { feedback } from "./device";
import { advanceSave, crew, crewSize, type Move, newGame, picked, score, thiefCount, winner } from "./engine";
import type { Game, PageProps, Round, Settings } from "./types";
import "./table.css";

const galleries = ["Amber Hall", "Jade Room", "Star Atlas", "Glass Garden", "Crown Vault"];

const list = (seats: number[], names: string[]) => seats.map((seat) => names[seat]).join(", ");
const steals = (count: number) => `${count} ${count === 1 ? "steal" : "steals"}`;
const toggle = (seats: number[], seat: number, max: number) => {
	if (seats.includes(seat)) return seats.filter((s) => s !== seat);
	if (max === 1) return [seat];
	return seats.length < max ? [...seats, seat] : seats;
};

export function Timeline({ rounds, names }: { rounds: Round[]; names: string[] }) {
	if (!rounds.length) return <p className="muted">No galleries played yet.</p>;
	return (
		<ol className="ns-timeline">
			{rounds.map((round, i) => {
				const side = picked(round, names.length);
				const votesA = names.map((_, seat) => seat).filter((seat) => !round.votesB.includes(seat));
				return (
					// biome-ignore lint/suspicious/noArrayIndexKey: rounds are append-only
					<li key={i} data-lost={round.thefts > 0}>
						<h3>
							{galleries[i]}: {round.thefts ? `robbed, ${steals(round.thefts)}` : "guarded"}
						</h3>
						<p className="muted">Led by {names[round.lead]}</p>
						{(["A", "B"] as const).map((crewName) => {
							const voters = crewName === "A" ? votesA : round.votesB;
							return (
								<p key={crewName}>
									<strong>
										Crew {crewName}
										{side === crewName ? " (went in)" : ""}:
									</strong>{" "}
									{list(crewName === "A" ? round.a : round.b, names)}
									<br />
									<span className="muted">
										{voters.length} votes{voters.length ? `: ${list(voters, names)}` : ""}
									</span>
								</p>
							);
						})}
					</li>
				);
			})}
		</ol>
	);
}

/** Stops a double tap from carrying through to the next screen's action. Selections are never blocked. */
function Fresh({ children }: { children: ReactNode }) {
	const shownAt = useRef(Number.POSITIVE_INFINITY);
	useEffect(() => {
		shownAt.current = performance.now();
	}, []);
	return (
		<div
			className="stack"
			onClickCapture={(event) => {
				const button = (event.target as Element).closest("button");
				if (!button || button.hasAttribute("aria-pressed") || performance.now() - shownAt.current > 350) return;
				event.preventDefault();
				event.stopPropagation();
			}}
		>
			{children}
		</div>
	);
}

const HOLD_MS = 450;
const ASSISTED_REVEAL_MS = 6000;
const HOLD_SLOP = 12;

/** Touch keeps sending events to the pressed button after the finger slides off, so check the bounds. */
function slidOff({ currentTarget, clientX, clientY }: PointerEvent<HTMLButtonElement>) {
	const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
	return (
		clientX < left - HOLD_SLOP ||
		clientX > right + HOLD_SLOP ||
		clientY < top - HOLD_SLOP ||
		clientY > bottom + HOLD_SLOP
	);
}

/** Runs `hide` as soon as the phone's attention goes elsewhere. */
function useConceal(hide: () => void) {
	useEffect(() => {
		const hidden = () => document.hidden && hide();
		window.addEventListener("blur", hide);
		window.addEventListener("pagehide", hide);
		document.addEventListener("visibilitychange", hidden);
		return () => {
			window.removeEventListener("blur", hide);
			window.removeEventListener("pagehide", hide);
			document.removeEventListener("visibilitychange", hidden);
		};
	}, [hide]);
}

/** Opens only after a deliberate press and release, so a stray tap shows nothing. */
function HoldToOpen({ name, onOpen }: { name: string; onOpen: () => void }) {
	const [ready, setReady] = useState(false);
	// Assistive tech sends a bare click and cannot hold, so it activates twice instead.
	const [armed, setArmed] = useState(false);
	const pressedAt = useRef<number | null>(null);
	const timer = useRef<number>(undefined);
	const cancel = () => {
		window.clearTimeout(timer.current);
		pressedAt.current = null;
		setReady(false);
	};
	const press = () => {
		if (pressedAt.current !== null) return;
		pressedAt.current = performance.now();
		timer.current = window.setTimeout(() => setReady(true), HOLD_MS);
	};
	const release = () => {
		const held = pressedAt.current !== null && performance.now() - pressedAt.current >= HOLD_MS;
		cancel();
		// Opening after the browser's own click keeps that click off the cards underneath.
		if (held) timer.current = window.setTimeout(onOpen, 50);
	};
	const abandon = () => {
		cancel();
		setArmed(false);
	};
	// Also drops an opening that is still pending after release.
	useConceal(abandon);
	useEffect(() => () => window.clearTimeout(timer.current), []);
	return (
		<button
			type="button"
			className="primary ns-hold"
			onPointerDown={(e) => e.button === 0 && press()}
			onPointerMove={(e) => pressedAt.current !== null && slidOff(e) && cancel()}
			onPointerUp={(e) => (slidOff(e) ? cancel() : release())}
			onPointerLeave={() => pressedAt.current !== null && cancel()}
			onPointerCancel={cancel}
			onBlur={abandon}
			onKeyDown={(e) => {
				if (e.key !== " " && e.key !== "Enter") return;
				e.preventDefault();
				press();
			}}
			onKeyUp={(e) => {
				if (e.key !== " " && e.key !== "Enter") return;
				e.preventDefault();
				release();
			}}
			onClick={(e) => {
				if (e.detail !== 0) return;
				if (armed) onOpen();
				else setArmed(true);
			}}
			onContextMenu={(e) => e.preventDefault()}
		>
			{ready ? "Release to open" : armed ? `Activate again to open as ${name}` : `Hold to open as ${name}`}
		</button>
	);
}

/** Handoff cover. Losing focus covers the screen again and discards anything unsealed. */
function Private({ name, hold, children }: { name: string; hold?: boolean; children: ReactNode }) {
	const [open, setOpen] = useState(false);
	useConceal(() => setOpen(false));
	if (open)
		return (
			<Fresh key="open">
				{children}
				<button type="button" className="quiet" onClick={() => setOpen(false)}>
					Cover screen
				</button>
			</Fresh>
		);
	return (
		<Fresh key="cover">
			<div className="ns-cover">
				<p>Pass the phone to</p>
				<h1>{name}</h1>
				<p className="muted">Everyone else, look away.</p>
			</div>
			{hold ? (
				<HoldToOpen name={name} onOpen={() => setOpen(true)} />
			) : (
				<button type="button" className="primary" onClick={() => setOpen(true)}>
					I am {name}
				</button>
			)}
		</Fresh>
	);
}

function RoleCard({ game, onDone }: { game: Game; onDone: () => void }) {
	const [held, setHeld] = useState(false);
	const [seen, setSeen] = useState(false);
	const seat = game.index;
	const thief = game.thieves.includes(seat);
	// Assistive tech cannot hold: it activates twice, and the role hides itself again.
	const [armed, setArmed] = useState(false);
	const autoHide = useRef<number>(undefined);
	const show = () => {
		window.clearTimeout(autoHide.current);
		setHeld(true);
		setSeen(true);
	};
	const hide = () => {
		window.clearTimeout(autoHide.current);
		setHeld(false);
		setArmed(false);
	};
	const activate = () => {
		if (held) return hide();
		if (!armed) return setArmed(true);
		setArmed(false);
		show();
		autoHide.current = window.setTimeout(hide, ASSISTED_REVEAL_MS);
	};
	useConceal(hide);
	useEffect(() => () => window.clearTimeout(autoHide.current), []);
	return (
		<>
			{/* Fixed height keeps the button still. Role details exist in the page only while held. */}
			<div className="ns-card" aria-live="polite">
				{held ? (
					<>
						<Emblem thief={thief} />
						<h2>You are a {thief ? "Thief" : "Guard"}</h2>
						<p>
							{thief
								? `Your fellow thieves: ${list(
										game.thieves.filter((s) => s !== seat),
										game.names,
									)}.`
								: "Keep thieves off the crews. You don't know who they are."}
						</p>
					</>
				) : (
					<p className="muted">Your role is hidden.</p>
				)}
			</div>
			<button
				type="button"
				className="secondary ns-hold"
				onPointerDown={show}
				onPointerMove={(e) => held && slidOff(e) && hide()}
				onPointerUp={hide}
				onPointerLeave={hide}
				onPointerCancel={hide}
				onKeyDown={(e) => {
					if (e.key !== " " && e.key !== "Enter") return;
					e.preventDefault();
					show();
				}}
				onKeyUp={(e) => {
					if (e.key !== " " && e.key !== "Enter") return;
					e.preventDefault();
					hide();
				}}
				onClick={(e) => e.detail === 0 && activate()}
				onBlur={hide}
				onContextMenu={(e) => e.preventDefault()}
			>
				{held ? "Release to hide" : armed ? "Activate again to see your role" : "Hold to see your role"}
			</button>
			<button type="button" className="primary" disabled={!seen || held} onClick={onDone}>
				{seat === game.names.length - 1 ? "Start the first round" : "Done, pass the phone"}
			</button>
		</>
	);
}

/** Both roles get the same two taps. Card order is shuffled so thumb position says nothing. */
function ActionCards({ thief, onSeal }: { thief: boolean; onSeal: (steal: boolean) => void }) {
	const [order] = useState(() => (Math.random() < 0.5 ? [false, true] : [true, false]));
	const [steal, setSteal] = useState<boolean | null>(null);
	return (
		<>
			<h2>Choose in secret</h2>
			<p>{thief ? "You may guard or steal." : "You are a Guard, so you can only guard."}</p>
			<div className="ns-choices">
				{order.map((isSteal) => (
					<button
						type="button"
						key={String(isSteal)}
						className="ns-choice"
						aria-pressed={steal === isSteal}
						disabled={isSteal && !thief}
						onClick={() => setSteal(isSteal)}
					>
						{isSteal ? "Steal" : "Guard"}
					</button>
				))}
			</div>
			<button type="button" className="primary" disabled={steal === null} onClick={() => onSeal(steal === true)}>
				Seal my card
			</button>
		</>
	);
}

function Seats({
	names,
	seats,
	selected,
	onPick,
	max,
}: {
	names: string[];
	seats?: number[];
	selected: number[];
	onPick: (seat: number) => void;
	/** Once this many are picked, the rest are disabled until one is unpicked. */
	max?: number;
}) {
	return (
		<div className="ns-seats">
			{(seats ?? names.map((_, seat) => seat)).map((seat) => (
				<button
					type="button"
					key={seat}
					aria-pressed={selected.includes(seat)}
					disabled={max !== undefined && selected.length >= max && !selected.includes(seat)}
					onClick={() => onPick(seat)}
				>
					{names[seat]}
				</button>
			))}
		</div>
	);
}

function Crews({ game }: { game: Game }) {
	return (
		<div className="ns-crews">
			{(["A", "B"] as const).map((side) => (
				<section key={side} className="panel">
					<h3>Crew {side}</h3>
					<ul>
						{(side === "A" ? game.a : game.b).map((seat) => (
							<li key={seat}>{game.names[seat]}</li>
						))}
					</ul>
				</section>
			))}
		</div>
	);
}

type StepProps = { game: Game; move: (move: Move) => void };

function Nominate({ game, move }: StepProps) {
	const [seats, setSeats] = useState<number[]>([]);
	const size = crewSize(game.names.length);
	return (
		<>
			<h1>{game.names[game.lead]} leads</h1>
			<p>
				Talk it over, then pick {size} people for crew A. You may pick yourself. ({seats.length} of {size})
			</p>
			<Seats names={game.names} selected={seats} max={size} onPick={(seat) => setSeats(toggle(seats, seat, size))} />
			<button
				type="button"
				className="primary"
				disabled={seats.length !== size}
				onClick={() => move({ type: "nominate", seats })}
			>
				Propose crew A
			</button>
		</>
	);
}

function Swap({ game, move }: StepProps) {
	const [out, setOut] = useState<number[]>([]);
	const [incoming, setIncoming] = useState<number[]>([]);
	const { names, a } = game;
	const outside = names.map((_, seat) => seat).filter((seat) => !a.includes(seat));
	return (
		<>
			<h1>{names[(game.lead + 1) % names.length]} challenges</h1>
			<p>Swap exactly one person to make crew B.</p>
			<h3>Take out of crew A</h3>
			<Seats names={names} seats={a} selected={out} onPick={(seat) => setOut(toggle(out, seat, 1))} />
			<h3>Bring in</h3>
			<Seats
				names={names}
				seats={outside}
				selected={incoming}
				onPick={(seat) => setIncoming(toggle(incoming, seat, 1))}
			/>
			<button
				type="button"
				className="primary"
				disabled={!out.length || !incoming.length}
				onClick={() => move({ type: "swap", out: out[0], in: incoming[0] })}
			>
				Propose crew B
			</button>
		</>
	);
}

function Vote({ game, move }: StepProps) {
	const [count, setCount] = useState<number | null>(null);
	const [minority, setMinority] = useState<"A" | "B" | null>(null);
	const [seats, setSeats] = useState<number[]>([]);
	const everyone = game.names.map((_, seat) => seat);
	const max = Math.floor(game.names.length / 2);

	useEffect(() => {
		if (!count) return;
		const timer = window.setTimeout(() => setCount(count - 1), 1000);
		return () => window.clearTimeout(timer);
	}, [count]);

	return (
		<>
			<h1>{count === 0 ? "Hands up now" : "Vote for a crew"}</h1>
			<Crews game={game} />
			{count === null && (
				<>
					<p>Everyone votes. On zero, raise one hand for A or two hands for B, all at once.</p>
					<button type="button" className="primary" onClick={() => setCount(3)}>
						Start the countdown
					</button>
				</>
			)}
			{!!count && (
				<p className="ns-count" role="status">
					{count}
				</p>
			)}
			{count === 0 && (
				<>
					<h3>Record the smaller side</h3>
					<p className="muted">Which crew got fewer votes? If it&apos;s a tie, pick either one. Ties go to crew A.</p>
					<div className="ns-seats">
						{(["A", "B"] as const).map((side) => (
							<button
								type="button"
								key={side}
								aria-pressed={minority === side}
								onClick={() => {
									setMinority(side);
									setSeats([]);
								}}
							>
								Crew {side}
							</button>
						))}
					</div>
					{minority && (
						<>
							<h3>Tap only the smaller side: voters for {minority}</h3>
							<p className="muted">If nobody did, leave all names unselected.</p>
							<Seats
								names={game.names}
								selected={seats}
								max={max}
								onPick={(seat) => setSeats(toggle(seats, seat, max))}
							/>
							<button
								type="button"
								className="primary"
								onClick={() =>
									move({
										type: "vote",
										votesB: minority === "B" ? seats : everyone.filter((s) => !seats.includes(s)),
									})
								}
							>
								Record {seats.length} for {minority}, {game.names.length - seats.length} for{" "}
								{minority === "A" ? "B" : "A"}
							</button>
						</>
					)}
				</>
			)}
		</>
	);
}

// Outlives Play, so a visit to rules or settings in the same tab keeps the discussion timer.
let savedClock = { id: "", left: 0, end: null as number | null };

const secondsUntil = (end: number) => Math.max(0, Math.ceil((end - Date.now()) / 1000));

function Clock({ id, minutes, settings }: { id: string; minutes: number; settings: Settings }) {
	const total = Math.round(minutes * 60);
	const [clock, setClock] = useState(() => {
		if (savedClock.id !== id) savedClock = { id, left: total, end: null };
		const { left, end } = savedClock;
		return { left: end === null ? left : secondsUntil(end), end };
	});
	const { left, end } = clock;
	const running = end !== null;
	const set = (next: typeof clock) => {
		savedClock = { id, ...next };
		setClock(next);
	};

	useEffect(() => {
		if (end === null) return;
		const tick = () => {
			const next = secondsUntil(end);
			savedClock = { id, left: next, end: next ? end : null };
			setClock({ left: next, end: savedClock.end });
			if (next) return;
			window.clearInterval(interval);
			feedback(settings, "result");
		};
		const interval = window.setInterval(tick, 250);
		return () => window.clearInterval(interval);
	}, [id, end, settings]);

	const toggleRunning = () => {
		if (running) return set({ left: secondsUntil(end), end: null });
		// A sound started by this tap lets the browser play the expiry sound later.
		feedback(settings, "lead");
		const from = left || total;
		set({ left: from, end: Date.now() + from * 1000 });
	};
	const action = running ? "Pause" : !left ? "Restart" : left < total ? "Resume" : "Start";

	return (
		<fieldset className="ns-clock" aria-label="Discussion timer">
			<span>
				<small>Discussion timer</small>
				<strong role="timer">
					{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Time to decide"}
				</strong>
			</span>
			<button type="button" className="quiet" onClick={toggleRunning}>
				{action} timer
			</button>
		</fieldset>
	);
}

function Floorplan({ game }: { game: Game }) {
	const { guards, thieves } = score(game.rounds);
	const playing = game.phase !== "over" && game.phase !== "result";
	return (
		<div className="ns-floor">
			<ol aria-label="Galleries">
				{galleries.map((gallery, i) => {
					const round = game.rounds[i];
					const state = round
						? round.thefts
							? "robbed"
							: "guarded"
						: playing && i === game.rounds.length
							? "current"
							: "waiting";
					return (
						<li key={gallery} data-state={state} aria-label={`${gallery}: ${state}`}>
							<span aria-hidden="true">{round ? (round.thefts ? "✕" : "✓") : i + 1}</span>
						</li>
					);
				})}
			</ol>
			<p>
				<span>Guards {guards}</span>
				<span>First to 3</span>
				<span>Thieves {thieves}</span>
			</p>
		</div>
	);
}

const tips: Partial<Record<Game["phase"], string>> = {
	roles: "Each player looks at their role alone. Thieves learn who the other thieves are.",
	lead: "Guards want a crew with no thieves. Thieves want one of their own on it, without looking suspicious.",
	swap: "The player after the lead always offers a rival crew, so the table has a real choice.",
	vote: "Votes are public. Remember who backed which crew.",
	action: "Only the crew that won the vote goes in. One steal is enough to lose the gallery.",
	result: "You learn how many cards said Steal, but who played them stays secret until the postgame replay.",
};

function Table({ game, move }: StepProps) {
	const { names, phase } = game;
	const n = names.length;

	if (phase === "intro")
		return (
			<>
				<h1>The museum closes at midnight</h1>
				<p>
					{thiefCount(n)} of you are thieves and the other {n - thiefCount(n)} are guards. Crews of {crewSize(n)} watch
					five galleries, one at a time, and the first side to win three takes the night.
				</p>
				<p>
					<strong>
						Guards win a gallery if every card in the crew says Guard. One Steal card gives it to the thieves.
					</strong>
				</p>
				<ol className="ns-steps">
					<li>The lead proposes a crew.</li>
					<li>The next player swaps one person to make a rival crew.</li>
					<li>Everyone votes, and the winning crew goes in secretly.</li>
				</ol>
				<button type="button" className="primary" onClick={() => move({ type: "next" })}>
					Deal the roles
				</button>
			</>
		);

	if (phase === "roles")
		return (
			<Private name={names[game.index]}>
				<RoleCard game={game} onDone={() => move({ type: "next" })} />
			</Private>
		);

	if (phase === "lead") return <Nominate game={game} move={move} />;
	if (phase === "swap") return <Swap game={game} move={move} />;
	if (phase === "vote") return <Vote game={game} move={move} />;

	if (phase === "decision") {
		const side = picked(game, n);
		return (
			<>
				<h1>Crew {side} won the vote</h1>
				<p>
					A got {n - game.votesB.length}, B got {game.votesB.length}.
				</p>
				<p>
					<strong>Voted B:</strong> {list(game.votesB, names) || "nobody"}
				</p>
				<div className="panel">
					<h3>Going in</h3>
					<p>{list(crew(game, n), names)}</p>
				</div>
				<button type="button" className="primary" onClick={() => move({ type: "next" })}>
					Send in crew {side}
				</button>
				<button type="button" className="quiet" onClick={() => move({ type: "revote" })}>
					Redo the vote
				</button>
			</>
		);
	}

	if (phase === "action") {
		const players = crew(game, n);
		const seat = players[game.index];
		if (seat === undefined)
			return (
				<>
					<h1>All cards are sealed</h1>
					<p>Put the phone in the middle of the table so everyone can see.</p>
					<button type="button" className="primary" onClick={() => move({ type: "next" })}>
						Show what happened
					</button>
				</>
			);
		return (
			<Private name={names[seat]} hold>
				<ActionCards thief={game.thieves.includes(seat)} onSeal={(steal) => move({ type: "card", steal })} />
			</Private>
		);
	}

	const last = game.rounds[game.rounds.length - 1];
	const gallery = galleries[game.rounds.length - 1];
	return (
		<>
			<div className="ns-result" data-lost={last.thefts > 0}>
				<h1>
					{gallery} {last.thefts ? "was robbed" : "is safe"}
				</h1>
				<p>{last.thefts ? `${steals(last.thefts)} in the crew's cards.` : "No steals. Every card said Guard."}</p>
				<p className="muted">
					Crew {picked(last, n)}: {list(crew(last, n), names)}
				</p>
			</div>
			<button type="button" className="primary" onClick={() => move({ type: "next" })}>
				{winner(game.rounds) ? "See who won" : `Pass the lead to ${names[(game.lead + 1) % n]}`}
			</button>
		</>
	);
}

export default function Play({ save, update, go }: PageProps) {
	const [historyOpen, setHistoryOpen] = useState(false);
	const game = save.game;

	if (!game)
		return (
			<div className="ns-table stack">
				<h1>No game on the table</h1>
				<p>Add 5 to 10 players to start the night.</p>
				<button type="button" className="primary" onClick={() => go("setup")}>
					Set up a game
				</button>
			</div>
		);

	const { phase, names, rounds, index, started } = game;
	const move = (next: Move) => update(advanceSave(save, next));
	const screen = `${started}-${phase}-${rounds.length}-${index}`;
	const secret = phase === "roles" || (phase === "action" && index < crew(game, names.length).length);
	const tipRound = phase === "result" ? 1 : 0;
	const tip = game.guided && rounds.length === tipRound ? tips[phase] : undefined;
	const leave = (to: "setup" | "home") => {
		update({ game: null });
		go(to);
	};

	if (phase === "over") {
		const champion = winner(rounds);
		return (
			<div className="ns-table">
				<Fresh key={screen}>
					<h1>The {champion} win the night</h1>
					<Floorplan game={game} />
					<div className="ns-reveal">
						<Emblem thief={champion === "Thieves"} />
						<p>
							<strong>The thieves were {list(game.thieves, names)}.</strong>
						</p>
					</div>
					<button
						type="button"
						className="primary"
						onClick={() => update({ game: newGame(names, false, save.settings.history) })}
					>
						Play again
					</button>
					<div className="row">
						<button type="button" className="secondary" onClick={() => leave("setup")}>
							Change players
						</button>
						<button type="button" className="quiet" onClick={() => leave("home")}>
							Finish
						</button>
					</div>
					<h2>How the night went</h2>
					<Timeline rounds={rounds} names={names} />
				</Fresh>
			</div>
		);
	}

	const clockId = `${started}-${rounds.length}-${save.settings.timer}`;
	const discussing = phase === "lead" || phase === "swap" || phase === "vote";
	const historyShown = game.history === "visible" || (game.history === "optional" && historyOpen);

	return (
		<div className="ns-table stack">
			<Floorplan game={game} />
			{discussing && save.settings.timer > 0 && (
				<Clock key={clockId} id={clockId} minutes={save.settings.timer} settings={save.settings} />
			)}
			<Fresh key={screen}>
				<Table game={game} move={move} />
			</Fresh>
			{tip && <p className="ns-tip">{tip}</p>}
			{!secret && game.history !== "memory" && rounds.length > 0 && (
				<>
					{game.history === "optional" && (
						<button
							type="button"
							className="quiet"
							aria-expanded={historyOpen}
							onClick={() => setHistoryOpen(!historyOpen)}
						>
							{historyOpen ? "Hide history" : "Show history"}
						</button>
					)}
					{historyShown && <Timeline rounds={rounds} names={names} />}
				</>
			)}
		</div>
	);
}
