/** @jsxImportSource hono-handle */
import type { Component } from "hono-handle";
import {
  FETCH_ERROR_MESSAGE,
  INVALID_DATE_MESSAGE,
  formatBirthday,
  formatMonthDay,
  parseBirthday,
} from "./shared/posts.js";
import type { InitialState, SearchResult } from "./shared/posts.js";

type AppProps = {
  initial: InitialState;
};

const inputValue = (event: Event): string => (event.target as HTMLInputElement).value;

const isSearchResult = (value: unknown): value is SearchResult => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as { birthday?: unknown; posts?: unknown };
  return (
    typeof record.birthday === "object" &&
    record.birthday !== null &&
    Array.isArray(record.posts)
  );
};

const formatMetaDate = (isoDate: string): string => {
  const parsed = parseBirthday(isoDate);
  return parsed ? formatBirthday(parsed) : isoDate;
};

export const App: Component<AppProps> = (handle) => {
  const initial = handle.props.initial;
  let birthday = initial.birthday;
  let result = initial.result;
  let error = initial.error;
  let loading = false;
  let request: AbortController | null = null;
  let requestVersion = 0;

  const syncUrl = (value: string): void => {
    if (typeof window === "undefined") {
      return;
    }
    const url = new URL(window.location.href);
    if (value) {
      url.searchParams.set("birthday", value);
    } else {
      url.searchParams.delete("birthday");
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const runSearch = async (raw: string): Promise<void> => {
    const value = raw.trim();
    if (value === birthday && !error && (loading || result !== null)) {
      return;
    }

    request?.abort();
    const controller = new AbortController();
    request = controller;
    const version = ++requestVersion;

    if (value === "") {
      birthday = "";
      result = null;
      error = "";
      loading = false;
      request = null;
      syncUrl("");
      handle.update();
      return;
    }

    if (!parseBirthday(value)) {
      birthday = "";
      result = null;
      error = INVALID_DATE_MESSAGE;
      loading = false;
      request = null;
      handle.update();
      return;
    }

    birthday = value;
    result = null;
    error = "";
    loading = true;
    syncUrl(value);
    handle.update();

    try {
      const response = await fetch(`/api/posts?date=${encodeURIComponent(value)}`, {
        signal: controller.signal,
        headers: { accept: "application/json" },
      });
      const data: unknown = await response.json().catch(() => null);
      if (version !== requestVersion) {
        return;
      }
      if (!response.ok || !isSearchResult(data)) {
        throw new Error(`Request failed with ${response.status}`);
      }
      result = data;
    } catch {
      if (controller.signal.aborted || version !== requestVersion) {
        return;
      }
      result = null;
      error = FETCH_ERROR_MESSAGE;
    } finally {
      if (version === requestVersion) {
        loading = false;
        request = null;
        handle.update();
      }
    }
  };

  handle.signal.addEventListener("abort", () => {
    request?.abort();
  });

  return () => {
    const meta = handle.props.initial.meta;
    const resultBirthday = result?.birthday;

    return (
      <div class="app">
        <header class="hero">
          <p class="eyebrow">ゆーすけべー日記 × 誕生日</p>
          <h1>生まれた日の記事</h1>
          <p class="lede">
            生まれた日を入力すると、その月日に書かれた記事を年を問わずすべて表示します。
          </p>
        </header>

        <main>
          <section class="search-panel" aria-labelledby="search-title">
            <h2 id="search-title">生まれた日を入力</h2>
            <form
              class="birthday-form"
              method="get"
              action="/"
              onSubmit={(event) => {
                event.preventDefault();
                const input = document.getElementById("birthday-input") as HTMLInputElement | null;
                const value = input ? input.value : birthday;
                void runSearch(value);
              }}
            >
              <label class="field" for="birthday-input">
                <span>生まれた日</span>
                <input
                  id="birthday-input"
                  name="birthday"
                  type="date"
                  value={birthday}
                  min="1900-01-01"
                  max="2100-12-31"
                  autocomplete="bday"
                  required
                  aria-describedby="birthday-hint"
                  onInput={(event) => {
                    void runSearch(inputValue(event));
                  }}
                />
              </label>
              <button type="submit" class="button" disabled={loading}>
                {loading ? "検索中…" : "記事を探す"}
              </button>
            </form>
            <p id="birthday-hint" class="hint">
              同じ月日の記事を、年を問わずすべて表示します。
            </p>
            <p class="dataset">
              収録: {formatMetaDate(meta.minDate)} 〜 {formatMetaDate(meta.maxDate)} / 全
              {meta.totalPosts}記事
            </p>
          </section>

          <section
            class="results"
            aria-live="polite"
            aria-busy={loading ? "true" : "false"}
          >
            {error ? (
              <div class="notice notice--error" role="alert">
                {error}
              </div>
            ) : null}

            {loading ? (
              <div class="notice notice--loading">
                <p>記事を探しています…</p>
              </div>
            ) : null}

            {!loading && !error && result ? (
              result.posts.length > 0 ? (
                <>
                  <div class="result-head">
                    <div>
                      <h2>{formatMonthDay(result.birthday)}に書かれた記事</h2>
                      <p class="result-sub">
                        {resultBirthday ? formatBirthday(resultBirthday) : ""}生まれ ・
                        年を問わず {formatMonthDay(result.birthday)} の記事を表示中
                      </p>
                    </div>
                    <p class="result-count">
                      <strong>{result.posts.length}</strong>件
                    </p>
                  </div>
                  <ol class="post-list">
                    {result.posts.map((post) => (
                      <li class="post-item" key={post.url}>
                        <time class="post-date" datetime={post.date}>
                          <span class="post-year">{post.date.slice(0, 4)}</span>
                          <span class="post-md">{post.date.slice(5)}</span>
                        </time>
                        <a
                          class="post-link"
                          href={post.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span class="post-title">
                            {post.title.trim() || "（無題の記事）"}
                          </span>
                          <span class="post-arrow" aria-hidden="true">
                            ↗
                          </span>
                        </a>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <div class="notice notice--empty">
                  <p class="notice-emoji" aria-hidden="true">
                    📭
                  </p>
                  <p>{formatMonthDay(result.birthday)}に書かれた記事はありませんでした。</p>
                  <p class="hint">別の日付を試してみてください。</p>
                </div>
              )
            ) : null}

            {!loading && !error && !result ? (
              <div class="notice notice--empty">
                <p class="notice-emoji" aria-hidden="true">
                  🎂
                </p>
                <p>生まれた日を選ぶと、その日の記事がここに表示されます。</p>
              </div>
            ) : null}
          </section>
        </main>

        <footer class="footer">
          <p>
            記事データ:{" "}
            <a href="https://yusukebe.com/posts/" target="_blank" rel="noopener noreferrer">
              ゆーすけべー日記 Posts
            </a>
            （{meta.totalPosts}記事 / 取得日 {meta.fetchedAt.slice(0, 10)}）
          </p>
          <p>
            Built with{" "}
            <a href="https://hono.dev" target="_blank" rel="noopener noreferrer">
              Hono
            </a>{" "}
            +{" "}
            <a
              href="https://github.com/L4Ph/hono-handle"
              target="_blank"
              rel="noopener noreferrer"
            >
              hono-handle
            </a>
          </p>
        </footer>
      </div>
    );
  };
};
