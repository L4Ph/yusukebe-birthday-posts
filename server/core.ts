import { Hono } from "hono";
import { INVALID_DATE_MESSAGE, searchPosts } from "../src/shared/posts.js";
import type { InitialState, PostsData } from "../src/shared/posts.js";
import { page } from "./page.js";
import { renderApp } from "./render.js";

export type CoreAppOptions = {
  data: PostsData;
  /** Use Vite's dev client entry instead of the built fixed-name assets. */
  dev?: boolean;
};

/** Runtime-agnostic routes: SSR page, JSON API, and favicon. */
export const createCoreApp = ({ data, dev = false }: CoreAppOptions): Hono => {
  const app = new Hono();
  const meta = data.meta;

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
    return c.html(page(body, initial, dev));
  });

  return app;
};
