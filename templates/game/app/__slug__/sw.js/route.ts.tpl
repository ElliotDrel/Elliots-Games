import { gameWorker } from "@/games/offline/shell";

export const dynamic = "force-static";

export function GET() {
  return gameWorker({ game: "__slug__", assets: [] });
}
