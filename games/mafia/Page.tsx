"use client";

import { keepGroup } from "@/lib/hub/scope";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { selectedPlayers } from "@/lib/hub/bridge";
import { playEffect, unlockAudio } from "./audio";
import { How, Learn } from "./Guide";
import { type Config, deal, maxPlayers, update } from "./game";
import { begin, eventTime, result, transition } from "./history";
import { finishVictory, retryVictories, stageVictory, withdrawVictory } from "./pending";
import Play, { AudioControls } from "./Play";
import type { Path } from "./paths";
import { Deal, EndConfirm, Home, Panel } from "./Screens";
import Setup from "./Setup";
import { initial, lifetime, persist, read, type Save } from "./session";

function navigate(path: Path, replace = false) {
	if (path === location.pathname.slice(6)) return;
	if (replace) window.history.replaceState({ from: history.state?.from }, "", keepGroup(`/mafia${path}`));
	else window.history.pushState({ from: location.pathname.slice(6) }, "", keepGroup(`/mafia${path}`));
}
function backTo(path: Path) {
	if (history.state?.from === path) history.back();
	else navigate(path, true);
}
const activePage = (path: string) => path === "/game" || path === "/deal" || path === "/game/sound";

export default function Page() {
	const path = usePathname().slice(6);
	const [roster, setRoster] = useState<string[] | null>(null);
	const countEdited = useRef(false);
	const [loaded, save] = useState<Save | null>(null);
	const [prompt, confirm] = useState<"quit" | "restart" | "redeal" | null>(null);
	const { audio, session, setup } = loaded ?? initial;
	const phase = session?.progress.split(":")[0];
	const gamePath = session && session.index < session.deck.length ? "/deal" : "/game";
	const undecided = phase === "win" && !session?.final;
	const view = path === "/game" ? phase : path === "/deal" ? session?.index : path;
	// Make the winner final. Saving the state again afterwards retires a deal that was kept as a backup.
	const settle = useCallback(async (leaving = false) => {
		const saving = finishVictory(leaving);
		save((current) =>
			current?.session?.progress.startsWith("win:")
				? { ...current, session: { ...current.session, final: true } }
				: current,
		);
		await saving;
		save((current) => current && { ...current });
	}, []);
	useEffect(() => {
		// A reload needs a user gesture to resume speech. Never auto-open a deal.
		let cancelled = false;
		const id = requestAnimationFrame(() => {
			if (activePage(location.pathname.slice(6))) navigate("/home", true);
			const current = read();
			// Normally the queue already has a finished game. A full disk can leave it in the deal instead.
			const last = current.session;
			const recovered = last?.history && result(last.history, last.deck, last.progress, last.activity);
			if (last && recovered) current.session = { ...last, final: true };
			save(current);
			retryVictories(recovered);
			void selectedPlayers()
				.then((players) => {
					if (cancelled) return;
					const names = players.slice(0, maxPlayers).map((p) => p.name);
					setRoster(names);
					if (names.length && !countEdited.current)
						save((latest) =>
							latest && !latest.session ? { ...latest, setup: update(latest.setup, { players: names.length }) } : latest,
						);
				})
				.catch(() => {
					if (!cancelled) setRoster([]);
				});
		});
		const onBack = () => {
			confirm(null);
			unlockAudio();
		};
		const retry = () => {
			if (document.visibilityState === "visible") retryVictories();
		};
		window.addEventListener("pageshow", retry);
		document.addEventListener("visibilitychange", retry);
		window.addEventListener("popstate", onBack);
		if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
			void navigator.serviceWorker.register("/mafia/sw.js").catch(() => {});
		return () => {
			cancelled = true;
			cancelAnimationFrame(id);
			window.removeEventListener("pageshow", retry);
			document.removeEventListener("visibilitychange", retry);
			window.removeEventListener("popstate", onBack);
		};
	}, []);
	useEffect(() => {
		if (loaded) persist(loaded);
	}, [loaded]);
	useEffect(() => {
		// History changes synchronously, but the Next route can still be rendering the old path.
		if (!loaded || !activePage(path) || location.pathname.slice(6) !== path) return;
		if (!session) navigate("/home", true);
		else if (path !== "/game/sound" && path !== gamePath) navigate(gamePath, true);
	}, [path, gamePath, loaded, session]);
	useEffect(() => {
		if (!undecided) return;
		// Browser Back can leave the winner screen without any of its buttons.
		if (!activePage(path)) {
			void settle();
			return;
		}
		const leaving = () => void settle(true);
		// The next page reads history as it opens, so let the save land first.
		const follow = (event: MouseEvent) => {
			const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[href]");
			if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			void Promise.race([settle(true), new Promise((resolve) => setTimeout(resolve, 1500))]).then(() =>
				location.assign(link.href),
			);
		};
		document.addEventListener("click", follow, true);
		window.addEventListener("beforeunload", leaving);
		window.addEventListener("pagehide", leaving);
		return () => {
			document.removeEventListener("click", follow, true);
			window.removeEventListener("beforeunload", leaving);
			window.removeEventListener("pagehide", leaving);
		};
	}, [undecided, path, settle]);
	const activity = session?.activity;
	useEffect(() => {
		if (activity === undefined) return;
		const expires = activity + lifetime;
		const check = () => {
			if (Date.now() < expires) return;
			void finishVictory();
			save((current) => (current?.session?.activity === activity ? { ...current, session: null } : current));
			confirm(null);
		};
		const timer = setTimeout(check, Math.max(0, expires - Date.now()));
		document.addEventListener("visibilitychange", check);
		window.addEventListener("pageshow", check);
		return () => {
			clearTimeout(timer);
			document.removeEventListener("visibilitychange", check);
			window.removeEventListener("pageshow", check);
		};
	}, [activity]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: reset scroll only on a new view
	useEffect(() => {
		window.scrollTo(0, 0);
	}, [view]);

	function start(config: Config, names = roster ?? []) {
		const at = Date.now();
		void finishVictory();
		unlockAudio();
		playEffect("deal", audio.effects);
		save({
			audio,
			setup: config,
			session: {
				config,
				deck: deal(config),
				history: begin(names.slice(0, config.players), config, at),
				index: 0,
				progress: "start",
				activity: at,
			},
		});
		navigate("/deal", true);
	}
	function leave(target: "/home" | "/setup") {
		void finishVictory();
		if (session) save({ audio, session: null, setup });
		navigate(target, activePage(path));
	}
	function resume() {
		retryVictories();
		unlockAudio();
		navigate(gamePath, path === "/game/sound");
	}
	const home = () => backTo("/home");
	const newGame = () => (session && phase !== "win" ? confirm("restart") : leave("/setup"));
	if (prompt && session)
		return (
			<EndConfirm
				restart={prompt !== "quit"}
				cancel={() => {
					if (activePage(path)) unlockAudio();
					else resume();
					confirm(null);
				}}
				confirm={() => {
					confirm(null);
					if (prompt === "redeal") start(setup);
					else leave(prompt === "quit" ? "/home" : "/setup");
				}}
			/>
		);
	if (path === "/how-to-play")
		return (
			<Panel title="How to play" back={home}>
				<How />
			</Panel>
		);
	if (path === "/learn")
		return (
			<Panel title="Learn" back={home}>
				<Learn />
			</Panel>
		);
	if (path === "/settings" || path === "/game/sound")
		return (
			<Panel
				title="Sound"
				back={
					path === "/game/sound"
						? () => {
								unlockAudio();
								backTo(gamePath);
							}
						: home
				}
			>
				<AudioControls audio={audio} onChange={(audio) => save({ audio, session, setup })} />
			</Panel>
		);
	if (path === "/setup" || path === "/setup/rules")
		return (
			<Setup
				key={path}
				custom={path === "/setup/rules"}
				show={(next) => (next ? navigate("/setup/rules") : backTo("/setup"))}
				config={setup}
				onChange={(next) => {
					if (next.players !== setup.players) countEdited.current = true;
					save({ audio, session, setup: next });
				}}
				onDeal={loaded && roster ? () => (session && phase !== "win" ? confirm("redeal") : start(setup)) : undefined}
				back={home}
			/>
		);
	if (activePage(path) && session) {
		const { deck, index, config, progress } = session;
		const exit = () => (phase === "win" ? leave("/home") : confirm("quit"));
		if (index < deck.length)
			return (
				<Deal
					key={index}
					player={session.history?.names[index]}
					deck={deck}
					index={index}
					volume={audio.effects}
					home={exit}
					newGame={newGame}
					next={() => {
						const activity = Date.now();
						const history = session.history;
						const event = {
							at: eventTime(history, activity),
							label: "Card passed",
							detail: `Player ${index + 1} - ${deck[index].name}`,
						};
						save({
							audio,
							setup,
							session: {
								...session,
								index: index + 1,
								history: history && { ...history, events: [...history.events, event] },
								activity,
							},
						});
					}}
				/>
			);
		return (
			<Play
				config={config}
				progress={progress}
				audio={audio}
				advance={(next) => {
					const activity = Date.now();
					const prior = session.history ?? begin([], config, session.activity);
					const events = transition(config, progress, next, eventTime(prior, activity));
					const history = { ...prior, events: [...prior.events, ...events] };
					const latest = { audio, setup, session: { ...session, progress: next, activity, history } };
					const completed = result(history, deck, next, activity);
					if (completed) stageVictory(completed);
					else if (phase === "win") {
						// Put the deal back on disk before its stored result goes away.
						persist(latest);
						withdrawVictory();
					}
					save(latest);
				}}
				final={!!session.final}
				finish={() => void settle()}
				home={exit}
				rematch={() => start(config, session.history?.names)}
				newGame={newGame}
				setup={() => leave("/setup")}
				settings={() => navigate("/game/sound")}
			/>
		);
	}
	return (
		<Home
			play={loaded ? newGame : undefined}
			how={() => navigate("/how-to-play")}
			learn={() => navigate("/learn")}
			settings={() => navigate("/settings")}
			resume={session && phase !== "win" ? resume : undefined}
		/>
	);
}
