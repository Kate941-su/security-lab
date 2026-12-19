import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LabHeading, LabLayout, Columns } from "@/components/lab";
import { cn } from "@/lib/utils";
import { QUESTIONS, REAL, analyze, type Analysis } from "./logic";

const RULES = [
  ["見るのは「://」から最初の「/」まで", "その間がサイトの住所（ホスト名）。後ろのパスや ? 以降は行き先を変えない。"],
  ["住所は右から読む", "持ち主は一番右の部分（mirai-bank.example）。左に何が付いていても、右が違えば別人のサイト。"],
  ["「@」の左は飾り", "@ があると、その左はただのユーザー名扱い。本当の住所は @ の右。"],
  ["似た文字に注意", "rn と m、l と 1、見た目が同じ外国の文字。"],
];

const OWNER = "rounded-sm bg-primary/10 px-1 font-semibold text-primary";
const TRICK = "font-semibold text-destructive";

/* URLを分解した結果。quiz のときだけ「みらい銀行かどうか」を書き添える */
function Parts({ result: a, quiz = false }: { result: Analysis; quiz?: boolean }) {
  const rest = a.u.pathname + a.u.search + a.u.hash;
  const note = !quiz ? "（このドメインを登録した人・会社のサイト）" : a.owner === REAL ? "（本物のみらい銀行）" : "（みらい銀行ではない）";
  const rows: [string, ReactNode][] = [["スキーム", <code>{a.u.protocol}//</code>]];
  if (a.u.username) rows.push(["@ の左（飾り）", <code className={TRICK}>{decodeURIComponent(a.u.username)}</code>]);
  if (a.shownHost !== a.host) rows.push(["見た目のホスト", <code className={TRICK}>{a.shownHost}</code>]);
  rows.push(["ホスト名", <code>{a.sub && `${a.sub}.`}<span className={OWNER}>{a.owner}</span></code>]);
  rows.push(["持ち主", <><code className={OWNER}>{a.owner}</code>{note}</>]);
  if (rest && rest !== "/") rows.push(["パス以降", <code>{rest}</code>]);
  return (
    <dl className="divide-y border-y text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[7.5rem_1fr] gap-2 py-2">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 wrap-anywhere [&_code]:font-mono">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Quiz() {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<boolean[]>([]); // 「本物」と答えたら true
  const [url, isReal, mail, why] = QUESTIONS[index];
  const answered = index < answers.length;
  const correct = (i: number) => answers[i] === QUESTIONS[i][1];
  const score = answers.filter((_, i) => correct(i)).length;
  const last = index === QUESTIONS.length - 1;
  const parsed = analyze(url);

  function next() {
    if (last) setAnswers([]);
    setIndex(last ? 0 : index + 1);
  }

  return (
    <Columns className="lg:grid-cols-[1.5fr_1fr]">
      <Card className="text-base">
        <CardContent className="py-2">
          <p className="text-sm text-muted-foreground">第{index + 1}問 / 全{QUESTIONS.length}問</p>
          <h2 className="mt-1 text-lg font-semibold">このリンクの行き先は、本物の「みらい銀行」ですか？</h2>
          <p className="mt-3 text-sm text-muted-foreground">届いた状況：{mail}</p>
          <p className="mt-3 rounded-lg bg-code p-4 font-mono text-lg wrap-anywhere text-code-foreground sm:text-xl">{url}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[true, false].map((real) => (
              <Button
                key={String(real)}
                variant="outline"
                size="lg"
                disabled={answered}
                className={cn("disabled:opacity-100", answered && real === isReal && "border-success text-success", answered && real !== isReal && answers[index] === real && "border-destructive text-destructive")}
                onClick={() => setAnswers([...answers, real])}
              >
                {real ? "本物" : "偽物"}
              </Button>
            ))}
          </div>
          {answered && (
            <div className="mt-5 grid gap-4">
              <p role="status" className={cn("text-lg font-semibold", correct(index) ? "text-success" : "text-destructive")}>
                {correct(index) ? "正解！" : "残念…"}{isReal ? "これは本物です。" : "これは偽物です。"}
              </p>
              {"error" in parsed ? <p>{parsed.error}</p> : <Parts result={parsed} quiz />}
              <p className="leading-relaxed">{why}</p>
              <Button className="justify-self-start" onClick={next}>{last ? "最初からやり直す" : "次の問題へ"}</Button>
            </div>
          )}
        </CardContent>
      </Card>

      <section>
        <LabHeading>正解数</LabHeading>
        <p className="text-4xl font-semibold tabular-nums">{score} / {answers.length}</p>
        <div className="mt-3 flex gap-1" aria-hidden="true">
          {QUESTIONS.map((_, i) => (
            <span key={i} className={cn("h-2 flex-1 rounded-sm bg-border", i < answers.length && (correct(i) ? "bg-success" : "bg-destructive"), i === index && "outline-2 outline-offset-1 outline-primary")} />
          ))}
        </div>
        <ol className="mt-6 divide-y border-y text-sm">
          {RULES.map(([title, text]) => (
            <li key={title} className="py-3">
              <p className="font-semibold">{title}</p>
              <p className="mt-0.5 leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </Columns>
  );
}

function UrlTool() {
  const [value, setValue] = useState("");
  const [result, setResult] = useState<ReturnType<typeof analyze>>();
  return (
    <section className="border-t pt-8">
      <LabHeading>URL分解ツール</LabHeading>
      <p className="max-w-[72ch] leading-relaxed text-muted-foreground">気になるURLを貼り付けると、部品に分けて持ち主（登録ドメイン）を示します。判定はこのページの中だけで行い、URLを開いたり送信したりはしません。</p>
      <form className="mt-4 flex max-w-3xl flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setResult(analyze(value)); }}>
        <Input className="min-w-60 flex-1 font-mono" value={value} onChange={(e) => setValue(e.target.value)} placeholder="https://..." spellCheck={false} autoComplete="off" aria-label="調べるURL" />
        <Button type="submit">分解する</Button>
      </form>
      <div className="mt-4 max-w-3xl" role="status">
        {result && ("error" in result ? <p>{result.error}</p> : (
          <>
            <Parts result={result} />
            {result.warns.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-destructive">
                {result.warns.map((w) => <li key={w}>{w}</li>)}
              </ul>
            )}
          </>
        ))}
      </div>
    </section>
  );
}

export default function PhishingUrlLab() {
  return (
    <LabLayout
      title="フィッシングURL見分けラボ"
      intro={<>架空の「みらい銀行」の本物のドメインは <code>mirai-bank.example</code> です。メールやSMSで届いたリンクのうち、どれが本物でどれが偽物か見抜いてください。答えると、URLを部品に分けて「本当の持ち主」がどこなのかを示します。ここに出てくるURLはどれも実在しません。</>}
    >
      <Quiz />
      <UrlTool />
    </LabLayout>
  );
}
