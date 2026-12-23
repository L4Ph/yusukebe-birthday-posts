import { describe, expect, test } from "vitest";
import { decodeHtmlEntities, parsePostsHtml } from "./fetch-posts.js";

const item = (url: string, date: string, title: string): string =>
  `<li>\n      <a href="${url}">${date} - ${title}</a>\n    </li>`;

describe("decodeHtmlEntities", () => {
  test("decodes named, decimal, and hex entities", () => {
    expect(decodeHtmlEntities("Next.js&#43;microCMS")).toBe("Next.js+microCMS");
    expect(decodeHtmlEntities("A &amp; B &lt;tag&gt; &quot;q&quot; &#39;x&#39;")).toBe(
      `A & B <tag> "q" 'x'`,
    );
    expect(decodeHtmlEntities("&#x3042;&#x3044;")).toBe("あい");
  });

  test("decodes double-encoded entities but stops", () => {
    expect(decodeHtmlEntities("IVS CTO Night&amp;amp;Day")).toBe("IVS CTO Night&Day");
    expect(decodeHtmlEntities("There&amp;#39;s")).toBe("There's");
    expect(decodeHtmlEntities("i&amp;apos;m here")).toBe("i'm here");
  });

  test("leaves unknown or malformed entities alone", () => {
    expect(decodeHtmlEntities("AT&T")).toBe("AT&T");
    expect(decodeHtmlEntities("&unknown; &#x110000; &#0; &amp")).toBe(
      "&unknown; &#x110000; &#0; &amp",
    );
  });
});

describe("parsePostsHtml", () => {
  const html = `
    <ul>
      ${item("https://yusukebe.com/posts/2024/b/", "2024-05-31", "B &amp;amp; C")}
      ${item("https://yusukebe.com/posts/2024/a/", "2024-05-31", "A")}
      ${item("https://yusukebe.com/posts/2023/c/", "2023-05-31", "  C   title  ")}
      ${item("https://yusukebe.com/posts/2023/d/", "2023-05-31", "")}
      ${item("https://example.com/posts/2023/x/", "2023-05-31", "not yusukebe")}
      <li><a href="https://yusukebe.com/about/">about</a></li>
    </ul>
  `;

  test("extracts posts, decodes titles, and sorts newest first then by URL", () => {
    expect(parsePostsHtml(html)).toEqual([
      {
        date: "2024-05-31",
        title: "A",
        url: "https://yusukebe.com/posts/2024/a/",
      },
      {
        date: "2024-05-31",
        title: "B & C",
        url: "https://yusukebe.com/posts/2024/b/",
      },
      {
        date: "2023-05-31",
        title: "C title",
        url: "https://yusukebe.com/posts/2023/c/",
      },
      {
        date: "2023-05-31",
        title: "",
        url: "https://yusukebe.com/posts/2023/d/",
      },
    ]);
  });

  test("deduplicates repeated URLs", () => {
    const repeated = item("https://yusukebe.com/posts/2024/a/", "2024-05-31", "first") +
      item("https://yusukebe.com/posts/2024/a/", "2024-05-31", "second");
    expect(parsePostsHtml(repeated)).toEqual([
      {
        date: "2024-05-31",
        title: "first",
        url: "https://yusukebe.com/posts/2024/a/",
      },
    ]);
  });

  test("returns an empty list when there are no post items", () => {
    expect(parsePostsHtml("<p>nothing</p>")).toEqual([]);
  });
});
