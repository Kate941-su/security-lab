/*
 * =====================================================================
 *  SQLインジェクション体験ラボ（すべてブラウザ内のシミュレーション）
 * =====================================================================
 *
 * ■ SQLインジェクションとは
 *   プログラムがSQL文を「文字列のつなぎ合わせ」で作っていると、
 *       "SELECT * FROM users WHERE name = '" + 入力 + "' AND password = '" + 入力 + "'"
 *   入力に ' （文字の囲みを閉じる記号）や -- （ここから先はコメント）を混ぜることで、
 *   SQL文の「意味」そのものを書き換えられてしまう。
 *
 * ■ このラボの作り
 *   本物のデータベースは使わない。代わりにこのファイルの中に、
 *     ① tokenize() …… SQL文を単語（トークン）に分ける
 *     ② parse()    …… 単語の並びを「条件の木」に組み立てる
 *     ③ evalNode() …… 表の各行について、条件が成り立つかを判定する
 *   という、小さなSQLの読み取り機を作っている（WHERE句の比較・AND・OR・NOT・かっこ・コメントだけ対応）。
 *   本物のデータベースも、大まかには同じ順番で命令を読んでいる。
 *
 * ■ 防御
 *   プレースホルダ : SQL文の形を先に決め、入力は後から「値」として渡す。入力は命令にならない。
 * =====================================================================
 */
// ---- 模型のデータベース（架空の社員）。先頭の行が管理者なのがポイント ----
export type User = { id: number; name: string; password: string; role: string };

export const USERS: User[] = [
  { id: 1, name: "admin",  password: "Xr9!mQ2#vL", role: "管理者" },
  { id: 2, name: "tanaka", password: "sakura2026", role: "一般" },
  { id: 3, name: "sato",   password: "umi-no-hi7", role: "一般" }
];
export const COLUMNS = ["id", "name", "password", "role"] as const;
type Column = (typeof COLUMNS)[number];

// ---- お手本の入力 [ボタン名, ユーザー名, パスワード] ----
export const PRESETS: [string, string, string][] = [
  ["正しいログイン", "tanaka", "sakura2026"],
  ["パスワード違い", "tanaka", "password"],
  ["' だけ", "tanaka", "'"],
  ["パスワード欄で OR", "tanaka", "' OR '1'='1"],
  ["admin' --", "admin' --", "なんでもいい"],
  ["' OR 1=1 --", "' OR 1=1 --", ""]
];

class SqlError extends Error {}

type Value = string | number;
type Token = { k: string; v?: Value; at: number };
type Node =
  | { lit: Value }
  | { col: Column }
  | { op: "NOT"; x: Node }
  | { op: string; l: Node; r: Node };

/* -------------------------------------------------------------------
 * ① トークナイザ：SQL文を単語に分ける
 *   'abc'  → 文字列      123 → 数値      name → 列名
 *   AND / OR / NOT → キーワード      = != <> < > <= >= → 比較記号
 *   --     → ここから行末まではコメント（読み飛ばす）
 *   ;      → 文の区切り
 *   ' が閉じられていないと「認識できない」エラーになる
 * ------------------------------------------------------------------- */
function tokenize(src: string): { tokens: Token[]; commentAt: number } {
  const t: Token[] = [];
  let i = 0, commentAt = -1;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (src.startsWith("--", i)) { commentAt = i; break; }          // 以降はすべて無視
    if (c === "'") {                                                // 文字列。'' は ' 1文字の意味
      let j = i + 1, v = "";
      for (;;) {
        if (j >= src.length) throw new SqlError(`unrecognized token: "${src.slice(i)}"`);
        if (src[j] === "'") { if (src[j + 1] === "'") { v += "'"; j += 2; continue; } break; }
        v += src[j++];
      }
      t.push({ k: "str", v, at: i }); i = j + 1; continue;
    }
    if (/[0-9]/.test(c)) { let j = i; while (j < src.length && /[0-9.]/.test(src[j])) j++; t.push({ k: "num", v: Number(src.slice(i, j)), at: i }); i = j; continue; }
    if (/[A-Za-z_]/.test(c)) {
      let j = i; while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
      const w = src.slice(i, j), up = w.toUpperCase();
      t.push(["AND", "OR", "NOT"].includes(up) ? { k: up, at: i } : { k: "id", v: w.toLowerCase(), at: i });
      i = j; continue;
    }
    const two = src.slice(i, i + 2);
    if (["!=", "<>", "<=", ">="].includes(two)) { t.push({ k: "op", v: two, at: i }); i += 2; continue; }
    if ("=<>".includes(c)) { t.push({ k: "op", v: c, at: i }); i++; continue; }
    if (c === "(" || c === ")") { t.push({ k: c, at: i }); i++; continue; }
    if (c === ";") { t.push({ k: ";", at: i }); i++; continue; }
    throw new SqlError(`near "${c}": syntax error`);
  }
  return { tokens: t, commentAt };
}

/* -------------------------------------------------------------------
 * ② パーサ：単語の並びを「条件の木」にする
 *   優先順位（弱い → 強い）： OR → AND → NOT → 比較 → 値
 *   例：name = 'a' AND password = '' OR '1'='1'
 *       → ( name='a' AND password='' ) OR ( '1'='1' )   ← AND が先にまとまる
 *       → 右側が常に正しいので、全体も常に正しい！
 * ------------------------------------------------------------------- */
function parse(tokens: Token[]): Node {
  let p = 0;
  const peek = (): Token | undefined => tokens[p];
  const take = (k?: string): Token => { const x = tokens[p]; if (!x || (k && x.k !== k)) throw new SqlError(`near "${x ? x.v ?? x.k : "末尾"}": syntax error`); p++; return x; };

  const orExpr = (): Node => { let l = andExpr(); while (peek()?.k === "OR") { p++; l = { op: "OR", l, r: andExpr() }; } return l; };
  const andExpr = (): Node => { let l = notExpr(); while (peek()?.k === "AND") { p++; l = { op: "AND", l, r: notExpr() }; } return l; };
  const notExpr = (): Node => { if (peek()?.k === "NOT") { p++; return { op: "NOT", x: notExpr() }; } return cmp(); };
  const cmp = (): Node => { const l = value(); if (peek()?.k === "op") { const o = String(take().v); return { op: o, l, r: value() }; } return l; };
  const value = (): Node => {
    const x = peek();
    if (!x) throw new SqlError("incomplete input");
    if (x.k === "str" || x.k === "num") { p++; return { lit: x.v! }; }
    if (x.k === "id") { p++; const col = COLUMNS.find((c) => c === x.v); if (!col) throw new SqlError(`no such column: ${x.v}`); return { col }; }
    if (x.k === "(") { p++; const e = orExpr(); take(")"); return e; }
    throw new SqlError(`near "${x.v ?? x.k}": syntax error`);
  };

  const tree = orExpr();
  if (peek()?.k === ";") { p++; if (p < tokens.length) throw new SqlError("複数のSQL文を一度に実行することはできません"); }
  if (p < tokens.length) throw new SqlError(`near "${tokens[p].v ?? tokens[p].k}": syntax error`);
  return tree;
}

/* -------------------------------------------------------------------
 * ③ 評価器：表の1行について、条件の木が成り立つかを判定する
 *   SQLと同じく「0 以外の数＝真」。'1' のような数字の文字列は数として比べる。
 * ------------------------------------------------------------------- */
const num = (v: Value): number => typeof v === "number" ? v : (/^-?\d+(\.\d+)?$/.test(v) ? Number(v) : NaN);
const truthy = (v: Value): boolean => { const x = num(v); return !Number.isNaN(x) && x !== 0; };

function evalNode(n: Node, row: User): Value {
  if ("lit" in n) return n.lit;
  if ("col" in n) return row[n.col];
  if ("x" in n) return truthy(evalNode(n.x, row)) ? 0 : 1; // NOT
  const cmpv = (a: Value, b: Value): number => { const x = num(a), y = num(b); return !Number.isNaN(x) && !Number.isNaN(y) ? x - y : String(a).localeCompare(String(b)); };
  switch (n.op) {
    case "OR":  return truthy(evalNode(n.l, row)) || truthy(evalNode(n.r, row)) ? 1 : 0;
    case "AND": return truthy(evalNode(n.l, row)) && truthy(evalNode(n.r, row)) ? 1 : 0;
    case "=":  return cmpv(evalNode(n.l, row), evalNode(n.r, row)) === 0 ? 1 : 0;
    case "!=": case "<>": return cmpv(evalNode(n.l, row), evalNode(n.r, row)) !== 0 ? 1 : 0;
    case "<":  return cmpv(evalNode(n.l, row), evalNode(n.r, row)) < 0 ? 1 : 0;
    case ">":  return cmpv(evalNode(n.l, row), evalNode(n.r, row)) > 0 ? 1 : 0;
    case "<=": return cmpv(evalNode(n.l, row), evalNode(n.r, row)) <= 0 ? 1 : 0;
    case ">=": return cmpv(evalNode(n.l, row), evalNode(n.r, row)) >= 0 ? 1 : 0;
  }
  throw new SqlError("unknown operator");
}

/* -------------------------------------------------------------------
 * ログイン処理（サーバのプログラムの代わり）
 * ------------------------------------------------------------------- */
export type LoginResult =
  | { mode: "ph"; rows: User[] }
  | { mode: "raw"; prefix: string; where: string; commentAt: number; rows: User[]; error?: string };

export function login(u: string, pw: string, placeholder: boolean): LoginResult {
  // --- 防御あり：プレースホルダ。入力はSQL文に混ざらず、値として比べられるだけ ---
  if (placeholder) {
    const rows = USERS.filter(r => r.name === u && r.password === pw);
    return { mode: "ph", rows };
  }
  // --- 防御なし：文字列をつなげてSQL文を作る（これが脆弱な書き方） ---
  const prefix = "SELECT * FROM users WHERE ";
  const where = "name = '" + u + "' AND password = '" + pw + "'";
  try {
    const { tokens, commentAt } = tokenize(where);
    const tree = parse(tokens);
    const rows = USERS.filter(r => truthy(evalNode(tree, r)));   // 条件が「真」になった行だけ返す
    return { mode: "raw", prefix, where, commentAt, rows };
  } catch (e) {
    if (!(e instanceof SqlError)) throw e;
    return { mode: "raw", prefix, where, commentAt: -1, rows: [], error: e.message };
  }
}

/* -------------------------------------------------------------------
 * SQL文を「利用者の入力か」「コメントで無視されるか」で区切る（画面の色分け用）
 * ------------------------------------------------------------------- */
export type SqlPart = { text: string; input: boolean; comment: boolean };

export function splitSql(where: string, commentAt: number, u: string, pw: string): SqlPart[] {
  // where の中で、どこからどこまでが利用者の入力か
  const a1 = "name = '".length, b1 = a1 + u.length;
  const a2 = b1 + "' AND password = '".length, b2 = a2 + pw.length;
  const parts: SqlPart[] = [];
  for (let i = 0; i < where.length; i++) {
    const input = (i >= a1 && i < b1) || (i >= a2 && i < b2);
    const comment = commentAt >= 0 && i >= commentAt;
    const last = parts.at(-1);
    if (last && last.input === input && last.comment === comment) last.text += where[i];
    else parts.push({ text: where[i], input, comment });
  }
  return parts;
}
