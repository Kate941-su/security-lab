import { createElement, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BrowserWindow, Columns, DefenseOption, LabHeading, LabLayout, LearnSection } from "@/components/lab";
import { cn } from "@/lib/utils";
import { PRESETS, defang, effectOf, findExecutable, isOn, serverHtml } from "./logic";

/* 危険な部品の代わりに置く赤い印 */
function Danger({ children }: { children: ReactNode }) {
  return <Badge variant="destructive" className="mx-0.5 h-auto border-dashed border-destructive font-mono whitespace-normal">危険：{children}</Badge>;
}

/* -------------------------------------------------------------------
 * 解析②：掲示板にどう表示されるかを、安全に組み立て直す
 *
 * エスケープあり → 書き込みはそのまま「文字」として表示される（タグも文字として見える）
 * エスケープなし → ブラウザはHTMLとして解釈する。
 *                  ここでは安全な部品だけを作り直し、危険な部品は赤い印に置き換える。
 * ------------------------------------------------------------------- */
const SAFE = new Set(["b", "strong", "i", "em", "u", "br", "p", "span", "h1", "h2"]);

function PostBody({ raw, escaped }: { raw: string; escaped: boolean }) {
  if (escaped) return raw; // React は文字列をそのまま「文字」として出す（＝エスケープと同じ効果）
  const doc = new DOMParser().parseFromString(defang(raw), "text/html");
  return rebuild([...doc.head.childNodes, ...doc.body.childNodes]); // 先頭の <script> は head に入る
}

function rebuild(nodes: Node[]): ReactNode[] {
  return nodes.map((n, key) => {
    if (n.nodeType === Node.TEXT_NODE) return n.textContent;
    if (!(n instanceof Element)) return null;
    const tag = n.localName;
    const hasOn = [...n.attributes].some((a) => isOn(a.name));
    if (tag === "script") return <Danger key={key}>script が実行される</Danger>;
    if (tag === "img") return <Danger key={key}>{hasOn ? "画像（読み込み失敗 → onerror が実行される）" : "画像"}</Danger>;
    if (tag === "a") {
      const href = n.getAttribute("href") ?? "";
      const style = "text-primary underline underline-offset-4";
      if (/^\s*javascript:/i.test(href)) {
        return <span key={key}><a href="#" className={style} onClick={(e) => e.preventDefault()}>{n.textContent}</a><Danger>押すとスクリプト</Danger></span>;
      }
      return <a key={key} href={/^https?:/i.test(href) ? href : "#"} rel="noopener" className={style}>{n.textContent}</a>;
    }
    if (tag === "br") return <br key={key} />;
    if (SAFE.has(tag)) {
      // 属性はコピーしない（on〜 も含めて捨てる）
      return <span key={key}>{createElement(tag, null, ...rebuild([...n.childNodes]))}{hasOn && <Danger>{tag} の on〜 属性</Danger>}</span>;
    }
    return <Danger key={key}>{`<${tag}>`}</Danger>;
  });
}

type Event = { tone: "plain" | "good" | "bad"; text: string };

const FIRST_EVENT: Event = { tone: "plain", text: "「さとうさんが掲示板を開く」を押すと、ここに結果が出ます。" };

export default function XssLab() {
  const [draft, setDraft] = useState(PRESETS[2][1]);
  const [posts, setPosts] = useState<string[]>([]); // 掲示板に保存された書き込み（＝サーバのデータベースの代わり）
  const [events, setEvents] = useState<Event[]>([FIRST_EVENT]);
  const [stolen, setStolen] = useState<string[]>([]);
  const [escape, setEscape] = useState(false);
  const [httpOnly, setHttpOnly] = useState(false);
  const [csp, setCsp] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);

  function post() {
    const v = draft.trim();
    if (!v) return;
    setPosts([...posts, v]);
    setDraft("");
  }

  function view() {
    if (!posts.length) return setEvents([{ tone: "plain", text: "掲示板に書き込みがありません。" }]);
    if (escape) return setEvents([{ tone: "good", text: "すべての書き込みが「ただの文字」として表示された。スクリプトは1つも動いていない。" }]);

    const next: Event[] = [];
    const sent: string[] = [];
    posts.forEach((raw, i) => {
      for (const ex of findExecutable(raw)) {
        const head = `#${i + 1} の ${ex.how}（${ex.when}）：`;
        if (csp) {
          next.push({ tone: "good", text: head + "CSPにより、ページに埋め込まれたスクリプトの実行をブラウザが拒否した。" });
          continue;
        }
        const effect = effectOf(ex.code, httpOnly);
        next.push({ tone: effect.bad ? "bad" : "good", text: head + effect.text });
        if (effect.stolen) sent.unshift(`GET /?c=${effect.stolen}  ← 書き込み#${i + 1} から`);
      }
    });
    setEvents(next.length ? next : [{ tone: "good", text: "HTMLとしては解釈されたが、実行されるコードは含まれていなかった。" }]);
    setStolen([...sent, ...stolen]);
  }

  function clear() {
    setPosts([]);
    setStolen([]);
    setEvents([FIRST_EVENT]);
  }

  return (
    <LabLayout
      title="XSS体験ラボ"
      intro="「みんなの掲示板」は、書き込まれた文字をそのままHTMLとして表示してしまう作りです。攻撃者がスクリプトを混ぜて投稿すると、その書き込みを読んだ人のブラウザでスクリプトが動き、ログインCookieが盗まれます。これが蓄積型XSSです。このラボは投稿を実行せず、ブラウザが「どう解釈するか」を解析して見せます。"
    >
      <Columns className="lg:grid-cols-[1.4fr_1fr]">
        <BrowserWindow origin="https://board.example" path="/">
          <Label htmlFor="post" className="text-base">書き込む（あなたは攻撃者として投稿します）</Label>
          <div className="my-3 flex flex-wrap gap-2" role="group" aria-label="お手本の書き込み">
            {PRESETS.map(([label, text]) => (
              <Button key={label} variant="secondary" size="sm" onClick={() => { setDraft(text); textarea.current?.focus(); }}>{label}</Button>
            ))}
          </div>
          <Textarea id="post" ref={textarea} value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} className="min-h-24 font-mono break-all" />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={post}>投稿する</Button>
            <Button variant="outline" onClick={view}>さとうさんが掲示板を開く</Button>
            <Button variant="ghost" onClick={clear}>掲示板を空にする</Button>
          </div>
          <div className="mt-5 grid gap-3">
            {posts.length === 0 && <p className="text-sm text-muted-foreground">まだ書き込みはありません。</p>}
            {posts.map((raw, i) => (
              <Card key={i} size="sm" className="text-base">
                <CardContent>
                  <p className="text-sm text-muted-foreground">#{i + 1} 名無しさん</p>
                  <div className="mt-1 wrap-anywhere [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold">
                    <PostBody raw={raw} escaped={escape} />
                  </div>
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer py-1">サーバが出力するHTMLを見る</summary>
                    <pre className="mt-1 rounded-md bg-muted p-2 font-mono whitespace-pre-wrap wrap-anywhere">{serverHtml(raw, escape)}</pre>
                  </details>
                </CardContent>
              </Card>
            ))}
          </div>
        </BrowserWindow>

        <BrowserWindow origin="https://collect.example" path="/（攻撃者のサーバ）" tone="attacker">
          <p className="leading-relaxed">ここに、さとうさんのブラウザから盗まれた情報が届きます。</p>
          <div className="mt-4 divide-y divide-code-foreground/20 border-y border-code-foreground/20 font-mono text-sm">
            {stolen.length === 0 && <p className="py-3 text-code-muted">まだ何も届いていません。</p>}
            {stolen.map((s, i) => <p key={stolen.length - i} className="py-3 wrap-anywhere text-code-input">{s}</p>)}
          </div>
        </BrowserWindow>
      </Columns>

      <Columns>
        <section>
          <LabHeading>防御の設定</LabHeading>
          <div className="grid gap-2">
            <DefenseOption title="出力時のエスケープ" description={"< を &lt; に置き換えるなどして、書き込みを「ただの文字」として表示する。根本的な対策"} checked={escape} onChange={setEscape} />
            <DefenseOption title="Cookie の HttpOnly 属性" description="JavaScript から document.cookie でログインCookieを読めなくする。被害を減らす対策" checked={httpOnly} onChange={setHttpOnly} />
            <DefenseOption title="Content-Security-Policy（CSP）" description="ページに埋め込まれたスクリプトの実行をブラウザが拒否する。保険の対策" checked={csp} onChange={setCsp} />
          </div>
        </section>
        <section>
          <LabHeading>さとうさんのブラウザで起きたこと</LabHeading>
          <ul className="divide-y border-y text-sm" role="status">
            {events.map((e, i) => (
              <li key={i} className={cn("py-3 leading-relaxed wrap-anywhere", e.tone === "bad" && "text-destructive", e.tone === "good" && "text-success")}>{e.text}</li>
            ))}
          </ul>
        </section>
      </Columns>

      <LearnSection
        steps={[
          "「太字だけ」を投稿 → HTMLとして解釈され、文字が太くなる。これ自体は無害だが、「書き込みがHTMLとして動く」ことが穴の正体。",
          "「scriptタグ」を投稿して「さとうさんが掲示板を開く」→ 攻撃者のサーバにCookieが届く。",
          "HttpOnly だけ有効に → Cookieは盗めない。でもスクリプト自体は動いている（画面の書き換えはできてしまう）。",
          "エスケープを有効に → 書き込みはただの文字として表示され、何も動かない。これが根本対策。",
        ]}
        notes={[
          ["なぜ起きるのか", "掲示板が、利用者の書き込みとページのHTMLを区別せずにつなげて出力しているから。ブラウザから見ると、攻撃者の書き込みも「掲示板が出したHTML」に見える。"],
          ["CSRFとの違い", "CSRFは「別のサイトから」リクエストを送らせる攻撃。XSSは「同じサイトの中で」攻撃者のスクリプトが動くので、CSRFトークンも読めてしまい、CSRF対策も突破される。"],
          ["実際の現場では", "今のWebフレームワークの多くは、標準で出力をエスケープする。危ないのは、それをわざと外す書き方（生のHTMLを差し込む機能）を使ったとき。"],
        ]}
      />
    </LabLayout>
  );
}
