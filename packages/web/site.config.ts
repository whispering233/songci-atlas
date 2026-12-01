/**
 * 站点基址的单一事实源。GitHub Pages 项目站点固定为 `https://<user>.github.io/<repo>/`；
 * 换平台或接自定义域名时只改这里（`scripts/build-content.ts` 用它拼 sitemap 的绝对 URL）。
 *
 * 页面内部的链接与资源仍全部相对（`base: "./"`），保证子路径部署不 404。
 */
export const SITE_ORIGIN = "https://whispering233.github.io/songci-atlas/";
