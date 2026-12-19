import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BrowserWindow, Columns, DefenseOption, LabHeading, LabLayout, LearnSection } from "@/components/lab";
import { cn } from "@/lib/utils";
import { COLUMNS, PRESETS, USERS, login, splitSql, type LoginResult, type User } from "./logic";

const INPUT = "border-b-2 border-code-input text-code-input";

/* SQL文を、入力部分（黄色の下線）とコメント部分（取り消し線）に分けて表示する */
function SqlView({ result, user, pass }: { result: LoginResult; user: string; pass: string }) {
  return (
    <pre className="rounded-lg bg-code p-4 font-mono leading-loose whitespace-pre-wrap text-code-foreground wrap-anywhere">
      {result.mode === "ph" ? (
        <>
          SELECT * FROM users WHERE name = <b className="text-code-value">?</b> AND password = <b className="text-code-value">?</b>
          {"\n\n-- 値として後から渡されるもの\n① "}
          <span className={INPUT}>{JSON.stringify(user)}</span>
          {"\n② "}
          <span className={INPUT}>{JSON.stringify(pass)}</span>
        </>
      ) : (
        <>
          {result.prefix}
          {splitSql(result.where, result.commentAt, user, pass).map((p, i) => (
            <span key={i} className={cn(p.input && INPUT, p.comment && "text-code-muted line-through")}>{p.text}</span>
          ))}
        </>
      )}
    </pre>
  );
}

function UserTable({ rows, highlightFirst = false, empty }: { rows: User[]; highlightFirst?: boolean; empty?: string }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>{COLUMNS.map((c) => <TableHead key={c}>{c}</TableHead>)}</TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && <TableRow><TableCell colSpan={COLUMNS.length}>{empty}</TableCell></TableRow>}
        {rows.map((r, i) => (
          <TableRow key={r.id} className={cn(highlightFirst && i === 0 && "bg-destructive/10 font-semibold")}>
            {COLUMNS.map((c) => <TableCell key={c}>{r[c]}</TableCell>)}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function resultMessage(r: LoginResult, user: string, showError: boolean): { tone: "plain" | "good" | "bad"; title: string; text: string } {
  if (r.mode === "raw" && r.error) {
    return showError
      ? { tone: "bad", title: "データベースエラー", text: `SQL error: ${r.error}  ← 入力がSQL文にそのまま入っていることが攻撃者に分かってしまう` }
      : { tone: "bad", title: "ログインに失敗しました", text: "（エラーの詳細は画面に出さず、記録だけ残す設定）" };
  }
  const who = r.rows[0];
  if (who) {
    const injected = who.name !== user;
    return {
      tone: injected ? "bad" : "good",
      title: `ログイン成功：${who.name} さん（${who.role}）`,
      text: injected ? `入力したユーザー名「${user}」とは別の人としてログインできてしまった。` : "正しいユーザー名とパスワードでログインしました。",
    };
  }
  return { tone: "plain", title: "ログインに失敗しました", text: r.mode === "ph" ? "入力は「値」として比べられただけ。記号が入っていても命令にはならない。" : "条件に合う行がありませんでした。" };
}

export default function SqliLab() {
  const [input, setInput] = useState({ user: "tanaka", pass: "' OR '1'='1" });
  const [submitted, setSubmitted] = useState(input);
  const [placeholder, setPlaceholder] = useState(false);
  const [showError, setShowError] = useState(true);

  // SQL文は入力中も組み立て直して見せる。ログインの判定はボタンを押したとき
  const typing = login(input.user, input.pass, placeholder);
  const result = login(submitted.user, submitted.pass, placeholder);
  const failed = result.mode === "raw" && !!result.error;
  const message = resultMessage(result, submitted.user, showError);

  return (
    <LabLayout
      title="SQLインジェクション体験ラボ"
      intro={<>架空の会社「みらい商事」の社員ポータルは、ログイン欄に入力された文字をそのままSQL文（データベースへの命令）の中に貼り付けています。入力に <code>'</code> や <code>--</code> を混ぜると、命令の意味そのものが書き換わり、パスワードを知らなくてもログインできてしまいます。データベースはこのページの中で動く小さな模型で、本物は使いません。</>}
    >
      <Columns className="lg:grid-cols-[1fr_1.3fr]">
        <BrowserWindow origin="https://portal.example" path="/login">
          <h2 className="text-2xl font-semibold">社員ポータル</h2>
          <form className="mt-4 grid gap-4" onSubmit={(e) => { e.preventDefault(); setSubmitted(input); }}>
            <Field>
              <FieldLabel htmlFor="user">ユーザー名</FieldLabel>
              <Input id="user" className="font-mono" autoComplete="off" spellCheck={false} value={input.user} onChange={(e) => setInput({ ...input, user: e.target.value })} />
            </Field>
            <Field>
              <FieldLabel htmlFor="pass">パスワード（デモなので入力は表示されます）</FieldLabel>
              <Input id="pass" className="font-mono" autoComplete="off" spellCheck={false} value={input.pass} onChange={(e) => setInput({ ...input, pass: e.target.value })} />
            </Field>
            <Button type="submit" className="justify-self-start">ログイン</Button>
          </form>
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="お手本の入力">
            {PRESETS.map(([label, user, pass]) => (
              <Button key={label} variant="secondary" size="sm" onClick={() => { setInput({ user, pass }); setSubmitted({ user, pass }); }}>{label}</Button>
            ))}
          </div>
          <Alert role="status" variant={message.tone === "bad" ? "destructive" : "default"} className={cn("mt-5", message.tone === "bad" && "border-destructive", message.tone === "good" && "border-success text-success")}>
            <AlertTitle className="text-base">{message.title}</AlertTitle>
            <AlertDescription className="wrap-anywhere">{message.text}</AlertDescription>
          </Alert>
        </BrowserWindow>

        <div className="grid gap-8 *:min-w-0">
          <section>
            <LabHeading>サーバの中で組み立てられたSQL文</LabHeading>
            <SqlView result={typing} user={input.user} pass={input.pass} />
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">黄色の下線があなたの入力。<s>取り消し線</s>の部分は <code>--</code> 以降なのでコメントとして無視されます。</p>
          </section>
          <section>
            <LabHeading>データベースが返した行</LabHeading>
            <p className="mb-2 text-sm leading-relaxed text-muted-foreground">本来は画面に出ない裏側の結果です。1行でも返ればログイン成功になり、先頭の行の人としてログインします。</p>
            <UserTable rows={result.rows} highlightFirst empty={failed ? "（エラーのため結果なし）" : "0行（該当なし）"} />
          </section>
        </div>
      </Columns>

      <Columns>
        <section>
          <LabHeading>防御の設定</LabHeading>
          <div className="grid gap-2">
            <DefenseOption title="プレースホルダ（パラメータ化クエリ）" description="SQL文の形を先に決めて、入力は「値」として後から渡す。入力が命令に混ざらない。根本対策" checked={placeholder} onChange={(on) => { setPlaceholder(on); setSubmitted(input); }} />
            <DefenseOption title="エラーの詳細を画面に出す（悪い設定）" description="データベースのエラー文をそのまま見せると、攻撃者に中の構造を教えてしまう" checked={showError} onChange={(on) => { setShowError(on); setSubmitted(input); }} />
          </div>
        </section>
        <section>
          <LabHeading>ユーザー表（users）</LabHeading>
          <p className="mb-2 text-sm leading-relaxed text-muted-foreground">この模型のデータベースに入っている架空の社員です。実際のシステムではパスワードをこのまま保存せず、ハッシュ化して保存します。</p>
          <UserTable rows={USERS} />
        </section>
      </Columns>

      <LearnSection
        steps={[
          "「正しいログイン」→ 普通にログインできる。SQL文の黄色い部分が、ちゃんと文字の中に収まっていることを確認。",
          "「' だけ」→ 文字の囲みが壊れてエラーになる。エラー文から「入力がSQLにそのまま入っている」ことが攻撃者に分かってしまう。",
          "「パスワード欄で OR」→ 条件が「常に正しい」に書き換わり、表の先頭の管理者としてログインできる。",
          "「admin' --」→ パスワードの確認部分がコメントになって消える。",
          "プレースホルダを有効に → どの入力も「ただの値」として扱われ、すべて失敗する。",
        ]}
        notes={[
          ["なぜ起きるのか", "プログラムが、命令（SQL文）と利用者の入力を、ただの文字列としてつなげているから。データベースには、どこまでが命令でどこからが入力かが分からない。"],
          ["なぜプレースホルダで防げるのか", "命令の形を先にデータベースへ渡し、入力は後から「値」として渡す。どんな記号が入っていても値は値のままで、命令の一部にはならない。"],
          ["実際の現場では", "ログインの突破だけでなく、表の中身を丸ごと抜き出されたり、書き換えられたりする。古くから知られているのに、今も情報漏えいの原因になり続けている。"],
        ]}
      />
    </LabLayout>
  );
}
