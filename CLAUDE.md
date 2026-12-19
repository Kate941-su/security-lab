# やさしいセキュリティ実験室

Webの攻撃と守りを、ブラウザの中だけで安全に体験できる学習用ラボ集。対象はセキュリティを学び始めた人。Cloudflare Pages で公開する静的サイト。

## コマンド

- `npm run dev` 開発サーバ
- `npm run lint` / `npm run typecheck`
- `npm run build` ビルド → HTML書き出し（tools/prerender.mjs）→ 公開前チェック（tools/check.mjs）

## UIのルール（必ず守る）

- 部品は **shadcn/ui**（`src/components/ui`）、スタイルは **Tailwind CSS** を使う。足りない部品は `npx shadcn@latest add <名前>` で足し、自作しない
- 追加した部品は、ボタン・入力欄の高さ 44px（`h-11`）など既存の調整に合わせる
- ラボの画面は `src/components/lab.tsx` の共通部品で組み立てる
- 色・書体・角丸は `src/index.css` の変数だけで決める。ページに色を直接書かない
- **グラデーションを使わない。紫（インディゴ・バイオレットを含む）を使わない**
- 絵文字をアイコン代わりにしない。同じ形のカードを横に並べず、罫線で区切った行にする
- **デプロイ（main への反映）の前に `/ai-ui-check:ai-ui-check` を実行する**。`dist/` の全ページを採点し、点が付いた項目は直すか、残す理由をユーザーに伝える。CIでは動かないので忘れない

## 設計の約束

- ラボは外部と通信しない。`public/_headers` のCSP（`connect-src 'none'`、`script-src 'self'`）をゆるめない
- 本当に脆弱なコードは動かさない。利用者の入力をHTMLとして差し込まない
- 実在の企業・サービス名を使わない。ドメインは `.example`
- 注意バナーは `LabLayout` が必ず出す。消す指定は作らない
- 攻撃と防御の判定は `logic.ts`、画面は `page.tsx`。`logic.ts` は読んで学ぶ教材でもあるので、説明のコメントを残す
- 描画時に `window` や `DOMParser` を使わない（ビルド時に Node で書き出すため）。操作後にだけ使う

ラボの追加手順と Cloudflare の設定は README.md を参照。

## まだ決まっていないこと

- `src/site.ts` の note・Threads のURL（空ならリンクを出さない）
