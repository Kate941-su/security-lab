/*
 * =====================================================================
 *  フィッシングURL見分けラボ
 * =====================================================================
 *
 * ■ フィッシングのURLはなぜ見分けにくいのか
 *   URLの中で「どのサイトに行くか」を決めるのは、ホスト名の一番右の部分（登録ドメイン）だけ。
 *   攻撃者はそれ以外の場所（サブドメイン、パス、@ の左など）に本物の名前を入れて、
 *   ぱっと見で本物に見せかける。
 *
 * ■ このファイルでやっていること
 *   ① ブラウザ標準の URL クラスで、URLを部品（スキーム・ユーザー名・ホスト・パス…）に分ける
 *   ② ホスト名の右端から「登録ドメイン（持ち主）」を取り出す
 *   ③ よくある「だましの手口」に当てはまるかを調べて、説明を付ける
 *   URLを開いたり、どこかへ送信したりはしない（文字列として調べるだけ）。
 *
 * ■ 注意：登録ドメインの取り出しは簡易版
 *   本来は Public Suffix List（co.jp のような「2段の末尾」の一覧）を使う。
 *   ここでは代表的なものだけを SUFFIX2 に入れている。
 * =====================================================================
 */
export const REAL = "mirai-bank.example";   // 本物のドメイン（架空）

// ---- 問題 [URL, 本物か, 届いた状況, 解説] ----
export const QUESTIONS: [url: string, isReal: boolean, mail: string, why: string][] = [
  ["https://www.mirai-bank.example/login", true,
    "公式アプリの「ログイン」ボタンから開いたページ",
    "一番右が mirai-bank.example なので本物。左の www. は本物の持ち主が付けたサブドメイン。"],
  ["https://mirai-bank.example.secure-login.example/", false,
    "「口座が一時停止されました」というSMSのリンク",
    "本物の名前が左側に入っているが、一番右は secure-login.example。持ち主は別人。左側には誰でも好きな文字を付けられる。"],
  ["https://mirai-bank-login.example/", false,
    "「不正ログインを検知しました」というメールのリンク",
    "mirai-bank-login.example は mirai-bank.example とはまったく別のドメイン。ハイフンでつなげるだけで、誰でも取得できてしまう。"],
  ["https://rnirai-bank.example/", false,
    "「ポイント失効のお知らせ」というメールのリンク",
    "先頭が m ではなく r と n。小さい文字だと m に見える古典的な手口。"],
  ["https://login.mirai-bank.example/account", true,
    "公式サイトのメニューから開いたページ",
    "一番右が mirai-bank.example なので本物。login. はサブドメイン、/account はサイトの中の場所。"],
  ["https://mirai-bank.example@secure-check.example/", false,
    "「本人確認のお願い」というメールのリンク",
    "@ があると、その左はただのユーザー名として扱われる。実際の行き先は @ の右の secure-check.example。"],
  ["https://m\u0456rai-bank.example/", false,
    "「セキュリティ強化のお知らせ」というメールのリンク",
    "2文字目の i が、見た目がそっくりな外国の文字（キリル文字の і）。ブラウザの内部では xn-- から始まる別の名前（Punycode）になり、完全に別のドメイン。"],
  ["https://www.mirai-bank.example/login?next=https://gift-campaign.example", true,
    "公式サイトからログインを求められたページ",
    "行き先は mirai-bank.example なので本物。? より後ろは「付け足しの情報」で、行き先は変わらない。ただし、ログイン後に next の先へ飛ばすサイトの作りによっては、偽サイトへ誘導されることもある（オープンリダイレクト）。"],
  ["https://mirai-bank.examp1e/", false,
    "「キャンペーン当選」というSNSのメッセージのリンク",
    "末尾が example ではなく examp1e（数字の 1）。一番右の部分こそ、いちばん注意して読む場所。"]
];

/* -------------------------------------------------------------------
 * ② 登録ドメイン（持ち主）を取り出す
 *    例：login.mirai-bank.example → mirai-bank.example
 *        www.shop.co.jp           → shop.co.jp（co.jp は2段の末尾）
 * ------------------------------------------------------------------- */
const SUFFIX2 = new Set(["co.jp", "ne.jp", "or.jp", "ac.jp", "go.jp", "ed.jp", "lg.jp", "co.uk", "org.uk", "ac.uk", "com.au", "co.kr", "com.cn"]);

function registrable(host: string): string {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.startsWith("[")) return host;   // IPアドレス
  const labels = host.split(".").filter(Boolean);
  if (labels.length <= 2) return labels.join(".");
  const last2 = labels.slice(-2).join(".");
  return SUFFIX2.has(last2) ? labels.slice(-3).join(".") : last2;
}

/* -------------------------------------------------------------------
 * ① と ③：URLを分解し、だましの手口を調べる
 * ------------------------------------------------------------------- */
export type Analysis = { u: URL; host: string; shownHost: string; owner: string; sub: string; warns: string[] };

export function analyze(raw: string): Analysis | { error: string } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return { error: "URLとして読めませんでした。https:// から始まる形で入れてください。" }; }

  // ブラウザが見せるホスト名（見た目）は、@ の右、最初の / ? # の手前
  const afterScheme = raw.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  const authority = afterScheme.split(/[/?#]/)[0];
  const shownHost = authority.slice(authority.lastIndexOf("@") + 1).replace(/:\d+$/, "");

  const host = u.hostname;                         // 実際の行き先（外国の文字は xn-- の形になる）
  const owner = registrable(host);
  const sub = host.endsWith(owner) ? host.slice(0, host.length - owner.length).replace(/\.$/, "") : "";

  const warns: string[] = [];
  if (u.username || u.password || authority.includes("@")) warns.push("@ が含まれています。@ の左は行き先ではありません。");
  if (/xn--/.test(host)) warns.push(`外国の文字が含まれています。見た目は「${shownHost}」でも、実際は「${host}」という別の名前です。`);
  if (u.protocol === "http:") warns.push("http:// は通信が暗号化されません。ログインやカード番号の入力には使いません。");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) warns.push("住所が数字（IPアドレス）です。正規のサービスではまず使いません。");
  if (sub.split(".").filter(Boolean).length >= 3) warns.push("サブドメインがとても長いです。本物の名前を左側に詰め込む手口によく使われます。");
  if (owner.replace(/\.[^.]+$/, "").includes(REAL.replace(/\.[^.]+$/, "")) && owner !== REAL) warns.push(`「${REAL}」に似せた別のドメインです。`);

  return { u, host, shownHost, owner, sub, warns };
}
