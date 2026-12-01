/**
 * 编辑台的地址与协议常量：`vite.config.ts`、`server/app.ts`、界面文案共用一份。
 * 改端口只需改这里——界面里不再手写 `127.0.0.1:5174`。
 */
export const ADMIN_HOST = "127.0.0.1";
export const ADMIN_PORT = 5174;
export const ADMIN_ORIGIN = `http://${ADMIN_HOST}:${ADMIN_PORT}`;

/** 所有 `/api` 请求都必须带这个头（40-data-admin.md §6） */
export const ADMIN_REQUEST_HEADER = "X-Admin-Request";
export const ADMIN_REQUEST_VALUE = "1";
