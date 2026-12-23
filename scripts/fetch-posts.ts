import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const POSTS_URL = "https://yusukebe.com/posts/";
const OUTPUT_PATH = fileURLToPath(new URL("../data/posts.json", import.meta.url));

type Post = {
  date: string;
  title: string;
  url: string;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/**
 * Decode HTML entities, repeating a few times because some titles on the
 * source page are double-encoded (`&amp;amp;`, `&amp;#39;`). Bounded so a
 * literal `&` can never loop forever.
 */
export const decodeHtmlEntities = (input: string): string => {
  let current = input;
  for (let pass = 0; pass < 3; pass++) {
    const next = current.replace(
      /&(?:#(\d+)|#x([0-9a-fA-F]+)|([a-zA-Z]+));/g,
      (whole, decimal: string | undefined, hex: string | undefined, name: string | undefined) => {
        if (decimal !== undefined) {
          const codePoint = Number.parseInt(decimal, 10);
          return codePoint > 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : whole;
        }
        if (hex !== undefined) {
          const codePoint = Number.parseInt(hex, 16);
          return codePoint > 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : whole;
        }
        return NAMED_ENTITIES[name!.toLowerCase()] ?? whole;
      },
    );
    if (next === current) {
      break;
    }
    current = next;
  }
  return current;
};

const ITEM_PATTERN =
  /<li>\s*<a href="(https:\/\/yusukebe\.com\/posts\/[^"]+)">(\d{4}-\d{2}-\d{2}) - ([\s\S]*?)<\/a>\s*<\/li>/g;

export const parsePostsHtml = (html: string): Post[] => {
  const byUrl = new Map<string, Post>();
  for (const match of html.matchAll(ITEM_PATTERN)) {
    const url = decodeHtmlEntities(match[1]);
    const date = match[2];
    const title = decodeHtmlEntities(match[3]).replace(/\s+/g, " ").trim();
    if (!byUrl.has(url)) {
      byUrl.set(url, { date, title, url });
    }
  }
  return [...byUrl.values()].sort(
    (a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url),
  );
};

const serialize = (posts: Post[], fetchedAt: string): string => {
  const lines = posts.map((post) => `    ${JSON.stringify(post)}`).join(",\n");
  return `{
  "source": ${JSON.stringify(POSTS_URL)},
  "fetchedAt": ${JSON.stringify(fetchedAt)},
  "posts": [
${lines}
  ]
}
`;
};

const main = async (): Promise<void> => {
  const response = await fetch(POSTS_URL, {
    headers: { "user-agent": "yusukebe-birthday-posts/0.1 (+https://github.com/L4Ph)" },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${POSTS_URL}: ${response.status} ${response.statusText}`);
  }
  const html = await response.text();
  const posts = parsePostsHtml(html);
  if (posts.length < 1000) {
    throw new Error(`Refusing to write: only parsed ${posts.length} posts from ${POSTS_URL}`);
  }
  const fetchedAt = new Date().toISOString();
  await mkdir(dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, serialize(posts, fetchedAt), "utf8");
  console.log(`Wrote ${posts.length} posts to ${OUTPUT_PATH}`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
