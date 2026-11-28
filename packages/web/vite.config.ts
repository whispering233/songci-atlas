import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

const entry = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  // 相对 base：GitHub Pages 项目站点挂在 /<repo>/ 下，根路径与子路径都能跑
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": entry("./src"), "@shared": entry("../shared/src") },
  },
  build: {
    // 内容页 HTML 是构建期渲染的，要拿到内容页样式表的哈希文件名（见 scripts/build-content.ts）
    manifest: true,
    rollupOptions: {
      // 两个静态页面：地图页 + 关于/数据出处页（architecture.md §3）；
      // content 是内容页样式表入口，只出 CSS、不出 JS（内容页零客户端 JS）
      input: {
        main: entry("./index.html"),
        about: entry("./about.html"),
        content: entry("./src/content/content.css"),
      },
    },
  },
});
