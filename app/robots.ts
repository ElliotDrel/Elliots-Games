import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    sitemap: "https://games.elliotdrel.com/sitemap.xml",
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/groups", "/history", "/settings", "/*?*room="],
    },
  };
}
