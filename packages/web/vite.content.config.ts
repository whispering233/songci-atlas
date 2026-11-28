/**
 * 内容页的第二段构建（SSR）：把 `src/content/entry-ssr.tsx` 打成 Node 可 import 的 ESM，
 * 由 scripts/build-content.ts 调用 renderToStaticMarkup 出静态 HTML。
 * 产物在 `dist-ssr/`（不进部署产物）；样式表由第一段构建（根 vite.config.ts 的 content 入口）产出。
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

const entry = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": entry("./src"), "@shared": entry("../shared/src") },
  },
  build: {
    ssr: entry("./src/content/entry-ssr.tsx"),
    outDir: entry("./dist-ssr"),
  },
});
