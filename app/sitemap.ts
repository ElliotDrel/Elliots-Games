import type { MetadataRoute } from "next";
import { listings } from "@/lib/discovery/games";
import { guides } from "@/lib/discovery/guides";
import { origin } from "@/lib/preview";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/games",
    "/create",
    ...listings.flatMap(({ slug, play }) => [play, `/games/${slug}`]),
    ...guides.map(({ path }) => path),
  ].map((path) => ({ url: origin + path }));
}
