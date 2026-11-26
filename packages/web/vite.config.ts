import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

const entry = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": entry("./src") },
  },
  build: {
    rollupOptions: {
      // 两个静态页面：地图页 + 关于/数据出处页（architecture.md §3）
      input: { main: entry("./index.html"), about: entry("./about.html") },
    },
  },
});
