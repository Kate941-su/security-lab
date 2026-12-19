import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { BrowserWindow, Columns, DefenseOption, LabHeading, LabLayout, LearnSection } from "@/components/lab";
import { cn } from "@/lib/utils";
import { ATTACKS, BANK, CSRF_TOKEN, EVIL, SESSION_ID, START, send, yen, type Defense, type Outcome, type SameSite, type Transfer } from "./logic";

const FIRST_HINT = "まずは防御なしのまま「このページを開くだけ」を押してみてください。";

const SAME_SITE: [value: SameSite, description: string][] = [
  ["None", "どこからでも付ける"],
  ["Lax", "別サイトからは画面遷移のGETだけ付ける"],
  ["Strict", "別サイトからは一切付けない"],
];

type LogEntry = Outcome & { no: number; label: string };

function hintFor({ ok, attack }: Outcome) {
  if (!attack) return ok ? "正規の振込は通りました。防御を入れても、本人の操作が通ることが大事です。" : "正規の振込が止まりました。設定を確認してください。";
  return ok ? "攻撃が成功しました。どの防御を入れれば止まるか試してみてください。" : "攻撃を防ぎました。ログのどの段階で止まったか（ブラウザかサーバか）を見比べてください。";
}

export default function CsrfLab() {
  const [login, setLogin] = useState(true);
  const [balance, setBalance] = useState(START);
  const [lost, setLost] = useState(0);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [hint, setHint] = useState(FIRST_HINT);
  const [to, setTo] = useState("さとう");
  const [amount, setAmount] = useState("5000");
  const [defense, setDefense] = useState<Defense>({ sameSite: "None", checkToken: false, checkOrigin: false, allowGet: true });
  const change = (patch: Partial<Defense>) => setDefense((d) => ({ ...d, ...patch }));

  function run(transfer: Transfer, label: string) {
    const result = send(transfer, defense, login, balance);
    if (result.ok) {
      setBalance(balance - transfer.amount);
      if (result.attack) setLost(lost + transfer.amount);
    }
    setLog([{ ...result, label, no: log.length + 1 }, ...log]);
    setHint(hintFor(result));
  }

  // 正規の振込：銀行の画面に埋め込まれたトークンを一緒に送る
  function submit(ev: FormEvent) {
    ev.preventDefault();
    const n = parseInt(amount.replace(/[^\d]/g, ""), 10) || 0;
    run({ method: "POST", kind: "sub", origin: BANK, to: to.trim() || "（未入力）", amount: n, token: CSRF_TOKEN }, "正規：銀行の振込フォーム");
  }

  function reset() {
    setBalance(START);
    setLost(0);
    setLog([]);
    setHint(FIRST_HINT);
  }

  return (
    <LabLayout
      title="CSRF体験ラボ"
      intro="あなたは「みらい銀行」にログインしたまま、別のタブで怪しいサイトを開いてしまいます。ブラウザがログインのCookieを勝手に付けて送るせいで、あなたが押していない送金が実行される。それがCSRFです。「防御の設定」を切り替えて、どこで止まるかを確かめてください。"
    >
      <Columns>
        <BrowserWindow origin={BANK} path="/mypage">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{login ? "ログイン中：たなか さん" : "ログアウト中"}</span>
            <Button variant="outline" size="sm" onClick={() => setLogin(!login)}>{login ? "ログアウト" : "ログイン"}</Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">普通預金 残高</p>
          <p className="text-4xl font-semibold tabular-nums">{yen(balance)}</p>
          <form onSubmit={submit} className="mt-5 grid gap-4">
            <FieldGroup className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="to">振込先</FieldLabel>
                <Input id="to" value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" />
              </Field>
              <Field>
                <FieldLabel htmlFor="amount">金額</FieldLabel>
                <Input id="amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} autoComplete="off" />
              </Field>
            </FieldGroup>
            <Button type="submit" className="justify-self-start">振り込む（正規の操作）</Button>
          </form>
          <div className="mt-5 border-t pt-3 text-sm">
            <p className="text-muted-foreground">このブラウザのCookie（bank.example 用）</p>
            <p className="mt-1 font-mono break-all">{login ? `session=${SESSION_ID}; Secure; HttpOnly; SameSite=${defense.sameSite}` : "（なし）"}</p>
          </div>
        </BrowserWindow>

        <BrowserWindow origin={EVIL} path="/win" tone="trap">
          <h2 className="text-2xl font-semibold">おめでとうございます！</h2>
          <p className="mt-2 leading-relaxed">あなたは抽選で選ばれました。下のどれかを開くとプレゼントを受け取れます（という罠のサイトです）。</p>
          <div className="mt-4 grid gap-2">
            {ATTACKS.map((a) => (
              <Button
                key={a.button}
                className="h-auto flex-col items-start gap-0.5 bg-trap-foreground py-2.5 text-left text-base whitespace-normal text-trap hover:bg-trap-foreground/90"
                onClick={() => run({ ...a, origin: EVIL, to: "こうげきしゃ", amount: 100000, token: null }, a.label)}
              >
                {a.button}
                <span className="text-sm font-normal break-all text-white">{a.detail}</span>
              </Button>
            ))}
          </div>
        </BrowserWindow>
      </Columns>

      <Columns className="lg:grid-cols-[1.3fr_1fr]">
        <section>
          <LabHeading>bank.example に届いたリクエスト</LabHeading>
          <div className="grid max-h-140 gap-3 overflow-auto p-px" role="log">
            {log.length === 0 && (
              <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">まだリクエストはありません。正規の振込をするか、罠のサイトのボタンを押してください。</p>
            )}
            {log.map((e) => (
              <Card key={e.no} className={cn("gap-0 py-0", e.ok && e.attack && "ring-2 ring-destructive")}>
                <pre className="overflow-x-auto bg-muted px-3 py-2.5 font-mono text-sm leading-relaxed">{`#${e.no} ${e.label}\n${e.raw}`}</pre>
                <div className="grid gap-1.5 border-t px-3 py-2.5">
                  <Badge variant="secondary" className="h-auto whitespace-normal">ブラウザ：{e.why}</Badge>
                  <p className={e.ok && !e.attack ? "text-success" : e.ok ? "font-semibold text-destructive" : "text-foreground"}>
                    {e.ok && e.attack && "攻撃成功："}{e.message}
                  </p>
                </div>
              </Card>
            ))}
          </div>
          <Button variant="outline" className="mt-3" onClick={reset}>残高とログをリセット</Button>
        </section>

        <section>
          <LabHeading>防御の設定</LabHeading>
          <div className="grid gap-5">
            <FieldSet>
              <FieldLegend variant="label">ログインCookieの SameSite 属性</FieldLegend>
              <FieldDescription>別サイトから来たリクエストにCookieを付けるかをブラウザが決める</FieldDescription>
              <RadioGroup value={defense.sameSite} onValueChange={(v) => change({ sameSite: v as SameSite })}>
                {SAME_SITE.map(([value, description]) => (
                  <FieldLabel key={value} htmlFor={`same-${value}`}>
                    <Field orientation="horizontal">
                      <RadioGroupItem id={`same-${value}`} value={value} />
                      <FieldContent>
                        <FieldTitle>{value}</FieldTitle>
                        <FieldDescription>{description}</FieldDescription>
                      </FieldContent>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            </FieldSet>
            <div className="grid gap-2">
              <DefenseOption title="CSRFトークン" description="正規のフォームにだけ埋め込んだ秘密の値を、サーバが照合する" checked={defense.checkToken} onChange={(checkToken) => change({ checkToken })} />
              <DefenseOption title="Origin ヘッダの検証" description="Origin が https://bank.example 以外なら拒否する（GETには通常 Origin が付かない点に注意）" checked={defense.checkOrigin} onChange={(checkOrigin) => change({ checkOrigin })} />
              <DefenseOption title="GETでも送金を受け付ける（悪い設計）" description="状態を変える処理をGETで受けると、画像やリンクからでも実行される" checked={defense.allowGet} onChange={(allowGet) => change({ allowGet })} />
            </div>
            <div className="border-t pt-4">
              <p className="text-sm text-muted-foreground">盗まれた金額</p>
              <p className={cn("text-3xl font-semibold tabular-nums", lost > 0 && "text-destructive")}>{yen(lost)}</p>
              <p className="mt-2 text-sm leading-relaxed" role="status">{hint}</p>
            </div>
          </div>
        </section>
      </Columns>

      <LearnSection
        steps={[
          <>防御なし（SameSite=None）で「このページを開くだけ」→ 10万円が消える。ログの <code>Cookie: session=…</code> と <code>Origin: https://free-gift.example</code> に注目。</>,
          "SameSite を Lax に → 隠しフォームと画像は止まる。でも「受け取る」リンクは通る（GETで送金を受け付けているから）。",
          "「GETでも送金を受け付ける」を外す → リンクも止まる。状態を変える処理はPOSTに限る、が基本。",
          "「GETでも送金を受け付ける」を入れ直し、SameSite を None に戻して、Origin 検証だけを有効に → POSTの罠は止まるが、画像とリンクは通る。GETには Origin が付かないから。",
          "次に CSRFトークンだけ有効に → Cookieは付いて届くのに、トークンが無いので拒否される。正規の振込は通ることも確認。",
        ]}
        notes={[
          ["なぜ起きるのか", "ブラウザは「どのサイトから送られたか」に関係なく、宛先のサイトのCookieを付けて送ってきた（SameSite=None の動き）。サーバはCookieしか見ていないので、本人の操作と区別できない。"],
          ["攻撃者にできないこと", "攻撃者は送らせることはできても、銀行の画面を読むことはできない（同一オリジンポリシー）。だから画面に埋め込まれたCSRFトークンを知りようがない。これがトークン方式が効く理由。"],
          ["実際の現場では", "現在の主要ブラウザは、SameSiteを指定しないCookieをLax扱いにするものが多い。それでも古い環境やGETで状態を変える実装、SameSite=Noneが必要な連携では穴が残るので、トークンやOrigin検証と重ねて守る。"],
        ]}
      />
    </LabLayout>
  );
}
