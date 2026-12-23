import { describe, expect, test } from "vitest";
import { INVALID_DATE_MESSAGE } from "../src/shared/posts.js";
import type { InitialState } from "../src/shared/posts.js";
import { createApp } from "./app.js";
import { loadPostsData } from "./data.js";

const data = loadPostsData();
const app = createApp({ data });

const extractInitialState = (html: string): InitialState => {
  const match = /window\.__INITIAL_STATE__ = (.*?);<\/script>/s.exec(html);
  if (!match) {
    throw new Error("initial state script not found");
  }
  return JSON.parse(match[1]) as InitialState;
};

describe("GET /api/posts", () => {
  test("returns posts matching the month-day across years", async () => {
    const response = await app.request("/api/posts?date=1981-05-31");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = (await response.json()) as {
      birthday: { year: number; month: number; day: number; monthDay: string };
      posts: { date: string; title: string; url: string }[];
    };
    expect(body.birthday).toEqual({ year: 1981, month: 5, day: 31, monthDay: "05-31" });
    expect(body.posts).toHaveLength(6);
    expect(body.posts[0]).toEqual({
      date: "2013-05-31",
      title: "YouTubeの再生リストをMetro UIで検索視聴出来る「Melodie」が出来た",
      url: "https://yusukebe.com/posts/2013/0531031337/",
    });
    for (let index = 1; index < body.posts.length; index++) {
      expect(
        body.posts[index - 1].date.localeCompare(body.posts[index].date),
      ).toBeGreaterThanOrEqual(0);
    }
  });

  test("ignores the year of the birthday", async () => {
    const response = await app.request("/api/posts?date=2024-02-29");
    expect(response.status).toBe(200);
    const body = (await response.json()) as { posts: { date: string }[] };
    expect(body.posts).toHaveLength(1);
    expect(body.posts[0].date).toBe("2008-02-29");
  });

  test("returns an empty list for a valid date with no posts", async () => {
    const response = await app.request("/api/posts?date=1981-01-11");
    expect(response.status).toBe(200);
    const body = (await response.json()) as { posts: unknown[] };
    expect(body.posts).toEqual([]);
  });

  test("requires the date query", async () => {
    const response = await app.request("/api/posts");
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "date query is required (YYYY-MM-DD)",
    });
  });

  test.each(["2023-02-29", "1981-5-31", "1981-13-01", "not-a-date", ""])(
    "rejects invalid date %j",
    async (date) => {
      const response = await app.request(`/api/posts?date=${encodeURIComponent(date)}`);
      expect(response.status).toBe(400);
      const body = (await response.json()) as { error: string };
      expect(body.error).toBe(date === "" ? "date query is required (YYYY-MM-DD)" : INVALID_DATE_MESSAGE);
    },
  );

  test("returns JSON 404 for unknown API routes", async () => {
    const response = await app.request("/api/unknown");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Not found" });
  });

  test("serves metadata", async () => {
    const response = await app.request("/api/meta");
    expect(response.status).toBe(200);
    const body = (await response.json()) as { meta: { totalPosts: number } };
    expect(body.meta.totalPosts).toBe(2742);
  });
});

describe("GET /", () => {
  test("renders the empty initial state with the form and client bundle", async () => {
    const response = await app.request("/");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    const html = await response.text();

    expect(html).toContain("<!doctype html>");
    expect(html).toContain('<div id="app">');
    expect(html).toContain('id="birthday-input"');
    expect(html).toContain('type="date"');
    expect(html).toContain("生まれた日の記事");
    expect(html).toContain("/assets/client.js");
    expect(html).toContain("/assets/main.css");
    expect(html).not.toContain("に書かれた記事</h2>");

    const initial = extractInitialState(html);
    expect(initial.birthday).toBe("");
    expect(initial.result).toBeNull();
    expect(initial.error).toBe("");
    expect(initial.meta.totalPosts).toBe(2742);
  });

  test("renders results on the server for a valid birthday query", async () => {
    const response = await app.request("/?birthday=1981-05-31");
    expect(response.status).toBe(200);
    const html = await response.text();

    expect(html).toContain("5月31日に書かれた記事");
    expect(html).toContain("1981年5月31日生まれ");
    expect(html).toContain("YouTubeの再生リストをMetro UIで検索視聴出来る「Melodie」が出来た");
    expect(html).toContain('href="https://yusukebe.com/posts/2013/0531031337/"');
    expect(html).toContain('rel="noopener noreferrer"');

    const initial = extractInitialState(html);
    expect(initial.birthday).toBe("1981-05-31");
    expect(initial.result?.posts).toHaveLength(6);
    expect(initial.error).toBe("");
  });

  test("renders the empty-day message on the server", async () => {
    const response = await app.request("/?birthday=1981-01-11");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("1月11日に書かれた記事はありませんでした。");
    expect(extractInitialState(html).result?.posts).toEqual([]);
  });

  test("renders the untitled fallback for an empty post title", async () => {
    const response = await app.request("/?birthday=1981-09-23");
    const html = await response.text();
    expect(html).toContain("（無題の記事）");
    expect(html).toContain("2010-09-23");
  });

  test("renders an error and escapes the query for invalid birthdays", async () => {
    const response = await app.request(
      "/?birthday=%3Cscript%3Ealert(1)%3C%2Fscript%3E",
    );
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain(INVALID_DATE_MESSAGE);
    const initial = extractInitialState(html);
    expect(initial.birthday).toBe("");
    expect(initial.result).toBeNull();
    expect(initial.error).toBe(INVALID_DATE_MESSAGE);
  });

  test("rejects an impossible calendar date in the query", async () => {
    const response = await app.request("/?birthday=2023-02-29");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain(INVALID_DATE_MESSAGE);
    expect(extractInitialState(html).result).toBeNull();
  });
});
