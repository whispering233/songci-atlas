// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";

/** admin 独立配置：shadcn 源码可写 Tailwind 色值，不适用站点样式铁律（40-data-admin.md §8） */
export default tseslint.config(
  { ignores: ["node_modules/**", ".vite/**", "dist/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["server/**/*.ts", "vite.config.ts"],
    languageOptions: { globals: { console: "readonly", process: "readonly" } },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: {
      globals: {
        console: "readonly",
        document: "readonly",
        fetch: "readonly",
        location: "readonly",
        window: "readonly",
      },
    },
  },
);
