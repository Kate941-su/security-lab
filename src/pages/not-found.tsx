import { SiteLayout } from "@/components/site-layout";

export default function NotFound() {
  return (
    <SiteLayout>
      <div className="py-20">
        <h1 className="text-3xl font-semibold">ページが見つかりません</h1>
        <p className="mt-3 leading-relaxed">
          URLが間違っているか、ラボが移動した可能性があります。
          <a href="/" className="text-primary underline underline-offset-4">ラボ一覧に戻る</a>
        </p>
      </div>
    </SiteLayout>
  );
}
