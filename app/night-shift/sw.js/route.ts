import { gameWorker } from "@/games/offline/shell";

export const dynamic = "force-static";
export function GET() {
	return gameWorker({
		game: "night-shift",
		assets: ["manifest.webmanifest", "icon-192.png", "icon-512.png", "icon.svg", "apple-touch-icon.png"],
	});
}
