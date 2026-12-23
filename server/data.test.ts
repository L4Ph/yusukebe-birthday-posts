import { describe, expect, test } from "vitest";
import { loadPostsData, parsePostsData } from "./data.js";

const validRaw = (): Record<string, unknown> => ({
  source: "https://yusukebe.com/posts/",
  fetchedAt: "2026-12-23T00:00:00.000Z",
  posts: [
    {
      date: "2024-02-29",
      title: "leap",
      url: "https://yusukebe.com/posts/2024/leap/",
    },
  ],
});

describe("parsePostsData", () => {
  test("parses a valid payload and computes meta", () => {
    const data = parsePostsData(validRaw());
    expect(data.posts).toHaveLength(1);
    expect(data.meta).toEqual({
      totalPosts: 1,
      minDate: "2024-02-29",
      maxDate: "2024-02-29",
      source: "https://yusukebe.com/posts/",
      fetchedAt: "2026-12-23T00:00:00.000Z",
    });
  });

  test.each([
    ["null", null],
    ["array", []],
    ["missing source", { ...validRaw(), source: undefined }],
    ["missing fetchedAt", { ...validRaw(), fetchedAt: 1 }],
    ["missing posts", { ...validRaw(), posts: "nope" }],
    ["empty posts", { ...validRaw(), posts: [] }],
    [
      "non-object post",
      { ...validRaw(), posts: ["nope"] },
    ],
    [
      "missing title",
      { ...validRaw(), posts: [{ date: "2024-01-01", url: "https://yusukebe.com/posts/x/" }] },
    ],
    [
      "invalid date",
      {
        ...validRaw(),
        posts: [
          { date: "2023-02-29", title: "x", url: "https://yusukebe.com/posts/x/" },
        ],
      },
    ],
    [
      "unexpected url",
      {
        ...validRaw(),
        posts: [{ date: "2024-01-01", title: "x", url: "https://example.com/x/" }],
      },
    ],
    [
      "duplicate url",
      {
        ...validRaw(),
        posts: [
          { date: "2024-01-01", title: "x", url: "https://yusukebe.com/posts/x/" },
          { date: "2024-01-02", title: "y", url: "https://yusukebe.com/posts/x/" },
        ],
      },
    ],
  ])("rejects %s", (_label, raw) => {
    expect(() => parsePostsData(raw)).toThrow();
  });

  test("loads the committed snapshot", () => {
    const data = loadPostsData();
    expect(data.posts.length).toBe(2742);
    expect(data.posts[0].date).toBe("2026-12-20");
  });
});
