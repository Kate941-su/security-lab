import type { ReactNode } from "react";
import { SITE } from "@/site";

const link = "inline-flex min-h-11 items-center hover:underline";

/* 全ページ共通のヘッダとフッタ。横幅と左右の余白もここで決める */
export function SiteLayout({ children, isHome = false, notice }: { children: ReactNode; isHome?: boolean; notice?: ReactNode }) {
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-2 sm:px-8">
          <a href="/" className={`${link} font-semibold`}>
            {SITE.name}
          </a>
          <nav aria-label="サイト" className="flex gap-4 text-sm">
            {!isHome && <a href="/" className={link}>ラボ一覧</a>}
            {SITE.noteUrl && <a href={SITE.noteUrl} rel="noopener" className={link}>note</a>}
            {SITE.threadsUrl && <a href={SITE.threadsUrl} rel="noopener" className={link}>Threads</a>}
          </nav>
        </div>
      </header>
      {notice}
      <main className="mx-auto max-w-6xl px-4 sm:px-8">{children}</main>
      <footer className="mt-16 border-t text-sm text-muted-foreground">
        <div className="mx-auto grid max-w-6xl gap-1 px-4 py-6 sm:px-8">
          <p>{SITE.description}</p>
          <p>このサイトのラボは防御を学ぶための教材です。外部と通信しない設定（Content-Security-Policy）で配信しています。</p>
        </div>
      </footer>
    </>
  );
}
