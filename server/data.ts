import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parsePostsData } from "../src/shared/posts.js";
import type { PostsData } from "../src/shared/posts.js";

export type { PostsData };
export { parsePostsData };

const DEFAULT_DATA_PATH = fileURLToPath(new URL("../data/posts.json", import.meta.url));

export const loadPostsData = (path: string = DEFAULT_DATA_PATH): PostsData => {
  const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
  return parsePostsData(raw);
};
