import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));

/** Each mutation must make at least one test fail (killed). */
const mutations = [
  {
    name: "parseBirthday accepts any day up to 31",
    file: "src/shared/posts.ts",
    find: "if (day < 1 || day > daysInMonth(year, month)) {",
    replace: "if (day < 1 || day > 31) {",
    test: "src/shared/posts.test.ts",
  },
  {
    name: "parseBirthday swaps month and day in monthDay",
    file: "src/shared/posts.ts",
    find: "return { year, month, day, monthDay: `${pad2(month)}-${pad2(day)}` };",
    replace: "return { year, month, day, monthDay: `${pad2(day)}-${pad2(month)}` };",
    test: "src/shared/posts.test.ts",
  },
  {
    name: "daysInMonth treats every month as 31 days",
    file: "src/shared/posts.ts",
    find: "return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;",
    replace: "return 31;",
    test: "src/shared/posts.test.ts",
  },
  {
    name: "isLeapYear ignores the century rule",
    file: "src/shared/posts.ts",
    find: "year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);",
    replace: "year % 4 === 0;",
    test: "src/shared/posts.test.ts",
  },
  {
    name: "parseBirthday accepts year 0000",
    file: "src/shared/posts.ts",
    find: "if (year < 1 || year > 9999 || month < 1 || month > 12) {",
    replace: "if (year > 9999 || month < 1 || month > 12) {",
    test: "src/shared/posts.test.ts",
  },
  {
    name: "matchPosts compares the full date instead of month-day",
    file: "src/shared/posts.ts",
    find: ".filter((post) => monthDayOf(post.date) === target)",
    replace: ".filter((post) => post.date === target)",
    test: "src/shared/posts.test.ts",
  },
  {
    name: "matchPosts sorts oldest first",
    file: "src/shared/posts.ts",
    find: ".sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url));",
    replace: ".sort((a, b) => a.date.localeCompare(b.date) || a.url.localeCompare(b.url));",
    test: "src/shared/posts.test.ts",
  },
  {
    name: "matchPosts ignores the URL tie-break",
    file: "src/shared/posts.ts",
    find: ".sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url));",
    replace: ".sort((a, b) => b.date.localeCompare(a.date));",
    test: "src/shared/posts.test.ts",
  },
  {
    name: "monthDayOf does not validate the date shape",
    file: "src/shared/posts.ts",
    find: "return match ? match[1] : null;",
    replace: "return date.slice(5);",
    test: "src/shared/posts.test.ts",
  },
  {
    name: "formatMonthDay swaps month and day",
    file: "src/shared/posts.ts",
    find: "`${birthday.month}月${birthday.day}日`;",
    replace: "`${birthday.day}月${birthday.month}日`;",
    test: "src/shared/posts.test.ts",
  },
  {
    name: "decodeHtmlEntities only runs one pass",
    file: "scripts/fetch-posts.ts",
    find: "for (let pass = 0; pass < 3; pass++) {",
    replace: "for (let pass = 0; pass < 1; pass++) {",
    test: "scripts/fetch-posts.test.ts",
  },
  {
    name: "parsePostsHtml sorts oldest first",
    file: "scripts/fetch-posts.ts",
    find: "(a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url),",
    replace: "(a, b) => a.date.localeCompare(b.date) || a.url.localeCompare(b.url),",
    test: "scripts/fetch-posts.test.ts",
  },
  {
    name: "parsePostsHtml does not deduplicate URLs",
    file: "scripts/fetch-posts.ts",
    find: "if (!byUrl.has(url)) {",
    replace: "if (true) {",
    test: "scripts/fetch-posts.test.ts",
  },
  {
    name: "parsePostsHtml keeps raw whitespace in titles",
    file: "scripts/fetch-posts.ts",
    find: "const title = decodeHtmlEntities(match[3]).replace(/\\s+/g, \" \").trim();",
    replace: "const title = decodeHtmlEntities(match[3]).trim();",
    test: "scripts/fetch-posts.test.ts",
  },
  {
    name: "parsePostsHtml accepts URLs from other hosts",
    file: "scripts/fetch-posts.ts",
    find: "/<li>\\s*<a href=\"(https:\\/\\/yusukebe\\.com\\/posts\\/[^\"]+)\">(\\d{4}-\\d{2}-\\d{2}) - ([\\s\\S]*?)<\\/a>\\s*<\\/li>/g;",
    replace: "/<li>\\s*<a href=\"(https:\\/\\/[^\"]+)\">(\\d{4}-\\d{2}-\\d{2}) - ([\\s\\S]*?)<\\/a>\\s*<\\/li>/g;",
    test: "scripts/fetch-posts.test.ts",
  },
];

let survived = 0;
for (const mutation of mutations) {
  const path = resolve(root, mutation.file);
  const original = readFileSync(path, "utf8");
  if (!original.includes(mutation.find)) {
    console.error(`SKIP (pattern not found): ${mutation.name}`);
    survived++;
    continue;
  }
  try {
    writeFileSync(path, original.replace(mutation.find, mutation.replace), "utf8");
    const result = spawnSync("npx", ["vitest", "run", mutation.test], {
      cwd: root,
      stdio: "ignore",
    });
    const killed = result.status !== 0;
    if (!killed) {
      survived++;
    }
    console.log(`${killed ? "KILLED  " : "SURVIVED"}  ${mutation.name}`);
  } finally {
    writeFileSync(path, original, "utf8");
  }
}

console.log(`\n${mutations.length - survived}/${mutations.length} mutants killed`);
process.exit(survived === 0 ? 0 : 1);
