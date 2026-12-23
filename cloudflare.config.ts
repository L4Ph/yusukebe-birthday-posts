import { defineConfig } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "yusukebe-birthday-posts",
    compatibilityDate: "2026-11-19",
    entrypoint,
    assets: {
      // The Worker renders the SSR page and API; built client files live under /assets.
      runWorkerFirst: ["/", "/api/*", "/favicon.ico"],
    },
  },
});
