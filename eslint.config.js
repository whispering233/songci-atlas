// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";

/** 跨功能引用一律拦截，只允许经 shared 通信（architecture.md §4 铁律 1） */
const crossFeature = {
  group: ["@/features/*"],
  message: "features 之间不得互相引用：把共用逻辑放进 shared，或通过 props/事件传递。",
};

const sharedToFeature = {
  group: ["@/features/*", "../features/*", "../../features/*", "../../../features/*"],
  message: "shared 不得依赖 features：依赖方向只能是 features → shared。",
};

/** 数据层包不得反向依赖任何应用包（architecture.md §2 包依赖链） */
const sharedPkgToApp = {
  group: ["@/features/*", "**/features/*", "**/web/src/**"],
  message: "packages/shared 不得依赖应用包：依赖方向只能是应用 → shared。",
};

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      "data/cbdb/**",
      // admin 用独立配置（其组件允许 Tailwind 色值，见 40-data-admin.md §8）
      "packages/admin/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["packages/web/src/features/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: [crossFeature] }] },
  },
  {
    files: ["packages/web/src/shared/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: [sharedToFeature] }] },
  },
  {
    files: ["packages/shared/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: [sharedPkgToApp] }] },
  },
);
