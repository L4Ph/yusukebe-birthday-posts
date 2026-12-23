import type { InitialState } from "../src/shared/posts.js";

const escapeJson = (value: unknown): string =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22%3E%3Ctext y=%22.9em%22 font-size=%2290%22%3E%F0%9F%8E%82%3C/text%3E%3C/svg%3E";

export const page = (body: string, initial: InitialState, dev = false): string => {
  // In `cf dev` (Vite dev server) the client entry is served by Vite with HMR.
  // In Node and production Cloudflare builds, serve the built fixed-name assets.
  const clientScript = dev ? "/src/main.tsx" : "/assets/client.js";
  const clientStyle = dev ? "" : `<link rel="stylesheet" href="/assets/main.css" />`;

  return `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta
      name="description"
      content="生まれた日を入力すると、ゆーすけべー日記（yusukebe.com/posts/）でその月日に書かれた記事を年を問わずすべて表示します。"
    />
    <link rel="icon" href="${FAVICON}" />
    ${clientStyle}
    <title>生まれた日の記事 — ゆーすけべー日記</title>
  </head>
  <body>
    <script>window.__INITIAL_STATE__ = ${escapeJson(initial)};</script>
    <div id="app">${body}</div>
    <script type="module" src="${clientScript}"></script>
  </body>
</html>
`;
};
