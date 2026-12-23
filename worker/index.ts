import rawPosts from "../data/posts.json" with { type: "json" };
import { createCoreApp } from "../server/core.js";
import { parsePostsData } from "../src/shared/posts.js";

const data = parsePostsData(rawPosts);

export const createWorker = (dev: boolean) => createCoreApp({ data, dev });

// Vite replaces import.meta.env.DEV: true in `cf dev`, false in `cf build`.
const dev = (import.meta as { env?: { DEV?: boolean } }).env?.DEV === true;

export default createWorker(dev);
