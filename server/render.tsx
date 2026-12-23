/** @jsxImportSource hono-handle */
import { renderToString } from "hono-handle/server";
import { App } from "../src/app.js";
import type { InitialState } from "../src/shared/posts.js";

export const renderApp = async (initial: InitialState): Promise<string> =>
  renderToString(<App initial={initial} />);
