// ビルドの仕上げ: 各ページの中身を HTML に書き出す。
// JavaScript が動く前から本文が読め、検索エンジンと tools/check.mjs も本文を確認できる。
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";

const DIST = join(import.meta.dirname, "..", "dist");
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });

try {
  const { render } = await vite.ssrLoadModule("/src/prerender.tsx");
  for (const file of readdirSync(DIST, { recursive: true }).filter((f) => f.endsWith(".html"))) {
    const path = join(DIST, file);
    const html = readFileSync(path, "utf8");
    const root = html.match(/<div id="root" data-page="([^"]+)"><\/div>/);
    if (!root) throw new Error(`${file}: <div id="root" data-page="…"></div> がありません`);
    const body = await render(root[1]);
    writeFileSync(path, html.replace(root[0], () => root[0].replace("</div>", `${body}</div>`)));
    console.log(`書き出し: ${file}`);
  }
} finally {
  await vite.close();
}
