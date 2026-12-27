import { useEffect, useRef, useState } from "react";
import { recordMatch, selectedPlayers } from "@/lib/hub/bridge";
import { feedback, useWakeLock } from "./device";
import { completedMatch } from "./engine";
import { prepareOffline } from "@/games/offline/prepare";
import { clearDrafts, seedTable } from "./Setup";
import { fresh, KEY, parseSave, persist } from "./storage";
import type { Nav, Save, Screen, Update } from "./types";

type Issue = "conflict" | "invalid" | "unsaved" | null;

async function publish(match: NonNullable<ReturnType<typeof completedMatch>>) {
	try {
		await recordMatch(match);
	} catch {
		/* The local result remains available if the hub is unavailable. */
	}
}

export function useSession() {
	const [save, setSave] = useState<Save | null>(null);
	const [issue, setIssue] = useState<Issue>(null);
	const [screen, setScreen] = useState<Screen>("home");
	const [offline, setOffline] = useState(false);
	const trail = useRef<Screen[]>([]);
	const snapshot = useRef<string | null>(null);

	useEffect(() => {
		function onChange(e: StorageEvent) {
			if (e.key === null || e.key === KEY) setIssue("conflict");
		}
		window.addEventListener("storage", onChange);
		// Read the browser profile after hydration. Never overwrite a failed import.
		let disposed = false;
		Promise.resolve().then(async () => {
			if (disposed) return;
			try {
				snapshot.current = localStorage.getItem(KEY);
				const initial = snapshot.current === null ? fresh() : parseSave(snapshot.current);
				if (!initial.game) {
					try {
						const players = await selectedPlayers();
						if (disposed) return;
						const group = initial.groups.find((group) => group.id === initial.current);
						if (group)
							seedTable(
								group,
								players.map((p) => p.name.trim()),
							);
					} catch {
						/* Local play works without the hub. */
					}
				}
				if (!disposed) setSave(initial);
			} catch {
				setSave(fresh());
				setIssue(snapshot.current === null ? "unsaved" : "invalid");
			}
		});
		if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
			void prepareOffline("night-shift")
				.then(() => setOffline(true))
				.catch(() => setOffline(false));
		}
		return () => {
			disposed = true;
			window.removeEventListener("storage", onChange);
		};
	}, []);

	useWakeLock(screen === "play" && !!save?.settings.awake);
	const game = save?.game;

	function write(next: Save) {
		try {
			if (localStorage.getItem(KEY) !== snapshot.current) {
				setIssue("conflict");
				return;
			}
			persist(next);
			snapshot.current = JSON.stringify(next);
			setIssue(null);
		} catch {
			setIssue("unsaved");
		}
		setSave(next);
		return true;
	}

	const update: Update = (patch) => {
		if (!save || issue === "conflict" || issue === "invalid") return;
		// A full import or reset also replaces the navigation context.
		if (patch.version) {
			clearDrafts();
			trail.current = [];
		} else if (game && patch.current && patch.current !== save.current) return;
		const next = { ...save, ...patch };
		if (patch.game && !patch.version) {
			feedback(next.settings, patch.game.phase);
			window.scrollTo(0, 0);
		}
		if (write(next) && !patch.version && game?.phase === "result" && patch.game?.phase === "over") {
			const match = completedMatch(patch.game);
			if (match) void publish(match);
		}
	};

	const go: Nav = (next) => {
		window.scrollTo(0, 0);
		if (next === "play" || next === "home" || (screen === "play" && next === "setup")) trail.current = [];
		else trail.current.push(screen);
		setScreen(next);
	};
	function back() {
		window.scrollTo(0, 0);
		const target = trail.current.pop() ?? "home";
		if (screen === "play" && game?.phase === "over") update({ game: null });
		setScreen(target);
	}

	function recover() {
		if (snapshot.current === null) return;
		const a = document.createElement("a");
		a.href = URL.createObjectURL(new Blob([snapshot.current], { type: "application/json" }));
		a.download = "night-shift-unreadable.json";
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 60000);
	}
	function startFresh() {
		if (issue === "invalid") write(fresh());
	}
	return { save, issue, update, go, screen, back, recover, startFresh, offline };
}
