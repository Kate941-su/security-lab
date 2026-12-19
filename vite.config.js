import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const root = fileURLToPath(new URL(".", import.meta.url));

// labs/ の下のフォルダを自動でページにする（_ で始まるひな形は除く）
const labs = readdirSync(`${root}labs`).filter((d) => !d.startsWith("_") && existsSync(`${root}labs/${d}/index.html`));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  appType: "mpa",
  resolve: { alias: { "@": `${root}src` } },
  build: {
    // 先読みの補助コードは fetch を使い、CSP の connect-src 'none' に触れるので入れない
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: [`${root}index.html`, `${root}404.html`, ...labs.map((d) => `${root}labs/${d}/index.html`)],
    },
  },
});
