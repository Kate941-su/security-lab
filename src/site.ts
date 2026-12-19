/*
 * サイト全体の設定とラボの登録簿。
 * 新しいラボを作ったら LABS に1件足すだけで、トップページに並びます。
 *
 *   slug    : labs/ の下のフォルダ名（URLは /labs/<slug>/ になる）
 *   status  : "公開" か "準備中"（準備中はトップに「近日公開」として出るだけで、リンクしない）
 *   level   : "やさしい" / "ふつう" / "発展"
 */
export const SITE = {
  name: "やさしいセキュリティ実験室",          // サイト名（好きに変えてください）
  description: "Webの攻撃と守りを、ブラウザの中だけで安全に体験できる学習用ラボ集です。",
  noteUrl: "",                                  // 例: "https://note.com/あなたのID"。空ならリンクを出さない
  threadsUrl: ""                                // 例: "https://www.threads.com/@あなたのID"
};

export type Lab = {
  slug: string;
  title: string;
  summary: string;
  level: string;
  tags: string[];
  status: string;
};

export const LABS: Lab[] = [
  {
    slug: "csrf",
    title: "CSRF体験ラボ",
    summary: "ログインしたまま罠サイトを開くと、押していない送金が実行される。SameSite・CSRFトークン・Originチェックの効き方を切り替えて比べる。",
    level: "ふつう",
    tags: ["Web", "Cookie", "SameSite"],
    status: "公開"
  },
  {
    slug: "xss",
    title: "XSS体験ラボ",
    summary: "掲示板の書き込みに混ぜたスクリプトが、読んだ人のブラウザで動いてしまう仕組みと、エスケープによる防ぎ方。",
    level: "ふつう",
    tags: ["Web", "エスケープ"],
    status: "公開"
  },
  {
    slug: "sqli",
    title: "SQLインジェクション体験ラボ",
    summary: "ログイン欄に ' や -- を混ぜると、SQL文の意味が書き換わって他人としてログインできてしまう。組み立てられるSQL文と、プレースホルダによる防ぎ方を目で見る。",
    level: "ふつう",
    tags: ["Web", "データベース"],
    status: "公開"
  },
  {
    slug: "phishing-url",
    title: "フィッシングURL見分けラボ",
    summary: "本物そっくりのURLのどこが違うのかを、9問のクイズで見抜く練習。気になるURLを部品に分けて持ち主を調べるツール付き。",
    level: "やさしい",
    tags: ["人を狙う攻撃"],
    status: "公開"
  }
];
