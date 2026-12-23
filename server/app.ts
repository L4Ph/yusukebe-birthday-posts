import { serveStatic } from "@hono/node-server/serve-static";
import type { Hono } from "hono";
import type { PostsData } from "./data.js";
import { createCoreApp } from "./core.js";

export type AppOptions = {
  data: PostsData;
  /** Absolute path to the built client directory. Omit in API-only tests. */
  clientRoot?: string;
};

export const createApp = ({ data, clientRoot }: AppOptions): Hono => {
  const app = createCoreApp({ data });

  if (clientRoot) {
    app.use("/assets/*", serveStatic({ root: clientRoot }));
  }

  return app;
};
