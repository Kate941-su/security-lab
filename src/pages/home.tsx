import { Badge } from "@/components/ui/badge";
import { SiteLayout } from "@/components/site-layout";
import { LABS, type Lab } from "@/site";

const PROMISES = [
  ["外部と通信しません", "入力した内容はどこにも送られません。サイト全体が外部への送信を禁止する設定で配信されています。"],
  ["登場する会社はすべて架空です", "実在の企業やサービスを模したものはありません。"],
  ["学ぶのは「守り方」です", "実在のサイトに試すことは法律で禁止されています。"],
];

function LabRow({ lab }: { lab: Lab }) {
  const live = lab.status === "公開";
  const row = (
    <div className="grid gap-x-8 gap-y-2 py-5 md:grid-cols-[18rem_1fr_7rem]">
      <div>
        <h3 className="text-lg font-semibold group-hover:text-primary group-hover:underline">{lab.title}</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge variant="outline">{lab.level}</Badge>
          {lab.tags.map((t) => <Badge key={t} variant="secondary">{t}</Badge>)}
        </div>
      </div>
      <p className="max-w-[60ch] leading-relaxed text-muted-foreground">{lab.summary}</p>
      <p className={live ? "text-sm font-semibold text-primary md:text-right" : "text-sm text-muted-foreground md:text-right"}>
        {live ? "ラボを開く" : "近日公開"}
      </p>
    </div>
  );
  return <li>{live ? <a href={`/labs/${lab.slug}/`} className="group block">{row}</a> : row}</li>;
}

export default function Home() {
  // 公開 → 準備中の順に並べる
  const labs = LABS.toSorted((a, b) => Number(a.status !== "公開") - Number(b.status !== "公開"));
  return (
    <SiteLayout isHome>
      <section className="grid gap-x-12 gap-y-8 py-10 sm:py-14 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h1 className="text-4xl leading-tight font-semibold tracking-tight sm:text-5xl sm:leading-tight">
            攻撃の仕組みを、<br />壊さずに体験する。
          </h1>
          <p className="mt-5 max-w-[60ch] leading-relaxed">
            Webの攻撃がなぜ成立するのか、どの防御がどこで止めるのか。ボタンを押して、ブラウザとサーバの中で起きていることを自分の目で確かめられるラボ集です。
          </p>
          <p className="mt-3 max-w-[60ch] leading-relaxed text-muted-foreground">
            すべてのラボはあなたのブラウザの中だけで動く架空のシミュレーションです。
          </p>
        </div>
        <dl className="divide-y self-end border-y text-sm">
          {PROMISES.map(([title, text]) => (
            <div key={title} className="py-3">
              <dt className="font-semibold">{title}</dt>
              <dd className="mt-0.5 leading-relaxed text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">ラボ一覧</h2>
        <ul className="mt-4 divide-y border-y">
          {labs.map((lab) => <LabRow key={lab.slug} lab={lab} />)}
        </ul>
      </section>
    </SiteLayout>
  );
}
