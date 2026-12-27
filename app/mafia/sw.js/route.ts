import { roles } from "@/games/mafia/game";
import { paths } from "@/games/mafia/paths";
import { gameWorker } from "@/games/offline/shell";

export const dynamic = "force-static";
export function GET() {
	return gameWorker({
		game: "mafia",
		pages: paths,
		assets: [
			"manifest.webmanifest",
			"icon-192.png",
			"icon-512.png",
			"audio/narrator.mp3",
			...["cover", ...Object.keys(roles)].map((role) => `art/${role}.svg`),
		],
		fonts: ["dm-sans-", "bodoni-moda-"],
	});
}
