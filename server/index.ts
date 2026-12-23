import { serve } from "@hono/node-server";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadPostsData } from "./data.js";

const args = process.argv.slice(2);
const hostArg = args.find((arg) => arg === "--host" || arg.startsWith("--host="));
const hostFromArg =
  hostArg === "--host"
    ? "0.0.0.0"
    : hostArg?.startsWith("--host=")
      ? hostArg.slice("--host=".length) || "0.0.0.0"
      : undefined;

const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? hostFromArg ?? "127.0.0.1";
const data = loadPostsData();
const clientRoot = fileURLToPath(new URL("../dist/client", import.meta.url));
const app = createApp({ data, clientRoot });

serve({ fetch: app.fetch, port, hostname }, (info) => {
  console.log(`生まれた日の記事: http://${hostname}:${info.port}`);
  if (hostname === "0.0.0.0") {
    for (const entries of Object.values(networkInterfaces())) {
      for (const entry of entries ?? []) {
        if (entry.family === "IPv4" && !entry.internal) {
          console.log(`  http://${entry.address}:${info.port}`);
        }
      }
    }
  }
});
