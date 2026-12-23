import { describe, expect, test } from "vitest";
import worker, { createWorker } from "./index.js";

const request = (path: string): Request => new Request(`https://example.com${path}`);

describe("Worker entry", () => {
  test("serves the posts API with the bundled snapshot", async () => {
    const response = await worker.fetch(request("/api/posts?date=1981-05-31"));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { posts: { date: string; url: string }[] };
    expect(body.posts).toHaveLength(6);
    expect(body.posts[0].date).toBe("2013-05-31");
  });

  test("renders the production SSR page with built asset paths", async () => {
    const response = await createWorker(false).fetch(request("/?birthday=1981-05-31"));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("5月31日に書かれた記事");
    expect(html).toContain("/assets/client.js");
    expect(html).toContain("/assets/main.css");
  });

  test("renders the dev SSR page with Vite's client entry", async () => {
    const response = await createWorker(true).fetch(request("/"));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("/src/main.tsx");
    expect(html).not.toContain("/assets/main.css");
  });

  test("rejects invalid dates", async () => {
    const response = await worker.fetch(request("/api/posts?date=2023-02-29"));
    expect(response.status).toBe(400);
  });
});
