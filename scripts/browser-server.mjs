import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { enterWorkspace } from "./browser-workspace.mjs";

const suite = process.argv[2];
const dev = suite !== "e2e";
enterWorkspace();
process.env.NODE_ENV = dev ? "development" : "production";
// Next inlines public settings into the browser bundle. Never serve a
// developer's existing build, even after clearing the server environment.
if (!dev) {
  execFileSync(process.execPath, [resolve("node_modules/next/dist/bin/next"), "build"], {
    stdio: "inherit",
  });
}

// Bind once and keep the socket. Probing for a free port and handing it to
// next dev would let a concurrent suite claim it in between.
const hostname = "127.0.0.1";
const server = createServer();
server.listen(0, hostname);
await once(server, "listening");
const { port } = server.address();
const origin = `http://${hostname}:${port}`;
if (suite === "account") {
  process.env.NEXT_PUBLIC_SUPABASE_URL = origin;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-only";
  process.env.NEXT_PUBLIC_GAME_SIGN_IN_METHODS = "email,google";
} else if (suite === "paircast") {
  const { rooms } = await import(pathToFileURL(resolve("tests/paircast/local-rooms.mjs")).href);
  process.env.NEXT_PUBLIC_SUPABASE_URL = `http://${hostname}:${rooms.address().port}`;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "paircast-test-browser";
  process.env.SUPABASE_SECRET_KEY = "paircast-test-server";
}

const next = createRequire(resolve("package.json"))("next");
const app = next({ dev, hostname, port, httpServer: server });
await app.prepare();
server.on("request", app.getRequestHandler());
console.log(`Games ready at ${origin}/`);
