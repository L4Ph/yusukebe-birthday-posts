import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { loadPostsData } from "../../server/data.js";
import {
  daysInMonth,
  formatBirthday,
  formatMonthDay,
  isLeapYear,
  matchPosts,
  monthDayOf,
  parseBirthday,
  searchPosts,
  summarizePosts,
} from "./posts.js";
import type { Birthday, Post } from "./posts.js";

const pad = (value: number, width: number): string => String(value).padStart(width, "0");

const dateArb = fc
  .tuple(fc.integer({ min: 1, max: 9999 }), fc.integer({ min: 1, max: 12 }))
  .chain(([year, month]) =>
    fc
      .tuple(
        fc.constant(year),
        fc.constant(month),
        fc.integer({ min: 1, max: daysInMonth(year, month) }),
      )
      .map(([y, m, d]) => `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`),
  );

const birthdayArb = dateArb.map((date) => parseBirthday(date) as Birthday);

const postArb = fc.tuple(dateArb, fc.string({ maxLength: 40 }), fc.uuid()).map(
  ([date, title, id]): Post => ({
    date,
    title,
    url: `https://yusukebe.com/posts/test/${id}/`,
  }),
);

describe("parseBirthday", () => {
  test("accepts real calendar dates and pads monthDay", () => {
    expect(parseBirthday("1981-05-31")).toEqual({
      year: 1981,
      month: 5,
      day: 31,
      monthDay: "05-31",
    });
    expect(parseBirthday("2024-02-29")).toEqual({
      year: 2024,
      month: 2,
      day: 29,
      monthDay: "02-29",
    });
    expect(parseBirthday("0001-01-01")?.monthDay).toBe("01-01");
    expect(parseBirthday("9999-12-31")?.monthDay).toBe("12-31");
  });

  test.each([
    "",
    "1981-5-31",
    "1981/05/31",
    "1981-05-31T00:00:00Z",
    " 1981-05-31",
    "1981-05-31 ",
    "0000-01-01",
    "1981-00-01",
    "1981-13-01",
    "1981-05-00",
    "1981-05-32",
    "2023-02-29",
    "1900-02-29",
    "1981-04-31",
    "1981-06-31",
    "1981-09-31",
    "1981-11-31",
    "abcd-ef-gh",
  ])("rejects invalid input %j", (input) => {
    expect(parseBirthday(input)).toBeNull();
  });

  test("leap years follow the Gregorian rule", () => {
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(2023)).toBe(false);
    expect(isLeapYear(2024)).toBe(true);
    expect(daysInMonth(1900, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2024, 2)).toBe(29);
  });

  test("round-trips every generated valid date", () => {
    fc.assert(
      fc.property(dateArb, (date) => {
        const parsed = parseBirthday(date);
        expect(parsed).not.toBeNull();
        const value = parsed as Birthday;
        expect(`${pad(value.year, 4)}-${pad(value.month, 2)}-${pad(value.day, 2)}`).toBe(date);
        expect(value.monthDay).toBe(`${pad(value.month, 2)}-${pad(value.day, 2)}`);
      }),
    );
  });

  test("rejects generated out-of-range days and months", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 9999 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 400 }),
        (year, month, offset) => {
          const invalidDay = daysInMonth(year, month) + offset;
          const date = `${pad(year, 4)}-${pad(month, 2)}-${pad(invalidDay, 2)}`;
          if (invalidDay <= 99) {
            expect(parseBirthday(date)).toBeNull();
          }
          expect(parseBirthday(`${pad(year, 4)}-13-01`)).toBeNull();
          expect(parseBirthday(`${pad(year, 4)}-00-01`)).toBeNull();
        },
      ),
    );
  });

  test("formats month and day for display", () => {
    const birthday = parseBirthday("1981-05-31") as Birthday;
    expect(formatMonthDay(birthday)).toBe("5月31日");
    expect(formatBirthday(birthday)).toBe("1981年5月31日");
  });
});

describe("matchPosts", () => {
  test("matches month-day across years, sorted newest first, without mutating input", () => {
    const posts: Post[] = [
      { date: "2010-09-23", title: "c", url: "https://yusukebe.com/posts/c/" },
      { date: "2024-02-29", title: "d", url: "https://yusukebe.com/posts/d/" },
      { date: "2002-09-23", title: "a", url: "https://yusukebe.com/posts/a/" },
      { date: "2007-09-23", title: "b", url: "https://yusukebe.com/posts/b/" },
      { date: "2007-09-24", title: "e", url: "https://yusukebe.com/posts/e/" },
      { date: "not-a-date", title: "bad", url: "https://yusukebe.com/posts/bad/" },
    ];
    const snapshot = structuredClone(posts);
    const birthday = parseBirthday("1981-09-23") as Birthday;
    const result = matchPosts(posts, birthday);

    expect(result.map((post) => post.date)).toEqual(["2010-09-23", "2007-09-23", "2002-09-23"]);
    expect(result.map((post) => post.title)).toEqual(["c", "b", "a"]);
    expect(posts).toEqual(snapshot);
  });

  test("breaks ties on the same date by URL", () => {
    const posts: Post[] = [
      { date: "2003-05-31", title: "z", url: "https://yusukebe.com/posts/z/" },
      { date: "2003-05-31", title: "a", url: "https://yusukebe.com/posts/a/" },
    ];
    const result = matchPosts(posts, parseBirthday("1981-05-31") as Birthday);
    expect(result.map((post) => post.url)).toEqual([
      "https://yusukebe.com/posts/a/",
      "https://yusukebe.com/posts/z/",
    ]);
  });

  test("returns every and only matching post for arbitrary inputs", () => {
    fc.assert(
      fc.property(
        fc.array(postArb, { maxLength: 30 }),
        birthdayArb,
        (posts, birthday) => {
          const snapshot = structuredClone(posts);
          const result = matchPosts(posts, birthday);
          const expected = posts.filter(
            (post) => monthDayOf(post.date) === birthday.monthDay,
          );

          expect(result.length).toBe(expected.length);
          expect(new Set(result.map((post) => post.url))).toEqual(
            new Set(expected.map((post) => post.url)),
          );
          for (const post of result) {
            expect(monthDayOf(post.date)).toBe(birthday.monthDay);
          }
          for (let index = 1; index < result.length; index++) {
            const previous = result[index - 1];
            const current = result[index];
            const dateOrder = previous.date.localeCompare(current.date);
            expect(
              dateOrder > 0 ||
                (dateOrder === 0 && previous.url.localeCompare(current.url) <= 0),
            ).toBe(true);
          }
          expect(posts).toEqual(snapshot);
        },
      ),
    );
  });

  test("ignores malformed post dates", () => {
    const posts: Post[] = [
      { date: "2020-01-01", title: "ok", url: "https://yusukebe.com/posts/ok/" },
      { date: "2020-01", title: "short", url: "https://yusukebe.com/posts/short/" },
      { date: "x020-01-01", title: "bad", url: "https://yusukebe.com/posts/bad/" },
    ];
    const result = matchPosts(posts, parseBirthday("1981-01-01") as Birthday);
    expect(result.map((post) => post.title)).toEqual(["ok"]);
  });
});

describe("searchPosts", () => {
  test("returns null for invalid dates", () => {
    expect(searchPosts([], "2023-02-29")).toBeNull();
    expect(searchPosts([], "")).toBeNull();
  });

  test("returns an empty post list for a valid date with no posts", () => {
    expect(searchPosts([], "1981-01-11")).toEqual({
      birthday: { year: 1981, month: 1, day: 11, monthDay: "01-11" },
      posts: [],
    });
  });
});

describe("real posts snapshot", () => {
  const data = loadPostsData();

  test("contains the full yusukebe.com/posts/ list", () => {
    expect(data.source).toBe("https://yusukebe.com/posts/");
    expect(data.posts.length).toBe(2742);
    expect(data.meta.totalPosts).toBe(2742);
    expect(data.meta.minDate).toBe("1999-12-31");
    expect(data.meta.maxDate).toBe("2026-12-20");
    expect(new Set(data.posts.map((post) => post.url)).size).toBe(data.posts.length);
    expect(new Set(data.posts.map((post) => post.date.slice(5))).size).toBe(365);
    for (let index = 1; index < data.posts.length; index++) {
      expect(data.posts[index - 1].date.localeCompare(data.posts[index].date)).toBeGreaterThanOrEqual(0);
    }
    for (const post of data.posts) {
      expect(parseBirthday(post.date)).not.toBeNull();
      expect(post.url.startsWith("https://yusukebe.com/posts/")).toBe(true);
    }
  });

  test("1981-05-31 returns the six posts from May 31 across years", () => {
    const result = searchPosts(data.posts, "1981-05-31");
    expect(result?.birthday.monthDay).toBe("05-31");
    expect(result?.posts.map((post) => post.date)).toEqual([
      "2013-05-31",
      "2007-05-31",
      "2003-05-31",
      "2003-05-31",
      "2003-05-31",
      "2003-05-31",
    ]);
    expect(result?.posts[0]).toEqual({
      date: "2013-05-31",
      title: "YouTubeの再生リストをMetro UIで検索視聴出来る「Melodie」が出来た",
      url: "https://yusukebe.com/posts/2013/0531031337/",
    });
    expect(result?.posts.map((post) => post.url)).toEqual([
      "https://yusukebe.com/posts/2013/0531031337/",
      "https://yusukebe.com/posts/2007/0531021659/",
      "https://yusukebe.com/posts/2003/0530150334/",
      "https://yusukebe.com/posts/2003/0530150335/",
      "https://yusukebe.com/posts/2003/0530150336/",
      "https://yusukebe.com/posts/2003/0530150337/",
    ]);
  });

  test("leap day returns the 2008 post for any valid February 29 birthday", () => {
    const result = searchPosts(data.posts, "2024-02-29");
    expect(result?.posts).toHaveLength(1);
    expect(result?.posts[0].date).toBe("2008-02-29");
  });

  test("2026-12-20 returns the newest post first", () => {
    const result = searchPosts(data.posts, "1981-12-20");
    expect(result?.posts[0]).toMatchObject({
      date: "2026-12-20",
      title: "今年作った126皿のパスタ",
      url: "https://yusukebe.com/posts/2026/pasta-2026/",
    });
    expect(result?.posts).toHaveLength(13);
  });

  test("January 11 has no posts, and the untitled post is preserved", () => {
    expect(searchPosts(data.posts, "1981-01-11")?.posts).toEqual([]);
    const result = searchPosts(data.posts, "1981-09-23");
    expect(result?.posts).toHaveLength(8);
    expect(result?.posts.some((post) => post.date === "2010-09-23" && post.title === "")).toBe(
      true,
    );
  });

  test("decodes HTML entities in titles", () => {
    const titles = new Map(data.posts.map((post) => [post.url, post.title]));
    expect(titles.get("https://yusukebe.com/posts/2021/nextjs-microcms-vercel/")).toBe(
      "Next.js+microCMS+Vercel面白い",
    );
    expect(titles.get("https://yusukebe.com/posts/2016/0528131758/")).toBe(
      "IVS CTO Night&Day 2016春 に行ってきた #ctonight",
    );
    expect(titles.get("https://yusukebe.com/posts/2002/0922151619/")).toBe(
      "i'm here now!",
    );
  });

  test("summarizePosts reports range and count", () => {
    const meta = summarizePosts(data.posts, "source", "2026-12-23T00:00:00.000Z");
    expect(meta).toEqual({
      totalPosts: 2742,
      minDate: "1999-12-31",
      maxDate: "2026-12-20",
      source: "source",
      fetchedAt: "2026-12-23T00:00:00.000Z",
    });
  });
});
