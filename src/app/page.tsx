"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { playEffect, unlockAudio } from "../audio";
import { How, Learn } from "../Guide";
import { type Config, deal } from "../game";
import Play, { AudioControls } from "../Play";
import type { Path } from "../paths";
import { Deal, EndConfirm, Home, Panel } from "../Screens";
import Setup from "../Setup";
import { initial, lifetime, persist, read, type Save } from "../session";

function navigate(path: Path, replace = false) {
	if (path === location.pathname) return;
	if (replace) window.history.replaceState({ from: history.state?.from }, "", path);
	else window.history.pushState({ from: location.pathname }, "", path);
}
function backTo(path: Path) {
	if (history.state?.from === path) history.back();
	else navigate(path, true);
}
const activePage = (path: string) => path === "/game" || path === "/deal" || path === "/game/sound";

export default function Page() {
	const path = usePathname();
	const [loaded, save] = useState<Save | null>(null);
	const [prompt, confirm] = useState<"quit" | "restart" | "redeal" | null>(null);
	const { audio, session, setup } = loaded ?? initial;
	const phase = session?.progress.split(":")[0];
	const gamePath = session?.deck.length ? "/deal" : "/game";
	const view = path === "/game" ? phase : path === "/deal" ? session?.index : path;
	useEffect(() => {
		// A reload needs a user gesture to resume speech. Never auto-open a deal.
		const id = requestAnimationFrame(() => {
			if (activePage(location.pathname)) navigate("/", true);
			save(read());
		});
		const onBack = () => {
			confirm(null);
			unlockAudio();
		};
		window.addEventListener("popstate", onBack);
		if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
			void navigator.serviceWorker.register("/sw.js").catch(() => {});
		return () => {
			cancelAnimationFrame(id);
			window.removeEventListener("popstate", onBack);
		};
	}, []);
	useEffect(() => {
		if (loaded) persist(loaded);
	}, [loaded]);
	useEffect(() => {
		// History changes synchronously, but the Next route can still be rendering the old path.
		if (!loaded || !activePage(path) || location.pathname !== path) return;
		if (!session) navigate("/", true);
		else if (path !== "/game/sound" && path !== gamePath) navigate(gamePath, true);
	}, [path, gamePath, loaded, session]);
	const activity = session?.activity;
	useEffect(() => {
		if (activity === undefined) return;
		const expires = activity + lifetime;
		const check = () => {
			if (Date.now() < expires) return;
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

	function start(config: Config) {
		unlockAudio();
		playEffect("deal", audio.effects);
		save({
			audio,
			setup: config,
			session: { config, deck: deal(config), index: 0, progress: "start", activity: Date.now() },
		});
		navigate("/deal", true);
	}
	function leave(target: "/" | "/setup") {
		save({ audio, session: null, setup });
		navigate(target, activePage(path));
	}
	function resume() {
		unlockAudio();
		navigate(gamePath, path === "/game/sound");
	}
	const home = () => backTo("/");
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
					else leave(prompt === "quit" ? "/" : "/setup");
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
				onChange={(setup) => save({ audio, session, setup })}
				onDeal={() => (session && phase !== "win" ? confirm("redeal") : start(setup))}
				back={home}
			/>
		);
	if (activePage(path) && session) {
		const { deck, index, config, progress } = session;
		const exit = () => (phase === "win" ? leave("/") : confirm("quit"));
		if (index < deck.length)
			return (
				<Deal
					key={index}
					deck={deck}
					index={index}
					volume={audio.effects}
					home={exit}
					newGame={newGame}
					next={() => {
						const done = index + 1 === deck.length;
						save({
							audio,
							setup,
							session: { ...session, index: index + 1, deck: done ? [] : deck, activity: Date.now() },
						});
					}}
				/>
			);
		return (
			<Play
				config={config}
				progress={progress}
				audio={audio}
				advance={(progress) => save({ audio, setup, session: { ...session, progress, activity: Date.now() } })}
				home={exit}
				rematch={() => start(config)}
				newGame={newGame}
				setup={() => leave("/setup")}
				settings={() => navigate("/game/sound")}
			/>
		);
	}
	return (
		<Home
			play={newGame}
			how={() => navigate("/how-to-play")}
			learn={() => navigate("/learn")}
			settings={() => navigate("/settings")}
			resume={session && phase !== "win" ? resume : undefined}
		/>
	);
}
