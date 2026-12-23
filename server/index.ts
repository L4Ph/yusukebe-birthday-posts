import { serve } from "@hono/node-server";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadPostsData } from "./data.js";

const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? "127.0.0.1";
const data = loadPostsData();
const clientRoot = fileURLToPath(new URL("../dist/client", import.meta.url));
const app = createApp({ data, clientRoot });

serve({ fetch: app.fetch, port, hostname }, (info) => {
  console.log(`生まれた日の記事: http://${hostname}:${info.port}`);
});
