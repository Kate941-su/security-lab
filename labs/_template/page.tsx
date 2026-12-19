// 〇〇体験ラボ
// ルール：
//  - 外部と通信しない（サイトの設定でも禁止されている）
//  - 見た目は @/components/ui（shadcn/ui）と @/components/lab、色は src/index.css の変数だけで作る
//  - 利用者の入力は {value} でそのまま出す（dangerouslySetInnerHTML を使わない）
//  - 攻撃と防御の判定は logic.ts に分けて書くと読みやすい
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BrowserWindow, Columns, DefenseOption, LabHeading, LabLayout, LearnSection } from "@/components/lab";

export default function NewLab() {
  const [defense, setDefense] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  function attack() {
    setLog([defense ? "攻撃は防御によって止められました。" : "攻撃が成功しました。（ここに、何が起きたかを具体的に）", ...log]);
  }

  return (
    // ① 導入：読者が「何を体験するのか」がわかるように
    <LabLayout title="〇〇体験ラボ" intro="（どんな状況で、何が起きてしまうのかを2〜3文で）">
      {/* ② 体験エリア：左に「被害を受ける側」、右に「攻撃する側」が定番 */}
      <Columns>
        <BrowserWindow origin="https://service.example" path="/">
          <p>ここに被害を受ける側の画面</p>
        </BrowserWindow>
        <BrowserWindow origin="https://trap.example" path="/" tone="trap">
          <Button onClick={attack}>攻撃を試す</Button>
        </BrowserWindow>
      </Columns>

      {/* ③ 何が起きたかを見せるログと、防御の切り替え */}
      <Columns>
        <section>
          <LabHeading>何が起きたか</LabHeading>
          <ul className="divide-y border-y text-sm" role="log">
            {log.length === 0 && <li className="py-3 text-muted-foreground">まだ何も起きていません。</li>}
            {log.map((text, i) => <li key={log.length - i} className="py-3">{text}</li>)}
          </ul>
        </section>
        <section>
          <LabHeading>防御の設定</LabHeading>
          <DefenseOption title="防御を有効にする" description="（何をする防御かを1文で）" checked={defense} onChange={setDefense} />
        </section>
      </Columns>

      {/* ④ 解説：なぜ起きるか／攻撃者にできないこと／実際の現場では */}
      <LearnSection
        steps={["防御なしで攻撃を試す", "防御を有効にして、どこで止まるかを見る"]}
        notes={[["なぜ起きるのか", "（説明）"]]}
      />
    </LabLayout>
  );
}
