import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { paths } from "../src/paths.ts";

function assets(folder, prefix) {
	return readdirSync(folder, { recursive: true })
		.filter((name) => /\.(js|css|woff2?|svg|png|mp3|webmanifest)$/.test(name) && name !== "sw.js")
		.map((name) => prefix + name.replaceAll("\\", "/"));
}
const urls = [...paths, ...assets("public", "/"), ...assets(".next/static", "/_next/static/")];
const id = readFileSync(".next/BUILD_ID", "utf8").trim();
writeFileSync(
	"public/sw.js",
	`const version="mafia-${id}";
const urls=${JSON.stringify(urls)};
self.addEventListener("install",event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(urls))));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 for(const name of await caches.keys()) if(name.startsWith("mafia-") && name!==version) await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=="GET"||url.origin!==self.location.origin||!urls.includes(url.pathname))return;
 event.respondWith(caches.open(version).then(async cache=>(await cache.match(url.pathname))||fetch(event.request)));
});`,
);
