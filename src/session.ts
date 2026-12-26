import { useEffect, useRef, useState } from "react";
import { feedback, useWakeLock } from "./device";
import { clearDrafts } from "./Setup";
import { fresh, KEY, parseSave, persist } from "./storage";
import type { Nav, Save, Screen, Update } from "./types";

type Issue = "conflict" | "invalid" | "unsaved" | null;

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
		Promise.resolve().then(() => {
			try {
				snapshot.current = localStorage.getItem(KEY);
				setSave(snapshot.current === null ? fresh() : parseSave(snapshot.current));
			} catch {
				setSave(fresh());
				setIssue(snapshot.current === null ? "unsaved" : "invalid");
			}
		});
		if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
			navigator.serviceWorker
				.register("/sw.js")
				.then(() => navigator.serviceWorker.ready)
				.then(() => setOffline(true))
				.catch(() => setOffline(false));
		}
		return () => window.removeEventListener("storage", onChange);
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
		write(next);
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
