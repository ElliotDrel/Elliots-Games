import { gameWorker } from "@/games/offline/shell";

export const dynamic = "force-static";
// Only the one-phone page. Rooms on separate phones share this scope but always use the network.
export function GET() {
  return gameWorker({
    game: "impostor",
    assets: [
      "manifest.webmanifest",
      "icon-192.png",
      "icon-512.png",
      "icon.svg",
      "apple-touch-icon.png",
    ],
    fonts: ["bowlby-one", "albert-sans"],
  });
}
