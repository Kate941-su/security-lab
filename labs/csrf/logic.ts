/*
 * =====================================================================
 *  CSRF体験ラボ（すべてブラウザ内のシミュレーション）
 * =====================================================================
 *
 * ■ CSRF（クロスサイトリクエストフォージェリ）とは
 *   利用者がログインしたまま罠サイトを開くと、罠サイトが「銀行への送金リクエスト」を
 *   勝手に送らせる攻撃。ブラウザは宛先（銀行）のCookieを自動で付けて送るので、
 *   銀行のサーバには「本人からの正しいリクエスト」に見えてしまう。
 *
 * ■ このラボの登場人物
 *   - ブラウザ   : cookieSent() …… 「このリクエストにCookieを付けるか」を判断する
 *   - 銀行サーバ : server()     …… 「このリクエストを受け付けるか」を判断する
 *   - 罠サイト   : ATK          …… 3種類の手口で、銀行へリクエストを送らせる
 *
 * ■ 防御は「ブラウザ側」と「サーバ側」の2か所で効く
 *   ブラウザ側 : SameSite属性 …… 別サイトからのリクエストにCookieを付けない
 *   サーバ側   : CSRFトークン / Originヘッダの検証 / 状態を変える処理をPOSTに限定
 *   実際の現場では、1つに頼らず重ねて使う（多層防御）。
 * =====================================================================
 */
// ---- 登場するサイト（どちらも予約済みの架空ドメイン .example） ----
export const BANK = "https://bank.example";
export const EVIL = "https://free-gift.example";
export const START = 1000000;

// SESSION_ID : ログインCookieの中身。これを持っている人が「本人」とみなされる
// CSRF_TOKEN : 銀行の正規フォームにだけ埋め込まれる秘密の値
export const SESSION_ID = "a9f3c2e17b";
export const CSRF_TOKEN = "k7Q2x9Lm";

export type Method = "GET" | "POST";
export type Kind = "nav" | "sub";
export type SameSite = "None" | "Lax" | "Strict";
export type Defense = { sameSite: SameSite; checkToken: boolean; checkOrigin: boolean; allowGet: boolean };
export type ServerRequest = { method: Method; origin: string | null; cookie: boolean; token: string | null; to: string; amount: number };
export type Transfer = { origin: string; method: Method; kind: Kind; to: string; amount: number; token: string | null };
export type Outcome = { raw: string; why: string; ok: boolean; message: string; attack: boolean };

export const yen = (n: number) => "¥" + n.toLocaleString("ja-JP");

/* -------------------------------------------------------------------
 * ブラウザの判断：このリクエストにCookieを付けて送るか？
 *
 *   origin : リクエストを送らせたページのサイト
 *   method : GET か POST
 *   kind   : "nav" = 画面ごと移動（リンクを押した）
 *            "sub" = 画面の裏で送る（フォームの自動送信、<img>の読み込みなど）
 *
 * SameSite属性の意味（実際のブラウザの動きを単純化したもの）
 *   None   : どこから来たリクエストにも付ける（＝CSRFが成立する昔ながらの動き）
 *   Lax    : 別サイトからは「画面ごと移動するGET」だけに付ける
 *   Strict : 別サイトからは一切付けない
 * ------------------------------------------------------------------- */
export function cookieSent(origin: string, method: Method, kind: Kind, login: boolean, same: SameSite): [boolean, string] {
  if (!login) return [false, "ログインしていないのでCookie自体がない"];
  if (origin === BANK) return [true, "同じサイトからのリクエスト"];
  if (same === "None") return [true, "SameSite=None なので別サイトからでも付ける"];
  if (same === "Strict") return [false, "SameSite=Strict なので別サイトからは付けない"];
  // ここから下は Lax
  if (kind === "nav" && method === "GET") return [true, "SameSite=Lax でも、画面ごと移動するGETには付ける"];
  return [false, "SameSite=Lax なので、別サイトからのPOSTや画像読み込みには付けない"];
}

/* -------------------------------------------------------------------
 * 銀行サーバの判断：このリクエストを受け付けるか？
 * 上から順にチェックし、1つでも引っかかれば拒否する。
 * ------------------------------------------------------------------- */
export function server(req: ServerRequest, defense: Defense, balance: number): [boolean, string] {
  // ① Cookieが無い → 誰の操作か分からない
  if (!req.cookie) return [false, "401 未ログイン：Cookieが無いので誰の操作か分からず拒否"];

  // ② 状態を変える処理（送金）をGETで受け付けない
  //    GETは「画像の読み込み」や「リンク」でも送られてしまうため
  if (req.method === "GET" && !defense.allowGet) return [false, "405 送金はPOSTのみ受け付ける"];

  // ③ Originヘッダの検証：どのサイトから送られたかを確認
  //    ※ブラウザは通常、GETには Origin を付けない。だからGETはここをすり抜ける
  if (defense.checkOrigin && req.origin && req.origin !== BANK) return [false, `403 Originが ${req.origin} なので拒否`];

  // ④ CSRFトークンの照合：正規の画面にしか無い秘密の値を持っているか
  //    罠サイトは銀行の画面を読めない（同一オリジンポリシー）ので、この値を知りようがない
  if (defense.checkToken && req.token !== CSRF_TOKEN) return [false, "403 CSRFトークンが無い・一致しないので拒否"];

  // ⑤ ここまで来たら本人の操作とみなして実行
  if (!(req.amount > 0)) return [false, "400 金額が不正"];
  if (req.amount > balance) return [false, "400 残高不足"];
  return [true, `200 OK：${req.to} さんへ ${yen(req.amount)} を送金しました`];
}

/* -------------------------------------------------------------------
 * 1件のリクエストを「ブラウザ → サーバ」の順に流し、結果を返す
 * ------------------------------------------------------------------- */
export function send({ origin, method, kind, to, amount, token }: Transfer, defense: Defense, login: boolean, balance: number): Outcome {
  const [hasCookie, why] = cookieSent(origin, method, kind, login, defense.sameSite);

  // 実際に送られるHTTPリクエストの見た目を組み立てる
  const q = `to=${encodeURIComponent(to)}&amount=${amount}` + (token ? `&csrf_token=${token}` : "");
  const lines = method === "GET"
    ? [`GET /transfer?${q} HTTP/1.1`, "Host: bank.example"]
    : ["POST /transfer HTTP/1.1", "Host: bank.example", "Content-Type: application/x-www-form-urlencoded"];
  if (method === "POST") lines.push(`Origin: ${origin}`);          // POSTには Origin が付く
  else if (origin !== BANK) lines.push(`Referer: ${origin}/win`);  // GETには付かない（Refererは付くことがある）
  lines.push(hasCookie ? `Cookie: session=${SESSION_ID}` : "Cookie: （付いていない）");
  if (method === "POST") lines.push("", q);

  const [ok, message] = server({ method, origin: method === "POST" ? origin : null, cookie: hasCookie, token, to, amount }, defense, balance);
  return { raw: lines.join("\n"), why, ok, message, attack: origin !== BANK };
}

/* ---- 罠サイトの3つの手口 ---- */
export const ATTACKS: { button: string; detail: string; method: Method; kind: Kind; label: string }[] = [
  { button: "このページを開くだけ", detail: "隠しフォームが自動でPOST送信される", method: "POST", kind: "sub", label: "罠：隠しフォームの自動送信" },
  { button: "画像を表示するだけ", detail: '<img src="https://bank.example/transfer?to=…"> でGET', method: "GET", kind: "sub", label: "罠：<img> での読み込み" },
  { button: "「受け取る」リンクを押す", detail: "銀行のURLへ画面ごと移動（トップレベルのGET）", method: "GET", kind: "nav", label: "罠：リンクで銀行へ画面遷移" },
];
