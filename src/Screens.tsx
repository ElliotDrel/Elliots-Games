"use client";

/* eslint-disable @next/next/no-img-element -- static local SVGs */

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { playEffect } from "./audio";
import { type Role, roles } from "./game";

type Action = () => void;

export function Home({
	play,
	how,
	learn,
	settings,
	resume,
}: Record<"play" | "how" | "learn" | "settings", Action> & { resume?: Action }) {
	return (
		<div className="home">
			{/* biome-ignore lint/performance/noImgElement: static local SVG */}
			<img className="cover" src="/art/cover.svg" alt="A figure in a trench coat beneath a moonlit city" />
			<div className="billing">
				<h1 className="title">MAFIA</h1>
				<p className="promise">Everyone plays. Your phone narrates.</p>
				<button type="button" className="primary" onClick={resume ?? play}>
					{resume ? "Resume game" : "Play"}
				</button>
				<nav className="menu" aria-label="Menu">
					<button type="button" className="link" onClick={how}>
						How to play
					</button>
					<button type="button" className="link" onClick={learn}>
						Learn
					</button>
					<button type="button" className="link" onClick={settings}>
						Settings
					</button>
				</nav>
			</div>
		</div>
	);
}

export function Panel({ title, back, children }: { title: string; back: Action; children: ReactNode }) {
	return (
		<section className="panel">
			<header className="bar">
				<button type="button" className="link" onClick={back}>
					Back
				</button>
			</header>
			<h1>{title}</h1>
			{children}
		</section>
	);
}

export function EndConfirm({ cancel, confirm }: { cancel: Action; confirm: Action }) {
	const ref = useRef<HTMLDialogElement>(null);
	const id = useId();

	useEffect(() => {
		const dialog = ref.current;
		dialog?.showModal();
		return () => dialog?.close();
	}, []);

	return (
		<dialog
			ref={ref}
			className="confirm"
			aria-labelledby={`${id}title`}
			aria-describedby={`${id}text`}
			onCancel={(event) => {
				event.preventDefault();
				cancel();
			}}
		>
			<h2 id={`${id}title`}>End this game?</h2>
			<p id={`${id}text`}>All roles and progress will be lost.</p>
			{/* First in order, so the dialog focuses the safe choice. */}
			<button type="button" className="primary" onClick={cancel}>
				Keep playing
			</button>
			<button type="button" className="secondary danger" onClick={confirm}>
				End game
			</button>
		</dialog>
	);
}

const rays = Array.from({ length: 32 }, (_, i) => i * 11.25);
const corners = ["", "translate(200 0) scale(-1 1)", "translate(0 300) scale(1 -1)", "translate(200 300) scale(-1 -1)"];

function CardBack() {
	return (
		<svg className="card-back" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
			<g fill="none" stroke="currentColor" strokeWidth="1">
				<rect x="9" y="9" width="182" height="282" rx="8" strokeWidth="2" />
				<rect x="15" y="15" width="170" height="270" rx="4" strokeWidth="0.6" />
				{corners.map((transform) => (
					<g key={transform} transform={transform}>
						<path d="M15 55C35 55 55 35 55 15M15 45C30 45 45 30 45 15M15 35C25 35 35 25 35 15M15 15L40 40" />
						<circle cx="44" cy="44" r="2.5" fill="currentColor" />
					</g>
				))}
				<g opacity="0.55" strokeWidth="0.7">
					{rays.map((angle, i) => (
						<path key={angle} d={i % 2 ? "M100 96V80" : "M100 96V62"} transform={`rotate(${angle} 100 150)`} />
					))}
				</g>
				<path d="M100 20L112 40L100 60L88 40ZM100 240L112 260L100 280L88 260ZM100 60V74M100 226V240" />
				<circle cx="100" cy="150" r="52" />
				<circle cx="100" cy="150" r="47" strokeDasharray="1 4" strokeWidth="2" />
				<path d="M60 150Q100 108 140 150Q100 192 60 150Z" strokeWidth="1.8" />
				<circle cx="100" cy="150" r="17" />
			</g>
			<path fill="currentColor" d="M100 136C109 145 109 155 100 164C91 155 91 145 100 136Z" />
		</svg>
	);
}

export function Deal({
	deck,
	index,
	next,
	home,
	volume,
}: {
	deck: Role[];
	index: number;
	next: Action;
	home: Action;
	volume: number;
}) {
	const [held, setHeld] = useState(false);
	const [seen, setSeen] = useState(false);
	const role = deck[index];
	const numbered = (role === "Detective" || role === "Doctor") && deck.indexOf(role) !== deck.lastIndexOf(role);
	const name = numbered ? `${role} ${deck.slice(0, index + 1).filter((other) => other === role).length}` : role;

	// Fetch every face up front so a reveal is instant and requests don't depend on whose turn it is.
	useEffect(() => {
		for (const each of new Set(deck)) new Image().src = `/art/${each}.svg`;
	}, [deck]);

	useEffect(() => {
		const hide = () => setHeld(false);
		window.addEventListener("blur", hide);
		window.addEventListener("pagehide", hide);
		document.addEventListener("visibilitychange", hide);
		return () => {
			window.removeEventListener("blur", hide);
			window.removeEventListener("pagehide", hide);
			document.removeEventListener("visibilitychange", hide);
		};
	}, []);

	function reveal() {
		if (held) return;
		setHeld(true);
		setSeen(true);
		playEffect("card", volume);
	}
	const hide = () => setHeld(false);

	return (
		<section className="deal">
			<header className="bar">
				<h1>
					Player {index + 1} of {deck.length}
				</h1>
				<button type="button" className="link" onClick={home}>
					Home
				</button>
			</header>
			<button
				type="button"
				className="hold"
				onPointerDown={(event) => {
					if (event.button !== 0 || !event.isPrimary) return;
					event.currentTarget.focus();
					event.currentTarget.setPointerCapture(event.pointerId);
					reveal();
				}}
				onPointerUp={hide}
				onPointerCancel={hide}
				onLostPointerCapture={hide}
				onBlur={hide}
				onKeyDown={(event) => {
					if (event.key === "Escape") hide();
					if (event.key !== " " && event.key !== "Enter") return;
					event.preventDefault();
					if (!event.repeat) reveal();
				}}
				onKeyUp={(event) => {
					if (event.key === " " || event.key === "Enter") hide();
				}}
				onContextMenu={(event) => event.preventDefault()}
			>
				<span className={held ? "card face" : "card"}>
					{held ? (
						<>
							{/* biome-ignore lint/performance/noImgElement: static local SVG */}
							<img src={`/art/${role}.svg`} alt="" draggable={false} />
							<span className="dossier">
								<strong>{name}</strong>
								<span className={`team ${roles[role].team.toLowerCase()}`}>Team: {roles[role].team}</span>
								<span>{roles[role].goal}</span>
								<span className="ability">{roles[role].ability}</span>
							</span>
						</>
					) : (
						<CardBack />
					)}
				</span>
				<span className="grip">{held ? "Release to hide" : "Hold to reveal"}</span>
			</button>
			<p className="hint">
				{!seen
					? "Make sure only you can see the screen."
					: index === deck.length - 1
						? "Hold again to recheck, then tap Start game."
						: "Tap Next Player before passing the phone."}
			</p>
			<button type="button" className="primary" disabled={!seen || held} onClick={next}>
				{index === deck.length - 1 ? "Start game" : "Next Player"}
			</button>
		</section>
	);
}
