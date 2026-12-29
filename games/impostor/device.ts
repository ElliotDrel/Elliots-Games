import { useEffect } from "react";

let audio: AudioContext | undefined;

/** Browsers only allow the alarm if a tap started audio first. */
export function unlockAudio() {
  try {
    audio ??= new AudioContext();
    void audio.resume().catch(() => {});
  } catch {
    // The screen still shows that time is up.
  }
}

export function alarm() {
  navigator.vibrate?.([200, 100, 200]);
  if (audio?.state !== "running") return;
  for (const delay of [0, 0.25, 0.5]) {
    const at = audio.currentTime + delay;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 520;
    volume.gain.setValueAtTime(0.15, at);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.2);
  }
}

export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !navigator.wakeLock) return;
    let done = false;
    let requesting = false;
    let lock: WakeLockSentinel | undefined;
    let retry: number | undefined;
    const acquire = async () => {
      if (done || requesting || document.hidden || (lock && !lock.released)) return;
      requesting = true;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (done) await lock.release();
        else lock.addEventListener("release", released, { once: true });
      } catch {
        // Low power mode can refuse.
      } finally {
        requesting = false;
      }
    };
    const released = () => {
      // Avoid a tight loop when the OS immediately revokes a new lock.
      if (!done && !document.hidden) retry = window.setTimeout(acquire, 1000);
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      done = true;
      window.clearTimeout(retry);
      lock?.removeEventListener("release", released);
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release().catch(() => {});
    };
  }, [enabled]);
}

/** Runs `hide` as soon as the phone locks, the app switches or the page goes away. */
export function useConceal(hide: () => void) {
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
