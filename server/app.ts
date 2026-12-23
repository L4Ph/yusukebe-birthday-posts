import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import {
  INVALID_DATE_MESSAGE,
  searchPosts,
} from "../src/shared/posts.js";
import type { InitialState } from "../src/shared/posts.js";
import type { PostsData } from "./data.js";
import { page } from "./page.js";
import { renderApp } from "./render.js";

export type AppOptions = {
  data: PostsData;
  /** Absolute path to the built client directory. Omit in API-only tests. */
  clientRoot?: string;
};

export const createApp = ({ data, clientRoot }: AppOptions): Hono => {
  const app = new Hono();
  const meta = data.meta;

  if (clientRoot) {
    app.use("/assets/*", serveStatic({ root: clientRoot }));
  }

  app.get("/favicon.ico", (c) => c.body(null, 204));

  app.get("/api/meta", (c) => c.json({ meta }));

  app.get("/api/posts", (c) => {
    const date = c.req.query("date");
    if (!date) {
      return c.json({ error: "date query is required (YYYY-MM-DD)" }, 400);
    }
    const result = searchPosts(data.posts, date);
    if (!result) {
      return c.json({ error: INVALID_DATE_MESSAGE }, 400);
    }
    return c.json(result);
  });

  app.all("/api/*", (c) => c.json({ error: "Not found" }, 404));

  app.get("/", async (c) => {
    const raw = c.req.query("birthday") ?? "";
    let initial: InitialState;
    if (raw === "") {
      initial = { birthday: "", result: null, error: "", meta };
    } else {
      const result = searchPosts(data.posts, raw);
      initial = result
        ? { birthday: raw, result, error: "", meta }
        : { birthday: "", result: null, error: INVALID_DATE_MESSAGE, meta };
    }
    const body = await renderApp(initial);
    return c.html(page(body, initial));
  });

  return app;
};
