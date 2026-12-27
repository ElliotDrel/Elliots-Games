"use client";

import { type ReactNode, useRef, useState } from "react";
import { Lettering, Poster } from "./Art";
import type { PageProps, Screen } from "./types";

type Props = PageProps & { screen: Screen; children: ReactNode; back: () => void; offline: boolean };

const TITLES: Record<Exclude<Screen, "home">, string> = {
	setup: "New game",
	play: "Night Shift",
	groups: "Groups & history",
	settings: "Settings",
	rules: "How to play",
};

function Home({ save, update, go, offline }: Omit<Props, "screen" | "children" | "back">) {
	const [ending, setEnding] = useState(false);
	const active = save.game !== null;
	// A finished game is already archived, so leaving it loses nothing and needs no confirmation.
	const over = save.game?.phase === "over";
	const restoreFocus = useRef(false);
	const keepGame = () => {
		restoreFocus.current = true;
		setEnding(false);
	};
	return (
		<main className="home">
			<div className="poster">
				<header className="masthead">
					<h1 aria-label="Night Shift">
						<Lettering word="NIGHT" />
						<Lettering word="SHIFT" />
					</h1>
					<p>A museum heist for 5 to 10 players and one phone</p>
				</header>
				<div className="scene">
					<Poster />
				</div>
				<nav className="home-controls" aria-label="Main menu">
					{ending ? (
						<div
							className="confirm"
							role="alertdialog"
							aria-label="End game"
							onKeyDown={(event) => event.key === "Escape" && keepGame()}
						>
							<p>End this game? Its progress will be lost.</p>
							<div className="row">
								{/* biome-ignore lint/a11y/noAutofocus: Focus guard for a destructive prompt. The safe "Keep game" action takes focus so a stray Enter or tap cannot end the game. */}
								<button type="button" className="secondary" onClick={keepGame} autoFocus>
									Keep game
								</button>
								<button
									type="button"
									className="primary"
									onClick={() => {
										update({ game: null });
										setEnding(false);
									}}
								>
									End game
								</button>
							</div>
						</div>
					) : (
						<>
							<button type="button" className="primary play" onClick={() => go(active ? "play" : "setup")}>
								{over ? "View result" : active ? "Resume game" : "Play"}
							</button>
							<div className="links">
								<button type="button" onClick={() => go("rules")}>
									How to play
								</button>
								{!active && (
									<button type="button" onClick={() => go("groups")}>
										Groups &amp; history
									</button>
								)}
								<button type="button" onClick={() => go("settings")}>
									Settings
								</button>
								{active && (
									<button
										type="button"
										ref={(button) => {
											if (button && restoreFocus.current) {
												restoreFocus.current = false;
												button.focus();
											}
										}}
										onClick={() => (over ? update({ game: null }) : setEnding(true))}
									>
										{over ? "Finish game" : "End game"}
									</button>
								)}
							</div>
						</>
					)}
					{offline && <p className="offline">Ready to play offline</p>}
				</nav>
			</div>
		</main>
	);
}

export default function Shell({ screen, children, back, ...props }: Props) {
	if (screen === "home") return <Home {...props} />;
	const reference = screen === "rules" || screen === "settings";
	return (
		<div className="interior">
			<header className="topbar">
				<button type="button" className="quiet" onClick={back}>
					Back
				</button>
				<span className="topbar-title">{TITLES[screen]}</span>
				<div className="topbar-tools">
					{!reference && (
						<>
							<button type="button" className="quiet" aria-label="How to play" onClick={() => props.go("rules")}>
								<svg viewBox="0 0 24 24" aria-hidden="true">
									<circle cx="12" cy="12" r="9.5" />
									<path d="M9.2 9.3a2.8 2.8 0 1 1 4 2.6q-1.2.6-1.2 2.1M12 17v.5" />
								</svg>
							</button>
							<button type="button" className="quiet" aria-label="Settings" onClick={() => props.go("settings")}>
								<svg viewBox="0 0 24 24" aria-hidden="true">
									<path d="M4 7h16M4 17h16" />
									<circle cx="9" cy="7" r="2.6" />
									<circle cx="15" cy="17" r="2.6" />
								</svg>
							</button>
						</>
					)}
				</div>
			</header>
			<main className="content">{children}</main>
		</div>
	);
}
