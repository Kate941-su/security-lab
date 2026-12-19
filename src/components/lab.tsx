/* ラボのページで使う共通部品。見た目をそろえるため、各ラボはここと components/ui だけで組み立てる */
import { useId, type ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { SiteLayout } from "@/components/site-layout";

/* ラボページの外枠。注意バナーは必ず出る（消す指定は用意しない） */
export function LabLayout({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <SiteLayout
      notice={
        <div role="note" className="border-b bg-warning text-sm text-warning-foreground">
          <p className="mx-auto max-w-6xl px-4 py-2.5 leading-relaxed sm:px-8">
            <strong className="font-semibold">学習用のシミュレーションです。</strong>
            登場する企業・サイト・人物はすべて架空で、このページで入力した内容はどこにも送信されません。ここで学んだ手口を、許可なく実在のサイトやシステムに試すことは法律（不正アクセス禁止法など）で禁止されています。
          </p>
        </div>
      }
    >
      <div className="py-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-[72ch] leading-relaxed text-muted-foreground">{intro}</p>
      </div>
      <div className="grid gap-12">{children}</div>
    </SiteLayout>
  );
}

/* 左右2列（スマホでは縦に並ぶ） */
export function Columns({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid items-start gap-6 *:min-w-0 lg:grid-cols-2", className)}>{children}</div>;
}

export function LabHeading({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-xl font-semibold">{children}</h2>;
}

/* アドレスバー付きの「ブラウザの窓」。tone で誰の画面かを区別する */
export function BrowserWindow({ origin, path, tone = "site", children }: { origin: string; path: string; tone?: "site" | "trap" | "attacker"; children: ReactNode }) {
  return (
    <Card className="gap-0 py-0 text-base">
      <div className="border-b bg-muted px-4 py-2.5 font-mono text-sm break-all text-muted-foreground">
        <span className="font-semibold text-foreground">{origin}</span>
        {path}
      </div>
      <CardContent className={cn("flex-1 py-5", tone === "trap" && "bg-trap text-trap-foreground", tone === "attacker" && "bg-code text-code-foreground")}>
        {children}
      </CardContent>
    </Card>
  );
}

/* 防御のオン・オフ */
export function DefenseOption({ title, description, checked, onChange }: { title: string; description: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal">
        <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
        <FieldContent>
          <FieldTitle>{title}</FieldTitle>
          <FieldDescription>{description}</FieldDescription>
        </FieldContent>
      </Field>
    </FieldLabel>
  );
}

/* ページ下部の解説。steps = 試す順番、notes = 見出しと説明の組 */
export function LearnSection({ steps, notes = [] }: { steps: ReactNode[]; notes?: [title: string, text: string][] }) {
  return (
    <section className="border-t pt-8">
      <LabHeading>試してほしい順番</LabHeading>
      <ol className="max-w-[72ch] list-decimal space-y-2 pl-6 leading-relaxed">
        {steps.map((s, i) => <li key={i}>{s}</li>)}
      </ol>
      {notes.length > 0 && (
        <dl className="mt-10 divide-y border-y">
          {notes.map(([title, text]) => (
            <div key={title} className="grid gap-1 py-4 md:grid-cols-[16rem_1fr] md:gap-6">
              <dt className="font-semibold">{title}</dt>
              <dd className="max-w-[72ch] leading-relaxed text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
