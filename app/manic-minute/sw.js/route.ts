import { gameWorker } from "@/games/offline/shell";

export const dynamic = "force-static";
export function GET() {
  return gameWorker({
    game: "manic-minute",
    assets: ["icon.svg", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"],
    fonts: ["archivo-black-", "space-mono-"],
  });
}
