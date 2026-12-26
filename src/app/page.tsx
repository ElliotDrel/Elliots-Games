"use client";

import { useEffect, useState } from "react";
import { type AudioSettings, playEffect, unlockAudio } from "../audio";
import { How, Learn } from "../Guide";
import { type Config, deal, defaults, type Role } from "../game";
import Play, { AudioControls } from "../Play";
import { Deal, EndConfirm, Home, Panel } from "../Screens";
import Setup from "../Setup";

type Screen = "home" | "setup" | "game" | "how" | "learn" | "sound" | "settings" | "exit";
type Session = { config: Config; deck: Role[]; index: number; progress: string };
type Save = { session: Session | null; audio: AudioSettings; setup?: Config };
const key = "mafia-v1";
const initial: Save = { session: null, audio: { voice: 90, ambience: 35, effects: 60 } };

function read(): Save {
	try {
		const save = JSON.parse(localStorage.getItem(key) ?? "null");
		if (
			save?.audio &&
			(!save.session ||
				(save.session.config?.counts && Array.isArray(save.session.deck) && typeof save.session.progress === "string"))
		)
			return save;
	} catch {
		/* Private storage may be unavailable. */
	}
	return initial;
}

export default function Page() {
	const [screen, show] = useState<Screen>("home");
	const [config, configure] = useState(defaults);
	const [saved, save] = useState<Save | null>(null);
	const { audio, session } = saved ?? initial;
	useEffect(() => {
		// Read after hydration, before enabling session writes.
		const id = requestAnimationFrame(() => {
			const snapshot = read();
			if (snapshot.setup?.counts) configure(snapshot.setup);
			save(snapshot);
		});
		if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
			void navigator.serviceWorker.register("/sw.js").catch(() => {});
		return () => cancelAnimationFrame(id);
	}, []);
	useEffect(() => {
		if (!saved) return;
		try {
			const finished = saved.session?.progress.startsWith("win:");
			localStorage.setItem(
				key,
				JSON.stringify({ audio: saved.audio, setup: config, session: finished ? null : saved.session }),
			);
		} catch {
			/* Keep playing in memory. */
		}
	}, [saved, config]);

	const phase = session?.progress.split(":")[0];
	const view = screen === "game" ? (session?.deck.length ? session.index : phase) : screen;
	// biome-ignore lint/correctness/useExhaustiveDependencies: reset scroll only on a new view
	useEffect(() => {
		window.scrollTo(0, 0);
	}, [view]);

	function start(c: Config) {
		unlockAudio();
		playEffect("deal", audio.effects);
		save({ audio, session: { config: c, deck: deal(c), index: 0, progress: "start" } });
		show("game");
	}
	function leave(target: "home" | "setup") {
		save({ audio, session: null });
		configure(session?.config ?? defaults);
		show(target);
	}
	function resume() {
		unlockAudio();
		show("game");
	}
	const home = () => show("home");

	if (screen === "how")
		return (
			<Panel title="How to play" back={home}>
				<How />
			</Panel>
		);
	if (screen === "learn")
		return (
			<Panel title="Learn" back={home}>
				<Learn />
			</Panel>
		);
	if (screen === "settings" || screen === "sound")
		return (
			<Panel title="Sound" back={screen === "sound" ? resume : home}>
				<AudioControls audio={audio} onChange={(audio) => save({ audio, session })} />
			</Panel>
		);
	if (screen === "setup")
		return <Setup config={config} onChange={configure} onDeal={() => start(config)} back={home} />;
	if (screen === "exit") return <EndConfirm cancel={resume} confirm={() => leave("home")} />;
	if (screen === "game" && session) {
		const { deck, index, config, progress } = session;
		const exit = () => (phase === "win" ? leave("home") : show("exit"));
		if (index < deck.length)
			return (
				<Deal
					key={index}
					deck={deck}
					index={index}
					volume={audio.effects}
					home={exit}
					next={() => {
						const done = index + 1 === deck.length;
						save({ audio, session: { ...session, index: index + 1, deck: done ? [] : deck } });
					}}
				/>
			);
		return (
			<Play
				config={config}
				progress={progress}
				audio={audio}
				advance={(progress) => save({ audio, session: { ...session, progress } })}
				home={exit}
				rematch={() => start(config)}
				setup={() => leave("setup")}
				settings={() => show("sound")}
			/>
		);
	}
	return (
		<Home
			play={() => show("setup")}
			how={() => show("how")}
			learn={() => show("learn")}
			settings={() => show("settings")}
			resume={session ? resume : undefined}
		/>
	);
}
