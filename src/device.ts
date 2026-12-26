import { useEffect } from "react";
import type { Game, Settings } from "./types";

let context: AudioContext | undefined;
// Every private handoff makes the same short click, irrespective of the card.
export function feedback(settings: Settings, phase: Game["phase"]) {
	try {
		if (settings.haptics) navigator.vibrate?.(15);
		if (!settings.sound || !window.AudioContext) return;
		context ??= new AudioContext();
		if (context.state === "suspended") void context.resume().catch(() => {});
		const tone = context.createOscillator(),
			volume = context.createGain();
		const t = context.currentTime;
		const reveal = phase === "over" || phase === "result";
		tone.frequency.value = reveal ? 620 : 370;
		volume.gain.setValueAtTime(0.08, t);
		volume.gain.exponentialRampToValueAtTime(0.0001, t + (reveal ? 0.3 : 0.06));
		tone.connect(volume).connect(context.destination);
		tone.start();
		tone.stop(t + 0.32);
	} catch {
		/* Device effects never block a move. */
	}
}

export function useWakeLock(enabled: boolean) {
	useEffect(() => {
		if (!enabled || !navigator.wakeLock) return;
		let disposed = false;
		let lock: WakeLockSentinel | undefined;
		async function acquire() {
			if (document.hidden || (lock && !lock.released)) return;
			try {
				lock = await navigator.wakeLock.request("screen");
				if (disposed) await lock.release();
			} catch {
				/* Power saving mode can refuse the request. */
			}
		}
		void acquire();
		document.addEventListener("visibilitychange", acquire);
		return () => {
			disposed = true;
			document.removeEventListener("visibilitychange", acquire);
			void lock?.release().catch(() => {});
		};
	}, [enabled]);
}
