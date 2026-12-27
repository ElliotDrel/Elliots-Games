"use client";

import { type ReactNode, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { type AudioSettings, ambience, defaultAudio, playCue, playEffect, unlockAudio } from "./audio";
import { balance, type Config } from "./game";
import { type Cue, dawn, nightScript } from "./script";
import "./play.css";

export type { AudioSettings };

type Phase = "start" | "night" | "day" | "vote" | "out" | "hand" | "end" | "win";
// a: hands-free first night, g: step by step, s: one-page script
type Mode = "a" | "g" | "s";
type State = { phase: Phase; round: number; mode: Mode; index: number; extra: string; paused: boolean };

type Props = {
	config: Config;
	progress: string;
	advance: (next: string) => void;
	final: boolean;
	finish: () => void;
	home: () => void;
	rematch: () => void;
	setup: () => void;
	newGame: () => void;
	settings: () => void;
	audio: AudioSettings;
};

const phases: Phase[] = ["start", "night", "day", "vote", "out", "hand", "end", "win"];

// progress is "phase:round:mode:index:extra:paused". index is the night line, or seconds of discussion used.
function parse(progress: string, auto: boolean): State {
	const [phase, round, mode, index, extra = "", paused] = progress.split(":");
	return {
		phase: phases.find((p) => p === phase) ?? "start",
		round: Number(round) || 1,
		mode: mode === "g" || mode === "s" ? mode : auto ? "a" : "g",
		index: Number(index) || 0,
		extra,
		paused: paused === "1",
	};
}

const winCheck = "Narrator: check for a winner. No Mafia left, or Mafia equal to or outnumbering everyone else?";

const encode = ({ phase, round, mode, index, extra, paused }: State) =>
	[phase, round, mode, index, extra, paused ? 1 : 0].join(":");

export default function Play({
	config,
	progress,
	advance,
	final,
	finish,
	home,
	rematch,
	setup,
	newGame,
	settings,
	audio,
}: Props) {
	const state = parse(progress, config.auto);
	const { phase, round, mode, index, extra, paused } = state;
	const speak = mode !== "s";

	// The dawn call plays only on the way out of a night, never on the way back to a day.
	const [greet, setGreet] = useState(false);
	const go = (changes: Partial<State>) => {
		if (changes.phase) setGreet(phase === "night" && changes.phase === "day");
		advance(encode({ ...state, index: 0, extra: "", paused: false, ...changes }));
	};
	const startNight = (n: number, nextMode: Mode = mode) => {
		unlockAudio();
		playEffect("night", audio.effects);
		go({ phase: "night", round: n, mode: nextMode });
	};
	const wake = () => {
		playEffect("dawn", audio.effects);
		go({ phase: "day" });
	};
	const endGame = () => go({ phase: "end", index, paused, extra: phase });
	const declare = (winner: string) => {
		unlockAudio();
		playEffect("victory", audio.effects);
		// The interrupted phase rides along so the winner can be changed without losing it.
		go({ phase: "win", index, paused, extra: `${winner}.${extra}` });
	};

	useWakeLock(phase !== "win");

	const [samples, setSamples] = useState(0);
	const sample = phase === "start" && samples > 0 ? nightScript(config, 1)[0] : undefined;
	useCue(sample, audio.voice, samples);

	// The first day of an app-narrated game must produce the person who takes the phone.
	const needsNarrator = config.auto && mode === "a";

	// Muting is the player's choice: offer the Sound screen rather than switching voice back on for them.
	const turnOnVoice = () => {
		unlockAudio();
		settings();
	};

	let screen: ReactNode;
	if (phase === "night") {
		screen = (
			<Night
				key={`${round}-${mode}`}
				config={config}
				audio={audio}
				round={round}
				mode={mode}
				index={index}
				paused={paused}
				setPaused={(value) => go({ index, paused: value })}
				setIndex={(i) => go({ index: i, paused })}
				wake={wake}
			/>
		);
	} else if (phase === "day") {
		screen = (
			<Day
				key={round}
				config={config}
				audio={audio}
				round={round}
				speak={speak}
				greet={greet}
				check={mode !== "a"}
				announce={round > 1 || config.firstKill}
				used={index}
				setUsed={(seconds) => go({ index: seconds })}
				vote={() => go({ phase: "vote", index })}
				endGame={endGame}
			/>
		);
	} else if (phase === "vote") {
		screen = (
			<>
				<Poster title="Vote" note="Count to three, then everyone points at once." />
				<p className="play-tip">Tied? You can let the tied players speak once more, then run off between just them.</p>
				<div className="play-actions">
					<button type="button" className="primary" onClick={() => go({ phase: "out", index })}>
						Someone was voted out
					</button>
					{needsNarrator ? (
						<p className="play-tip">The first vote has to eliminate someone. They’ll run the rest of the game.</p>
					) : (
						<button type="button" className="secondary" onClick={() => startNight(round + 1)}>
							No one is out, start night {round + 1}
						</button>
					)}
					<button type="button" className="link" onClick={() => go({ phase: "day", index })}>
						Back to discussion
					</button>
				</div>
			</>
		);
	} else if (phase === "out") {
		screen = (
			<>
				<Poster title="Voted out" />
				<ul className="play-list">
					{config.lastWords && <li>Let them give their last words.</li>}
					<li>
						{config.reveal
							? "They reveal their role."
							: needsNarrator
								? "Their role stays secret."
								: "They whisper their role to the narrator."}
					</li>
					<li>
						{needsNarrator
							? "They narrate from here, without hinting at roles."
							: "They stay silent for the rest of the game."}
					</li>
					{config.counts.Jester > 0 && <li>If they were the Jester, the Jester wins.</li>}
					{needsNarrator ? (
						!config.reveal && <li>If you were the last Mafia, say so. Town wins.</li>
					) : (
						<li>{winCheck}</li>
					)}
				</ul>
				<div className="play-actions">
					{needsNarrator ? (
						<Guarded onClick={() => go({ phase: "hand", index })}>Hand them the phone</Guarded>
					) : (
						<Guarded onClick={() => startNight(round + 1)}>Start night {round + 1}</Guarded>
					)}
					<button type="button" className="secondary" onClick={endGame}>
						The game is over
					</button>
					<button type="button" className="link" onClick={() => go({ phase: "vote", index })}>
						Back to the vote
					</button>
				</div>
			</>
		);
	} else if (phase === "hand") {
		screen = (
			<>
				<Poster title="You're the narrator" note="You're out of the game. Don't give anything away." />
				<div className="play-actions">
					<button type="button" className="primary" onClick={() => startNight(round + 1, "s")}>
						Take over
					</button>
					<p className="play-tip">You read each night from a one-page script.</p>
					<button
						type="button"
						className="secondary"
						onClick={audio.voice ? () => startNight(round + 1, "g") : turnOnVoice}
					>
						{audio.voice ? "Keep auto-narration" : "Turn on voice"}
					</button>
					<p className="play-tip">
						{audio.voice ? "The phone speaks. You tap Next after each action." : "Narrator voice is off."}
					</p>
					<button type="button" className="link" onClick={() => go({ phase: "out", index })}>
						Back
					</button>
				</div>
			</>
		);
	} else if (phase === "end") {
		const back = phases.find((p) => p === extra) ?? "day";
		screen = (
			<>
				<Poster title="Who won?" note="Have players say their roles, then pick the winner." />
				<ul className="play-list">
					<li>Town wins when all Mafia are out.</li>
					<li>Mafia wins when they equal or outnumber everyone else.</li>
					{config.counts.Jester > 0 && <li>Jester wins only if voted out.</li>}
				</ul>
				<div className="play-actions">
					<button type="button" className="secondary" onClick={() => declare("Town")}>
						Town wins
					</button>
					<button type="button" className="secondary" onClick={() => declare("Mafia")}>
						Mafia wins
					</button>
					{config.counts.Jester > 0 && (
						<button type="button" className="secondary" onClick={() => declare("Jester")}>
							Jester wins
						</button>
					)}
					<button type="button" className="link" onClick={() => go({ phase: back, index, paused })}>
						Keep playing
					</button>
				</div>
			</>
		);
	} else if (phase === "win") {
		const [winner, from] = extra.split(".");
		screen = (
			<div className={`play-win play-win-${winner.toLowerCase()}`}>
				<Poster
					title={`${winner} wins`}
					note={
						winner === "Town"
							? "Every last Mafia is gone."
							: winner === "Mafia"
								? "They equal or outnumber everyone else."
								: "Voted out, exactly as planned."
					}
				/>
				<div className="play-actions">
					<button type="button" className="primary" onClick={rematch}>
						Rematch
					</button>
					<button type="button" className="secondary" onClick={setup}>
						Change setup
					</button>
					{/* Stays in place once used, so a second tap cannot land on Home. */}
					<button type="button" className="secondary" disabled={final} onClick={finish}>
						{final ? "Winner is final" : "Save result"}
					</button>
					{!final && (
						<>
							<p className="play-tip">You can change the winner until you save or leave this screen.</p>
							<button type="button" className="link" onClick={() => go({ phase: "end", index, paused, extra: from })}>
								Change winner
							</button>
						</>
					)}
					<button type="button" className="link" onClick={home}>
						Home
					</button>
				</div>
			</div>
		);
	} else {
		screen = (
			<>
				<Poster
					title="Night falls"
					note={
						config.auto
							? "Turn off silent mode, turn the volume up and put the phone in the middle. It runs the first night by itself."
							: `${config.narrator ? "Narrator" : "Volunteer narrator"}, keep the phone. Choose how to run the night.`
					}
				/>
				{config.auto && !audio.voice && (
					<p className="play-warning" role="alert">
						Narrator voice is off, so nobody will hear the cues. Turn it on in Sound before starting.
					</p>
				)}
				<div className="play-actions">
					{config.auto ? (
						<>
							<button type="button" className="primary" disabled={!audio.voice} onClick={() => startNight(1, "a")}>
								Start the first night
							</button>
							<button
								type="button"
								className="secondary"
								onClick={() => {
									unlockAudio();
									if (audio.voice) setSamples(samples + 1);
									else settings();
								}}
							>
								{audio.voice ? "Hear a sample cue" : "Turn on voice"}
							</button>
						</>
					) : (
						<>
							<button type="button" className="primary" onClick={() => startNight(1, "s")}>
								Take the phone
							</button>
							<p className="play-tip">You read each night from a one-page script.</p>
							<button
								type="button"
								className="secondary"
								onClick={audio.voice ? () => startNight(1, "g") : turnOnVoice}
							>
								{audio.voice ? "Use phone narration" : "Turn on voice"}
							</button>
							<p className="play-tip">
								{audio.voice ? "The phone speaks. You tap Next after each action." : "Narrator voice is off."}
							</p>
						</>
					)}
				</div>
			</>
		);
	}

	const playing = phase !== "start" && phase !== "hand" && phase !== "win";
	const switchNarrator = () => {
		unlockAudio();
		go({ mode: mode === "s" ? "g" : "s", index, paused, extra });
	};

	return (
		<div className="play">
			<nav className="bar" aria-label="Game">
				<button type="button" className="link" onClick={settings}>
					Sound
				</button>
				{phase !== "win" && (
					<button type="button" className="link" onClick={newGame}>
						New game
					</button>
				)}
				{phase !== "end" && phase !== "win" && (
					<button type="button" className="link" onClick={endGame}>
						End game
					</button>
				)}
				{phase !== "win" && (
					<button type="button" className="link" onClick={home}>
						Quit
					</button>
				)}
			</nav>
			{phase !== "win" && <Rounds config={config} phase={phase === "end" ? extra : phase} round={round} />}
			{playing && mode !== "a" && (
				<div className="play-narrator">
					<span>
						{mode === "s" ? "You’re narrating" : audio.voice ? "Phone is narrating" : "Narrator voice is off"}
					</span>
					<button
						type="button"
						className="secondary"
						onClick={mode === "s" && !audio.voice ? turnOnVoice : switchNarrator}
					>
						{mode !== "s" ? "Read it myself" : audio.voice ? "Use phone voice" : "Turn on voice"}
					</button>
				</div>
			)}
			{screen}
		</div>
	);
}

// A round is one night and the day after it. The total is a guess, so longer games grow the track.
function Rounds({ config, phase, round }: { config: Config; phase: string; round: number }) {
	const estimate = balance(config).rounds;
	const done = phase === "out" || phase === "hand" ? round : round - 1;
	const now = `${phase === "night" || phase === "start" ? "Night" : "Day"} ${round}`;
	const count =
		done > estimate
			? `${done} rounds done, past the estimate of ${estimate}`
			: `${done} of about ${estimate} rounds done`;
	return (
		<div className="play-rounds">
			<p>{`${now}: ${count}`}</p>
			<div aria-hidden="true">
				{Array.from({ length: Math.max(estimate, round) }, (_, i) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: identical segments that never reorder
					<span key={i} className={i < done ? "done" : i === round - 1 ? "now" : undefined} />
				))}
			</div>
		</div>
	);
}

// Primary button that ignores taps left over from the previous screen.
function Guarded({ onClick, children }: { onClick: () => void; children: ReactNode }) {
	const [ready, setReady] = useState(false);
	useEffect(() => {
		const timeout = setTimeout(() => setReady(true), 600);
		return () => clearTimeout(timeout);
	}, []);
	return (
		<button type="button" className="primary" disabled={!ready} onClick={onClick}>
			{children}
		</button>
	);
}

function Poster({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
	return (
		<header className="play-poster">
			<h1>{title}</h1>
			{note && <p>{note}</p>}
			{children}
		</header>
	);
}

type NightProps = {
	config: Config;
	audio: AudioSettings;
	round: number;
	mode: Mode;
	index: number;
	paused: boolean;
	setPaused: (paused: boolean) => void;
	setIndex: (index: number) => void;
	wake: () => void;
};

function Night({ config, audio, round, mode, index, paused, setPaused, setIndex, wake }: NightProps) {
	const cues = useMemo(() => nightScript(config, round), [config, round]);
	const at = Math.min(index, cues.length - 1);
	const last = at === cues.length - 1;
	const [replay, setReplay] = useState(0);
	const script = mode === "s";
	const next = () => (last ? wake() : setIndex(at + 1));

	useEffect(() => {
		if (!script && !paused) return ambience(audio.ambience);
	}, [script, paused, audio.ambience]);

	useCue(script || paused ? undefined : cues[at], audio.voice, replay, mode === "a" ? next : undefined);

	const repeat = () => {
		unlockAudio();
		setPaused(false);
		setReplay((n) => n + 1);
	};
	if (script) {
		return (
			<>
				<h2>Night {round} script</h2>
				<p className="play-tip">
					Read the large lines aloud and keep the reminders to yourself. Call every role, even if that player is out.
				</p>
				<ol className="play-script">
					{cues.map((cue, i) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: a script never reorders, and lines can repeat
						<li key={i} aria-current={i === at ? "step" : undefined}>
							<button type="button" onClick={() => setIndex(i)}>
								<span>{cue.line}</span>
								{cue.hint && <small>{cue.hint}</small>}
							</button>
						</li>
					))}
				</ol>
				<div className="play-actions">
					<button type="button" className="primary" onClick={wake}>
						Wake the town
					</button>
				</div>
			</>
		);
	}

	const cue = cues[at];
	return (
		<>
			<div className="play-poster play-night">
				<h2>
					Night {round}
					{paused && ", paused"}
				</h2>
				<p className="play-line" aria-live="polite">
					{cue.line}
				</p>
				<progress max={cues.length} value={at + 1} aria-label="Night progress" />
			</div>
			{mode === "g" && at === 0 && <p className="play-tip">Call every role, even if that player is out.</p>}
			{mode === "g" && cue.hint && <p className="play-tip">{cue.hint}</p>}
			<div className="play-actions">
				{mode === "g" && (
					<button
						type="button"
						className="primary"
						onClick={() => {
							unlockAudio();
							next();
						}}
					>
						{last ? "Wake the town" : "Next"}
					</button>
				)}
				<div className="play-pair">
					<button type="button" className="secondary" onClick={repeat}>
						Repeat
					</button>
					<button
						type="button"
						className="secondary"
						onClick={() => {
							unlockAudio();
							setPaused(!paused);
						}}
					>
						{paused ? "Resume" : "Pause"}
					</button>
				</div>
				{mode === "g" && at > 0 && (
					<button type="button" className="link" onClick={() => setIndex(at - 1)}>
						Previous line
					</button>
				)}
			</div>
		</>
	);
}

type DayProps = {
	config: Config;
	audio: AudioSettings;
	round: number;
	speak: boolean;
	greet: boolean;
	check: boolean;
	announce: boolean;
	used: number;
	setUsed: (seconds: number) => void;
	vote: () => void;
	endGame: () => void;
};

function Day({ config, audio, round, speak, greet, check, announce, used, setUsed, vote, endGame }: DayProps) {
	const cue = useMemo(() => dawn(config, round), [config, round]);
	const [request, setRequest] = useState(greet ? 1 : 0);
	// A human narrator drops any pending call, so handing back to the phone stays quiet.
	if (!speak && request) setRequest(0);
	const [running, setRunning] = useState(false);
	const left = Math.max(0, config.timer - used);

	useCue(speak && request ? cue : undefined, audio.voice, request);

	const tick = useEffectEvent(() => {
		if (left === 1) playEffect("bell", audio.effects);
		setUsed(used + 1);
	});
	useEffect(() => {
		if (!running || left === 0) return;
		const timeout = setTimeout(tick, 1000);
		return () => clearTimeout(timeout);
	}, [running, left]);

	return (
		<>
			<Poster title={`Day ${round}`} note={cue.line}>
				{speak && (
					<button
						type="button"
						className="link"
						onClick={() => {
							unlockAudio();
							setRequest(request + 1);
						}}
					>
						Repeat
					</button>
				)}
			</Poster>
			{announce && (
				<section>
					<h2>Announce last night</h2>
					<ul className="play-list">
						<li>Say who was eliminated, or that everyone survived.</li>
						<li>
							{config.reveal
								? "Anyone eliminated reveals their role."
								: "Anyone eliminated whispers their role to the narrator."}
						</li>
						{config.lastWords && <li>Give them a moment for last words.</li>}
						{check && <li>{winCheck}</li>}
					</ul>
					{cue.hint && <p className="play-tip">{cue.hint}</p>}
					<button type="button" className="link" onClick={endGame}>
						That ended the game
					</button>
				</section>
			)}
			{config.timer > 0 ? (
				<div className="play-timer">
					<span role="timer">
						{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
					</span>
					{left > 0 ? (
						<button
							type="button"
							className="secondary"
							onClick={() => {
								unlockAudio();
								setRunning(!running);
							}}
						>
							{running ? "Pause timer" : used ? "Resume timer" : "Start timer"}
						</button>
					) : (
						<>
							<strong>Time to vote</strong>
							<button
								type="button"
								className="secondary"
								onClick={() => {
									unlockAudio();
									setUsed(0);
									setRunning(true);
								}}
							>
								Restart timer
							</button>
						</>
					)}
				</div>
			) : (
				<p className="play-tip">Talk it out. Vote when the table is ready.</p>
			)}
			<div className="play-actions">
				<button type="button" className="primary" onClick={vote}>
					Go to the vote
				</button>
			</div>
		</>
	);
}

// Speaks a cue. With `then`, moves on by itself once the line and its pause are over.
function useCue(cue: Cue | undefined, volume: number, replay: number, then?: () => void) {
	const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
	const finished = useEffectEvent((wait: number) => {
		if (then) timeout.current = setTimeout(then, wait);
	});
	// Callers may hand in a fresh object each render, so restart only when the words change.
	const line = cue?.line;
	const play = useEffectEvent(() => cue && playCue(cue, volume, () => finished(cue.wait)));

	// biome-ignore lint/correctness/useExhaustiveDependencies: volume and replay restart the line on purpose
	useEffect(() => {
		if (line === undefined) return;
		const stop = play();
		return () => {
			stop?.();
			clearTimeout(timeout.current);
		};
	}, [line, volume, replay]);
}

// A sleeping screen would cut off the narration.
function useWakeLock(active: boolean) {
	useEffect(() => {
		if (!active || !("wakeLock" in navigator)) return;
		let lock: WakeLockSentinel | undefined;
		let done = false;
		const request = () => {
			if (document.visibilityState !== "visible") return;
			navigator.wakeLock.request("screen").then(
				(next) => {
					if (done) void next.release();
					else lock = next;
				},
				() => {},
			);
		};
		request();
		document.addEventListener("visibilitychange", request);
		return () => {
			done = true;
			document.removeEventListener("visibilitychange", request);
			void lock?.release();
		};
	}, [active]);
}

const channels = [
	["voice", "Narrator voice"],
	["ambience", "Night ambience"],
	["effects", "Sound effects"],
] as const;

export function AudioControls({ audio, onChange }: { audio: AudioSettings; onChange: (a: AudioSettings) => void }) {
	return (
		<div className="play-audio">
			{channels.map(([key, label]) => (
				<label key={key} className="play-switch">
					<span>{label}</span>
					<input
						type="checkbox"
						// biome-ignore lint/a11y/useAriaPropsForRole: A native checkbox already exposes its checked state to role="switch"; aria-checked would only duplicate it.
						role="switch"
						checked={audio[key] > 0}
						onChange={(e) => {
							unlockAudio();
							onChange({ ...audio, [key]: e.target.checked ? defaultAudio[key] : 0 });
						}}
					/>
				</label>
			))}
		</div>
	);
}
