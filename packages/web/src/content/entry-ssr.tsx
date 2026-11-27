/**
 * SSR 构建入口：`vite build -c vite.content.config.ts` 把这里打成 Node 可 import 的 ESM，
 * 由 scripts/build-content.ts 调用，产出零客户端 JS 的静态 HTML。
 * 页面组件只吃纯数据、不碰 DOM，所以 renderToStaticMarkup 不需要浏览器环境。
 */
import { renderToStaticMarkup } from "react-dom/server";
import type { AuthorPageData, PagePaths, PoetIndexRow, RhythmicPageData } from "@/shared/lib/content-pages";
import type { RhythmicIndexRow } from "@/shared/lib/rhythmics";
import { AuthorPage, PoetsIndexPage, RhythmicIndexPage, RhythmicPage } from "@/content/pages";

/** renderToStaticMarkup 不输出 doctype，自己补 */
const withDoctype = (markup: string): string => `<!doctype html>\n${markup}\n`;

export function renderAuthorPage(data: AuthorPageData, paths: PagePaths): string {
  return withDoctype(renderToStaticMarkup(<AuthorPage data={data} paths={paths} />));
}

export function renderRhythmicPage(data: RhythmicPageData, paths: PagePaths): string {
  return withDoctype(renderToStaticMarkup(<RhythmicPage data={data} paths={paths} />));
}

export function renderRhythmicIndexPage(rows: RhythmicIndexRow[], paths: PagePaths): string {
  return withDoctype(renderToStaticMarkup(<RhythmicIndexPage rows={rows} paths={paths} />));
}

export function renderPoetsIndexPage(rows: PoetIndexRow[], paths: PagePaths): string {
  return withDoctype(renderToStaticMarkup(<PoetsIndexPage rows={rows} paths={paths} />));
}
