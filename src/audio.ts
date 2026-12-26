import type { Cue } from "./script";

export type AudioSettings = { voice: number; ambience: number; effects: number };

// Millisecond boundaries in the one offline recording. Spoken numbers 1–50
// follow the script so a second Doctor can be called without a second take.
const phrases = [
	"close",
	"meet",
	"kill",
	"boss",
	"sleep",
	"Detective",
	"Doctor",
	"investigate",
	"protect",
	"guard",
	"shoot",
	"wake",
	"discuss",
];
const boundaries = [
	0, 2482, 6905, 12339, 14880, 16246, 17345, 18299, 22582, 26623, 32040, 37844, 40257, 42019, 42859, 43555, 44369,
	45231, 46151, 47110, 48051, 48778, 49677, 50531, 51489, 52456, 53443, 54522, 55541, 56667, 57914, 58853, 59947, 60881,
	62108, 63279, 64534, 65799, 67119, 68514, 69875, 71064, 72342, 73196, 74374, 75490, 76690, 77906, 79175, 80515, 81820,
	82951, 84172, 85147, 86419, 87633, 88917, 90227, 91592, 93022, 94414, 95644, 96966, 97915,
];
let context: AudioContext | undefined;
let recording: Promise<AudioBuffer | null> | undefined;

export function unlockAudio() {
	if (!window.AudioContext) return;
	if (!context) {
		try {
			if ("audioSession" in navigator) {
				(navigator.audioSession as { type: string }).type = "playback";
			}
		} catch {
			// Playback mode is optional on mobile browsers.
		}
		context = new AudioContext();
	}
	if (context.state !== "running") void context.resume().catch(() => {});
}

async function ready(ctx: AudioContext) {
	if (ctx.state === "running") return;
	// A suspended tab can leave resume pending until the next gesture.
	await Promise.race([ctx.resume().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 1200))]);
}

function output(ctx: AudioContext, level: number) {
	const gain = ctx.createGain();
	gain.gain.value = level;
	gain.connect(ctx.destination);
	return gain;
}

export function playCue(cue: Cue, volume: number, done?: () => void) {
	const ctx = context;
	const clips = cue.clips.map((clip) => {
		const i = Number(clip) ? phrases.length + Number(clip) - 1 : phrases.indexOf(clip);
		const start = boundaries[i];
		return { start, duration: boundaries[i + 1] - start, gap: clip === "sleep" ? 750 : 0 };
	});
	const sources: AudioBufferSourceNode[] = [];
	let stopped = false;
	let timer: number;
	function silent() {
		timer = window.setTimeout(
			() => done?.(),
			clips.reduce((ms, c) => ms + c.duration + c.gap, 0),
		);
	}
	if (!ctx || !volume) silent();
	else {
		recording ??= fetch("/audio/narrator.mp3")
			.then((r) => r.arrayBuffer())
			.then((bytes) => ctx.decodeAudioData(bytes))
			.catch(() => {
				recording = undefined;
				return null;
			});
		void Promise.all([recording, ready(ctx)]).then(([buffer]) => {
			if (stopped) return;
			if (!buffer || ctx.state !== "running") return silent();
			const gain = output(ctx, volume / 100);
			let at = ctx.currentTime;
			for (const { start, duration, gap } of clips) {
				const source = ctx.createBufferSource();
				source.buffer = buffer;
				source.connect(gain);
				source.start(at, start / 1000, duration / 1000);
				at += (duration + gap) / 1000;
				sources.push(source);
			}
			sources[sources.length - 1].onended = () => {
				if (!stopped) done?.();
			};
		});
	}
	return () => {
		stopped = true;
		window.clearTimeout(timer);
		for (const source of sources) source.stop();
	};
}

// Low, filtered wind masks movement around the table.
export function ambience(volume: number) {
	const ctx = context;
	if (!ctx || !volume) return () => {};
	const source = ctx.createBufferSource();
	const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate);
	const samples = noise.getChannelData(0);
	for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
	source.buffer = noise;
	source.loop = true;
	const wind = ctx.createBiquadFilter();
	wind.frequency.value = 850;
	const gain = output(ctx, 0);
	gain.gain.linearRampToValueAtTime(volume / 400, ctx.currentTime + 0.6);
	source.connect(wind).connect(gain);
	source.start();
	return () => {
		gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
		source.stop(ctx.currentTime + 0.2);
	};
}

const sounds = {
	card: [650, 180, 0.095],
	deal: [160, 55, 0.22],
	night: [190, 62, 1.6],
	dawn: [380, 760, 0.7],
	victory: [200, 880, 1.25],
	bell: [860, 855, 1.6],
};

export function playEffect(name: keyof typeof sounds, volume: number) {
	const ctx = context;
	if (!ctx || !volume) return;
	const [from, to, seconds] = sounds[name];
	const now = ctx.currentTime;
	const oscillator = ctx.createOscillator();
	const gain = output(ctx, 0);
	gain.gain.linearRampToValueAtTime(volume / 550, now + 0.012);
	gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
	oscillator.frequency.setValueAtTime(from, now);
	oscillator.frequency.exponentialRampToValueAtTime(to, now + seconds);
	oscillator.connect(gain);
	oscillator.start();
	oscillator.stop(now + seconds);
}
