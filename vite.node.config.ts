import { defineConfig } from "vite";

// Client-only build for the local Node server (npm run dev / start).
// Cloudflare builds use vite.config.ts with @cloudflare/vite-plugin.
export default defineConfig({
  build: {
    outDir: "dist/client",
    emptyOutDir: true,
    rollupOptions: {
      input: "src/main.tsx",
      output: {
        entryFileNames: "assets/client.js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
