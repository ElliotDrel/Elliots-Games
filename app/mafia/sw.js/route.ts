import { readFileSync } from "node:fs";
import { roles } from "@/games/mafia/game";
import { paths } from "@/games/mafia/paths";

// A new build installs a complete cache before retiring the previous one.
export const dynamic = "force-static";
export function GET() {
	const assets = [
		"manifest.webmanifest",
		"icon-192.png",
		"icon-512.png",
		"audio/narrator.mp3",
		...["cover", ...Object.keys(roles)].map((role) => `art/${role}.svg`),
	];
	const manifest = {
		version: `games-mafia-${crypto.randomUUID()}`,
		pages: paths.map((path) => `/mafia${path}`),
		assets: assets.map((asset) => `/mafia/${asset}`),
	};
	const code = readFileSync("games/mafia/worker.js", "utf8");
	return new Response(`const manifest=${JSON.stringify(manifest)};\n${code}`, {
		headers: { "Content-Type": "application/javascript", "Cache-Control": "no-cache" },
	});
}
