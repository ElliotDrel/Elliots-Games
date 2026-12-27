import { gameWorker } from "@/games/offline/shell";

export const dynamic = "force-static";
export function GET() {
	return gameWorker({
		game: "manic-minute",
		assets: ["icon.svg"],
		fonts: ["archivo-black-", "space-mono-"],
	});
}
