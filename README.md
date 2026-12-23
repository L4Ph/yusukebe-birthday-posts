# 生まれた日の記事

生まれた日を入力すると、[ゆーすけべー日記の Posts](https://yusukebe.com/posts/) から
**同じ月日**に書かれた記事を年を問わずすべて表示するサイトです。

Hono の SSR + [hono-handle](https://github.com/L4Ph/hono-handle) のハイドレーションで動きます。

## 起動

```sh
npm install
npm run dev          # クライアントをビルドして http://127.0.0.1:3000 で起動（watch）
npm run dev -- --host  # 0.0.0.0 で待ち受け（LAN からアクセス可能）
# または
npm run build && npm start
```

`PORT` / `HOST` 環境変数、または `--host` / `--host=0.0.0.0` で待ち受け先を変えられます
（既定は `127.0.0.1:3000`）。

## 仕様

- 入力: ページの日付入力、または `/?birthday=YYYY-MM-DD`
- 照合: 誕生日の **月日** と記事の月日を比較（年は問わない）
  - 例: `1981-05-31` → 2013-05-31, 2007-05-31, 2003-05-31 の 6 記事
  - `2024-02-29` → 2008-02-29 の 1 記事
- 並び順: 日付の新しい順、同日は URL 昇順
- 空の日（例: `01-11`）: 「記事はありませんでした」を表示
- 無題の記事（2010-09-23）: 「（無題の記事）」として表示
- 不正な日付（`2023-02-29` など）: エラーメッセージを表示し、API は 400 を返す
- JS 無効でも、GET フォーム送信と SSR で結果を表示できる

### API

| Method | Path | 内容 |
| --- | --- | --- |
| GET | `/api/posts?date=YYYY-MM-DD` | `{ birthday, posts }` を返す。不正・欠落は 400 |
| GET | `/api/meta` | 収録件数・期間・取得日 |

### データ

`data/posts.json` は `https://yusukebe.com/posts/` の一覧 HTML を取得して保存したスナップショットです
（2742 記事、1999-12-31〜2026-12-20、取得日 2026-12-23）。
更新するには次を実行します。

```sh
npm run fetch:posts
```

タイトルの HTML エンティティは二重エンコード分も含めてデコードし、URL の重複は除去します。
記事本文は取得せず、タイトルから元記事へリンクします。

## Cloudflare Workers へのデプロイ

`worker/index.ts` が `data/posts.json` をバンドルした Worker エントリで、
`cloudflare.config.ts` と `vite.config.ts`（`@cloudflare/vite-plugin`）でビルド・デプロイします。
ローカルの Node サーバー用クライアントビルドは `vite.node.config.ts` に分離しています。

```sh
npm run dev:cf         # cf dev で Workers ランタイム + Vite を起動
npm run build:cf       # cf build（.cloudflare/output/ に Build Output）
npx cf deploy --dry-run  # 認証なしでビルド・アップロード内容を検証
npm run deploy         # cf deploy（要 cf auth login）
```

未ログインで一時的に公開する場合は `npx cf deploy --temporary-account` を使えます
（60 分以内に表示される claim URL からアカウントを引き継ぐ必要があります）。

## 検証

```sh
npm run typecheck      # tsc --noEmit
npm test               # 単体・プロパティ・API/SSR・Worker テスト（76 tests）
npm run test:mutation  # 重要ロジックへの 15 ミューテーションがすべて殺されるか
npm run test:e2e       # Playwright（ハイドレーション、SSR、JS 無効、エラー系、モバイル幅）
npm run verify         # typecheck + test + e2e
```

## 既知の制限

- 記事データはスナップショットなので、新着記事は `npm run fetch:posts` で取り直す必要があります。
- 記事本文やサムネイルは表示しません（元記事へのリンクのみ）。
- 一時アカウントへのデプロイは 60 分で期限切れになります（claim しない場合）。
