/**
 * 编辑台的 dev server 入口：Vite 只负责开发托管，`/api/*` 交给 Hono（40-data-admin.md §8）。
 * 只绑 127.0.0.1：编辑台带写权限，任何情况下都不监听 0.0.0.0（§6）。
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { getRequestListener } from "@hono/node-server";
import { app } from "./server/app";
import { ADMIN_HOST, ADMIN_ORIGIN, ADMIN_PORT } from "./src/lib/config";

export default defineConfig({
  server: {
    host: ADMIN_HOST,
    port: ADMIN_PORT,
    strictPort: true,
    // 双重保险：即使有人用 --host 覆盖，Host 头也只认本机（40-data-admin.md §6）
    allowedHosts: [ADMIN_HOST, "localhost"],
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "admin-api",
      configureServer(server) {
        const listener = getRequestListener(app.fetch);
        // 只拦 /api：其余请求（将来的界面资源）照常交给 Vite
        server.middlewares.use((req, res, next) =>
          req.url?.startsWith("/api/") ? listener(req, res) : next(),
        );
        server.httpServer?.once("listening", () => {
          console.log(`[admin] 仅本机可访问 ${ADMIN_ORIGIN}`);
        });
      },
    },
  ],
});
