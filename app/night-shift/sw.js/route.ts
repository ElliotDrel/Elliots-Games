// The route has no trailing slash. A static worker under /night-shift/
// cannot control the entry document without this narrowly scoped header.
export function GET() {
	return new Response(
		`
 const path="/night-shift";
 self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
 self.addEventListener("fetch",event=>{
 const request=event.request;
 const url=new URL(request.url);
 if(request.method!=="GET" || url.origin!==self.location.origin)return;
 const page=request.mode==="navigate" && url.pathname===path;
 const asset=url.pathname.startsWith("/_next/static/") || url.pathname.startsWith(path+"/icon-") || url.pathname===path+"/manifest.webmanifest";
 if(!page&&!asset)return;
 event.respondWith(fetch(request).catch(async()=>{
 const cache=await caches.open("night-shift-shell-v1");
 return (await cache.match(page?path:request)) || Response.error();
 }));
 });
 `,
		{
			headers: {
				"Content-Type": "application/javascript",
				"Service-Worker-Allowed": "/night-shift",
				"Cache-Control": "no-cache",
			},
		},
	);
}
