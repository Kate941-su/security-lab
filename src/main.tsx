import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { loadPage } from "@/pages";

// 各 index.html の <div id="root" data-page="…"> に書いたページを表示する
const root = document.getElementById("root")!;
const Page = await loadPage(root.dataset.page!);
const app = (
  <StrictMode>
    <Page />
  </StrictMode>
);

// 公開版はビルド時にHTMLが書き出し済み（tools/prerender.mjs）なので、動きだけを付ける
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
