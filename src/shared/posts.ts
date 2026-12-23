export type Post = {
  date: string;
  title: string;
  url: string;
};

export type Birthday = {
  year: number;
  month: number;
  day: number;
  /** Canonical `MM-DD` used to compare a birthday with post dates. */
  monthDay: string;
};

export type SearchResult = {
  birthday: Birthday;
  posts: Post[];
};

export type PostsMeta = {
  totalPosts: number;
  minDate: string;
  maxDate: string;
  source: string;
  fetchedAt: string;
};

export type InitialState = {
  /** Input value shown in the date field. Empty when there is no valid date. */
  birthday: string;
  result: SearchResult | null;
  error: string;
  meta: PostsMeta;
};

export type PostsData = {
  source: string;
  fetchedAt: string;
  posts: Post[];
  meta: PostsMeta;
};

export const INVALID_DATE_MESSAGE = "正しい日付を入力してください（例: 1981-05-31）";
export const FETCH_ERROR_MESSAGE =
  "記事の取得に失敗しました。時間をおいて再度お試しください。";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_DAY_PATTERN = /^\d{4}-(\d{2}-\d{2})$/;

export const isLeapYear = (year: number): boolean =>
  year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

export const daysInMonth = (year: number, month: number): number => {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
};

const pad2 = (value: number): string => String(value).padStart(2, "0");

/**
 * Parse a `YYYY-MM-DD` date and validate it against the real calendar.
 * Returns null for malformed strings or impossible dates such as 2023-02-29.
 */
export const parseBirthday = (input: string): Birthday | null => {
  const match = DATE_PATTERN.exec(input);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || year > 9999 || month < 1 || month > 12) {
    return null;
  }
  if (day < 1 || day > daysInMonth(year, month)) {
    return null;
  }
  return { year, month, day, monthDay: `${pad2(month)}-${pad2(day)}` };
};

export const formatMonthDay = (birthday: Pick<Birthday, "month" | "day">): string =>
  `${birthday.month}月${birthday.day}日`;

export const formatBirthday = (birthday: Birthday): string =>
  `${birthday.year}年${birthday.month}月${birthday.day}日`;

/** Extract `MM-DD` from a post's `YYYY-MM-DD` date, or null if malformed. */
export const monthDayOf = (date: string): string | null => {
  const match = MONTH_DAY_PATTERN.exec(date);
  return match ? match[1] : null;
};

/**
 * Posts written on the same month and day as the birthday, across all years.
 * Sorted newest first, then by URL so equal dates have a stable order.
 */
export const matchPosts = (posts: readonly Post[], birthday: Birthday): Post[] => {
  const target = birthday.monthDay;
  return posts
    .filter((post) => monthDayOf(post.date) === target)
    .sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url));
};

export const searchPosts = (
  posts: readonly Post[],
  input: string,
): SearchResult | null => {
  const birthday = parseBirthday(input);
  if (!birthday) {
    return null;
  }
  return { birthday, posts: matchPosts(posts, birthday) };
};

export const summarizePosts = (
  posts: readonly Post[],
  source: string,
  fetchedAt: string,
): PostsMeta => {
  const dates = posts.map((post) => post.date).sort();
  return {
    totalPosts: posts.length,
    minDate: dates[0] ?? "",
    maxDate: dates[dates.length - 1] ?? "",
    source,
    fetchedAt,
  };
};

/**
 * Validate a raw posts snapshot (e.g. data/posts.json) and compute its meta.
 * Runtime-agnostic so the Node server and the Cloudflare Worker share it.
 */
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
