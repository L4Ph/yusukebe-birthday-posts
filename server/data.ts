import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseBirthday, summarizePosts } from "../src/shared/posts.js";
import type { Post, PostsMeta } from "../src/shared/posts.js";

export type PostsData = {
  source: string;
  fetchedAt: string;
  posts: Post[];
  meta: PostsMeta;
};

const DEFAULT_DATA_PATH = fileURLToPath(new URL("../data/posts.json", import.meta.url));

export const parsePostsData = (raw: unknown): PostsData => {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("posts data must be an object");
  }
  const record = raw as Record<string, unknown>;
  if (typeof record.source !== "string" || typeof record.fetchedAt !== "string") {
    throw new Error("posts data must include source and fetchedAt strings");
  }
  if (!Array.isArray(record.posts)) {
    throw new Error("posts data must include a posts array");
  }
  const seen = new Set<string>();
  const posts: Post[] = record.posts.map((entry, index) => {
    if (typeof entry !== "object" || entry === null) {
      throw new Error(`posts[${index}] must be an object`);
    }
    const post = entry as Record<string, unknown>;
    if (
      typeof post.date !== "string" ||
      typeof post.title !== "string" ||
      typeof post.url !== "string"
    ) {
      throw new Error(`posts[${index}] must include date, title, and url strings`);
    }
    if (!parseBirthday(post.date)) {
      throw new Error(`posts[${index}] has an invalid date: ${post.date}`);
    }
    if (!post.url.startsWith("https://yusukebe.com/posts/")) {
      throw new Error(`posts[${index}] has an unexpected url: ${post.url}`);
    }
    if (seen.has(post.url)) {
      throw new Error(`posts[${index}] duplicates url: ${post.url}`);
    }
    seen.add(post.url);
    return { date: post.date, title: post.title, url: post.url };
  });
  if (posts.length === 0) {
    throw new Error("posts data must not be empty");
  }
  return {
    source: record.source,
    fetchedAt: record.fetchedAt,
    posts,
    meta: summarizePosts(posts, record.source, record.fetchedAt),
  };
};

export const loadPostsData = (path: string = DEFAULT_DATA_PATH): PostsData => {
  const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
  return parsePostsData(raw);
};
