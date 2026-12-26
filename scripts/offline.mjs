import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// Compile the small, static app into one atomic offline cache per Next build.
const version = readFileSync(".next/BUILD_ID", "utf8").trim();
const urls = ["/", "/manifest.webmanifest", "/icon.svg", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png"];
for (const path of readdirSync(".next/static", { recursive: true })) {
	if (/\.(css|js|woff2)$/.test(path)) urls.push(`/_next/static/${path.replaceAll("\\", "/")}`);
}
const source = readFileSync("scripts/worker.js", "utf8");
writeFileSync("public/sw.js", source.replace("__BUILD__", version).replace('["__FILES__"]', JSON.stringify(urls)));
