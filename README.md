# やさしいセキュリティ実験室

Webの攻撃と守りを、ブラウザの中だけで安全に体験できる学習用ラボ集です。
React（shadcn/ui ＋ Tailwind CSS）で作り、ビルド時に静的なHTMLへ書き出して Cloudflare Pages に置きます。

## フォルダ構成

公開されるのは、ビルドで作られる `dist/` の中だけです。

```
security-labs/
├── index.html / 404.html   各ページの入口（タイトルと説明文はここに書く）
├── labs/
│   ├── _template/          新しいラボのひな形（コピーして使う。公開されない）
│   ├── csrf/               CSRF体験ラボ（index.html ＋ page.tsx 画面 ＋ logic.ts 仕組み）
│   ├── xss/                XSS体験ラボ            （同上）
│   ├── sqli/               SQLインジェクション体験ラボ（同上）
│   └── phishing-url/       フィッシングURL見分けラボ （同上）
├── src/
│   ├── site.ts             ★サイト名・SNSリンク・ラボの登録簿（ここを編集する）
│   ├── index.css           ★サイト全体の色・書体・角丸
│   ├── pages/              トップページと404ページ
│   └── components/
│       ├── ui/             shadcn/ui の部品（npx shadcn@latest add で追加）
│       ├── site-layout.tsx 共通ヘッダ・フッタ
│       └── lab.tsx         ラボ共通の部品（注意バナー、ブラウザの窓、防御の切り替え、解説）
├── public/                 そのまま公開されるファイル（_headers のCSP、favicon）
├── tools/
│   ├── prerender.mjs       ページの中身をHTMLに書き出す（ビルドの一部）
│   └── check.mjs           公開前チェック（ビルドの最後に実行される）
└── .github/workflows/check.yml   GitHub に push したときにも確認
```

## 見た目のルール

| ルール | 確認のしかた |
|---|---|
| 部品は shadcn/ui、スタイルは Tailwind CSS を使う。`<button>` などの直書き、`<style>`、`style={…}`、追加のCSSファイルは使わない | check.mjs |
| 色は `src/index.css` の変数（`bg-primary` など）だけを使う | check.mjs（直書きの16進カラー） |
| グラデーションを使わない | check.mjs |
| 紫（インディゴ・バイオレットを含む）を使わない | check.mjs |
| デプロイ前に `/ai-ui-check:ai-ui-check` で採点する | Claude Code で手動実行（CIでは動かない） |

## 各ラボのコードの読み方

どのラボも、仕組みの説明は `logic.ts` の先頭のコメントにまとまっています。まずそこを読んでから本体へ進んでください。

| ラボ | 読むところ | 中で何をしているか |
|---|---|---|
| CSRF | `cookieSent()` → `server()` | ブラウザが「Cookieを付けるか」、サーバが「受け付けるか」を順に判定する |
| XSS | `findExecutable()` → `rebuild()`（page.tsx）→ `effectOf()` | 投稿を DOMParser で解析するだけで実行はしない。危険な部品を見つけて印に置き換え、起きることを説明する |
| SQLi | `tokenize()` → `parse()` → `evalNode()` | 小さなSQLの読み取り機。入力が命令の意味をどう変えるかを、本物のデータベースなしで再現する |
| フィッシングURL | `analyze()` → `registrable()` | ブラウザ標準の URL クラスで分解し、ホスト名の右端から本当の持ち主を取り出す |

## 最初にやること

`src/site.ts` を開いて、`name`（サイト名）、`noteUrl`、`threadsUrl` を書き換えます。サイト名を変えたら `index.html` の `<title>` も合わせます。

## 手元で見る

Node.js 22.18 以上が必要です。

```bash
npm install        # 最初の1回
npm run dev        # 編集しながら見る
npm run build      # 公開用の dist/ を作り、公開前チェックまで行う
npm run preview    # dist/ を見る
```

`_headers` は Cloudflare 上でしか効かないので、手元では見た目と動きだけ確認します。

## 新しいラボを追加する手順

1. ひな形をコピーする
   ```bash
   cp -r labs/_template labs/new-lab
   ```
2. `labs/new-lab/index.html` の「〇〇」と `data-page` を書き換え、画面を `page.tsx` に作る。攻撃と防御の判定は `logic.ts` に分ける
3. `src/site.ts` の `LABS` に1件足す（作っている間は `status: "準備中"`）
4. `npm run lint && npm run typecheck && npm run build` を通す
5. Claude Code で `/ai-ui-check:ai-ui-check` を実行し、指摘を直す
6. 公開できる状態になったら、`status: "公開"` にして、`index.html` の `noindex` の行を消す

## ラボを作るときのルール（check.mjs が自動で確認します）

| ルール | 理由 |
|---|---|
| ページ全体を `<LabLayout>` で包む | 注意バナーを必ず表示するため |
| HTMLにインラインの `<script>` や `onclick=` を書かない | `_headers` のCSPで動かない。page.tsx に書く |
| `fetch` / `XMLHttpRequest` / `WebSocket` を使わない | ラボは外部と通信しない作りにする |
| パスワード欄を置かない | 本物のログイン画面（フィッシング）に見えないようにする |
| 外部に送信するフォームを置かない | 同上 |
| 実在の企業・サービス名を使わない（警告） | なりすましに見えないようにする。`みらい銀行`、`*.example` などの架空の名前を使う |

チェッカーでは確認できないので、自分で守ること：

- **本当に脆弱なサーバは置かない。** 動くのはすべてブラウザ内のシミュレーションだけにする。本物の脆弱なアプリで練習したいときは、自分のPCの Docker 上で OWASP Juice Shop や DVWA を動かす
- **実在の製品の脆弱性を突くコード（エクスプロイト）は載せない**
- 画面に利用者の入力を出すときは `{value}` とそのまま書く（`dangerouslySetInnerHTML` は check.mjs が止める）

## Cloudflare Pages に公開する

### 初回

1. このフォルダを GitHub のリポジトリにして push する
2. Cloudflare のダッシュボード → Workers & Pages → 作成 → Pages → 「Git に接続」
3. GitHub を連携し、このリポジトリを選ぶ
4. ビルド設定
   | 項目 | 値 |
   |---|---|
   | フレームワーク プリセット | なし |
   | ビルドコマンド | `npm run build` |
   | ビルド出力ディレクトリ | `dist` |
5. 「保存してデプロイ」。数十秒で `https://<プロジェクト名>.pages.dev` に公開される

ビルドコマンドに公開前チェックを入れているので、ルール違反のラボがあると**ビルドが失敗して公開されません**（前の版が出たまま）。

### 2回目以降

見た目を変えたときは、push の前に Claude Code で `/ai-ui-check:ai-ui-check` を実行します。

```bash
git add .
git commit -m "XSSラボの説明を追加"
git push
```

push すると自動で公開されます。main 以外のブランチに push すると、本番とは別の「プレビュー用URL」で確認できます。

### 公開後の確認

ブラウザの開発者ツール（ネットワークタブ）で、ページのレスポンスヘッダに `Content-Security-Policy` が付いていることを確認してください。
