#!/usr/bin/env node
// 公開前チェック: npm run build の最後に実行される（単独なら npm run check）
// Cloudflare のビルドでも動くので、エラーがあると公開そのものが止まる。
// ①「安全な教材」のルールと ②見た目を統一するルールを機械的に確認する。エラーが1つでもあれば終了コード1。
// AIっぽさの採点（/ai-ui-check:ai-ui-check）はここではできないので、デプロイ前に Claude Code で別に行う。
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { LABS } from "../src/site.ts";

const ROOT = join(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
const errors = [], warns = [];
const err = (where, msg) => errors.push(`✗ ${where}: ${msg}`);
const warn = (where, msg) => warns.push(`! ${where}: ${msg}`);
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");

if (!existsSync(DIST)) { console.log("dist/ がありません。先に npm run build を実行してください。"); process.exit(1); }

// ルートからの相対パスで、フォルダの下のファイルを全部返す
const filesIn = dir => readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })
  .filter(f => f.isFile()).map(f => join(f.parentPath, f.name).slice(ROOT.length + 1));

// 実在の企業・サービス名（なりすましに見えないよう、ラボ本文には出さない）
const BRANDS = ["Google", "Amazon", "Apple", "Microsoft", "PayPay", "楽天", "三菱UFJ", "三井住友", "みずほ",
  "ゆうちょ", "LINE", "Facebook", "Instagram", "Netflix", "GMO", "ヤマト", "佐川", "日本郵便", "ドコモ", "au", "ソフトバンク"];

/* ---------- ラボの登録簿 ---------- */
const bySlug = new Map(LABS.map(l => [l.slug, l]));
for (const l of LABS) {
  if (!/^[a-z0-9-]+$/.test(l.slug)) err(`site.ts(${l.slug})`, "slug は半角英小文字・数字・ハイフンだけにしてください");
  if (!["公開", "準備中"].includes(l.status)) err(`site.ts(${l.slug})`, `status は「公開」か「準備中」: ${l.status}`);
  if (l.status === "公開" && !existsSync(join(ROOT, "labs", l.slug, "index.html")))
    err(`site.ts(${l.slug})`, `公開になっているのに labs/${l.slug}/index.html がありません`);
}

/* ---------- ① 安全な教材のルール ---------- */
const labDirs = readdirSync(join(ROOT, "labs"), { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith("_")).map(d => d.name);

for (const slug of labDirs) {
  const where = `labs/${slug}`;
  if (!existsSync(join(DIST, where, "index.html"))) { err(where, "dist に出力されていません（index.html を確認して npm run build）"); continue; }
  const html = read("dist", where, "index.html");   // 書き出し済みの、実際に公開されるHTML
  const code = filesIn(where).filter(f => /\.tsx?$/.test(f)).map(f => read(f)).join("\n");
  const lab = bySlug.get(slug);

  if (!lab) warn(where, "src/site.ts の LABS に登録されていないので、トップページに出ません");
  if (!html.includes(`data-page="labs/${slug}"`)) err(where, `index.html の data-page を "labs/${slug}" にしてください`);
  if (!html.includes("学習用のシミュレーションです。")) err(where, "注意バナーが出ていません。ページ全体を <LabLayout> で包んでください");

  // CSPで動かない書き方
  if (/<script(?![^>]*\bsrc=)[^>]*>\s*\S/.test(html)) err(where, "インラインの <script> があります（CSPでブロックされます）");
  if (/<[a-z][^>]*\son[a-z]+\s*=\s*["']/i.test(html)) err(where, "HTMLに onclick などの属性があります（CSPでブロックされます）");

  if (/type\s*=\s*[{"']*password/i.test(html + code)) err(where, "パスワード欄は置かないでください（本物のログイン画面に見えるため）");
  if (/<form[^>]*\baction\s*=\s*["'{]*https?:/i.test(html + code)) err(where, "外部に送信するフォームがあります");
  for (const [re, name] of [[/\bfetch\s*\(/, "fetch"], [/XMLHttpRequest/, "XMLHttpRequest"], [/WebSocket/, "WebSocket"], [/sendBeacon/, "sendBeacon"]])
    if (re.test(code)) err(where, `${name} を使っています。ラボは外部と通信しない作りにしてください`);
  if (/dangerouslySetInnerHTML\s*=/.test(code)) err(where, "dangerouslySetInnerHTML は使わないでください（利用者の入力がHTMLとして動いてしまう）");
  if (/\beval\s*\(|new Function\s*\(/.test(code)) warn(where, "eval / new Function は使わないでください");

  // 公開の準備
  if (lab?.status === "公開" && /name=["']robots["'][^>]*noindex/.test(html)) warn(where, "公開なのに noindex が残っています");
  if (/〇〇/.test(html)) warn(where, "テンプレートの「〇〇」が残っています");
  const text = html.replace(/<[^>]+>/g, " ");
  for (const b of BRANDS)
    if (new RegExp(`(^|[^A-Za-z])${b}([^A-Za-z]|$)`).test(text)) warn(where, `実在の企業・サービス名「${b}」が本文にあります。架空の名前にしてください`);
}

/* ---------- ② 見た目を統一するルール ---------- */
// 紫（インディゴ・バイオレットを含む）かどうか。灰色に近い色は除く
function isPurpleRgb(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 40) return false;
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return isPurpleHue(h * 60);
}
const isPurpleHue = h => h >= 232 && h <= 325;

function purpleIn(text) {
  const hits = [];
  for (const [c, hex] of text.matchAll(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi)) {
    const full = hex.length < 6 ? [...hex].map(x => x + x).join("") : hex;
    if (isPurpleRgb(...[0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16)))) hits.push(c);
  }
  for (const [c, r, g, b] of text.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)[^)]*\)/gi)) if (isPurpleRgb(+r, +g, +b)) hits.push(c);
  for (const [c, h, s] of text.matchAll(/hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[^)]*\)/gi)) if (+s > 15 && isPurpleHue(+h)) hits.push(c);
  // oklch は色相の目盛りが違う（インディゴが約 270、マゼンタが約 330）
  for (const [c, ch, h] of text.matchAll(/oklch\(\s*[\d.]+%?\s+([\d.]+)\s+([\d.]+)[^)]*\)/gi)) if (+ch > 0.04 && +h >= 270 && +h <= 335) hits.push(c);
  for (const [c] of text.matchAll(/-(?:indigo|violet|purple|fuchsia)-\d{2,3}\b|[:"'\s](?:indigo|violet|purple|fuchsia|magenta|blueviolet|rebeccapurple)(?=[;"'\s}])/gi)) hits.push(c.trim());
  return [...new Set(hits)];
}
const GRADIENT = /(?:linear|radial|conic)-gradient\(|\bbg-(?:gradient-to|linear|radial|conic)\b|<(?:linear|radial)Gradient/i;

const sources = [...filesIn("src"), ...filesIn("labs"), ...filesIn("public"), "index.html", "404.html"].filter(f => /\.(tsx?|css|html|svg)$/.test(f));
for (const f of [...sources, ...filesIn("dist").filter(f => f.endsWith(".css"))]) {
  const text = read(f);
  if (GRADIENT.test(text)) err(f, "グラデーションは使わないでください（単色にする）");
  const purple = purpleIn(text);
  if (purple.length) err(f, `紫系の色は使わないでください: ${purple.join(", ")}`);
}

// shadcn/ui と Tailwind でそろえる（src/components/ui は shadcn/ui 本体なので対象外）
for (const f of sources.filter(f => !f.startsWith(join("src", "components", "ui")))) {
  const text = read(f);
  if (/\.tsx$/.test(f)) {
    for (const [, tag] of text.matchAll(/^\s*(?:return\s+)?(?:\{.*)?<(button|input|textarea|select|table)[\s>]/gm)) err(f, `<${tag}> を直接書かず、@/components/ui の shadcn/ui 部品を使ってください`);
    if (/\bstyle=\{/.test(text)) err(f, "style={…} ではなく Tailwind のクラスを使ってください");
    if (/#[0-9a-f]{6}\b|-\[#/i.test(text)) err(f, "色を直接書かず、src/index.css の変数（bg-primary など）を使ってください");
  }
  if (/\.html$/.test(f) && /<style|\sstyle=/i.test(text)) err(f, "<style> や style 属性ではなく Tailwind のクラスを使ってください");
  if (/\.css$/.test(f) && f !== join("src", "index.css")) err(f, "CSSファイルは src/index.css だけにしてください");
}

console.log(`ラボ ${labDirs.length} 本・登録 ${LABS.length} 件・ソース ${sources.length} ファイルを確認しました。`);
for (const w of warns) console.log(w);
for (const e of errors) console.log(e);
if (errors.length) { console.log(`\nエラー ${errors.length} 件。直してから公開してください。`); process.exit(1); }
console.log(warns.length ? `\n警告 ${warns.length} 件（公開はできますが確認してください）。` : "\n機械チェックは問題ありません。デプロイ前に Claude Code で /ai-ui-check:ai-ui-check も実行してください。");
