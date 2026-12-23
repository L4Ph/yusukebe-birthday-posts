/** @jsxImportSource hono-handle */
import { createRoot } from "hono-handle";
import { App } from "./app.js";
import type { InitialState } from "./shared/posts.js";
import "./styles.css";

const container = document.getElementById("app");
if (!container) {
  throw new Error("Missing #app element");
}

const initial = (window as { __INITIAL_STATE__?: InitialState }).__INITIAL_STATE__;
if (!initial) {
  throw new Error("Missing window.__INITIAL_STATE__");
}

// The server already rendered #app, so this first render hydrates the markup.
const root = createRoot(container);
root.render(<App initial={initial} />);
