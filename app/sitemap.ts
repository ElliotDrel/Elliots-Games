import type { MetadataRoute } from "next";
import { gameNames } from "@/lib/hub/model";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "",
    ...Object.keys(gameNames).map((game) => (game === "mafia" ? "mafia/home" : game)),
  ].map((path) => ({ url: `https://games.elliotdrel.com/${path}` }));
}
