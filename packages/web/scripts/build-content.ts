/**
 * 内容页（词人页 / 词牌页）渲染入口：读 data/ 的 compiled 与 textbase 两处数据，
 * 渲染成零客户端 JS 的静态 HTML 写进 dist/。词人页覆盖全部 22 家（由 textbase 词集与
 * authors.json 推导），三家只有文本层的词集只出「未编年」栏。
 *
 * 前提是同一命令链里已跑完两段 Vite 构建：
 * 1. `vite build`（客户端段）——地图页、关于页，另带内容页样式表（entry: src/content/content.css）；
 * 2. `vite build -c vite.content.config.ts`（SSR 段）——`dist-ssr/entry-ssr.js`。
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { AUTHOR_NAMES } from "@/content/author-names";
import { RHYTHMIC_SPECS } from "@/content/rhythmic-specs";
import { resolveTextbaseAuthors } from "./textbase-authors";
import {
  buildAuthorPage,
  buildRhythmicPage,
  type AuthorInput,
  type AuthorProfile,
  type PagePaths,
  type TextbaseWork,
} from "@/shared/lib/content-pages";
import type { Author, Work } from "@/shared/types/data";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const webRoot = fileURLToPath(new URL("..", import.meta.url));
const dataRoot = join(repoRoot, "data");
const outRoot = join(webRoot, "dist");
const ssrRoot = join(webRoot, "dist-ssr");

/** 内容页都在两层目录下（`author/<id>/`、`rhythmic/<slug>/`），回链前缀固定两级 */
const ROOT_PREFIX = "../../";
/** 内容页样式表的 manifest 键：与 vite.config.ts 的 input 源文件一一对应 */
const CONTENT_CSS_SOURCE = "src/content/content.css";
/** 报告里的体积写法（每页 HTML 的字节数） */
const kilobytes = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

/**
 * 22 家词人页的输入：每家在各自词集文件里取 textbase 侧全量文本，
 * 再按 `authors.id` 取 compiled 侧编年数据（两套命名经 TEXTBASE_TO_AUTHOR 一一对应）。
 * 作者名与生卒优先取 authors.json；只有文本层的 18 家没有 compiled 行，
 * 生卒、传略、站点留空——不编。
 */
async function loadInputs(): Promise<AuthorInput[]> {
  const authors = await readJson<Author[]>(join(dataRoot, "compiled/authors.json"));
  const works = await readJson<Work[]>(join(dataRoot, "compiled/works.json"));
  const files = (await readdir(join(dataRoot, "textbase"))).filter(
    (name) => name.endsWith(".json") && name !== "normalize-map.json",
  );

  const resolved = resolveTextbaseAuthors({
    textbaseFiles: files,
    compiledAuthorIds: authors.map((author) => author.id),
    namedAuthorIds: [...authors.map((author) => author.id), ...Object.keys(AUTHOR_NAMES)],
  });

  return Promise.all(
    resolved.map(async ({ file, authorId }) => {
      const row = authors.find((author) => author.id === authorId);
      const displayName = row?.name ?? AUTHOR_NAMES[authorId];
      if (displayName === undefined) {
        throw new Error(`data/textbase/${file}.json 缺作者名：先补 src/content/author-names.ts 的「${authorId}」`);
      }
      const profile: AuthorProfile = {
        id: authorId,
        name: displayName,
        birth: row?.birth,
        death: row?.death,
        bio_short: row?.bio_short,
        source: row?.source,
      };
      return {
        profile,
        compiled: works.filter((work) => work.author === authorId),
        textbase: await readJson<TextbaseWork[]>(join(dataRoot, "textbase", `${file}.json`)),
      };
    }),
  );
}

/** 内容页样式表由客户端构建产出（带哈希），实际文件名从 manifest 读 */
async function loadPagePaths(): Promise<PagePaths> {
  const manifestPath = join(outRoot, ".vite/manifest.json");
  if (!existsSync(manifestPath)) throw new Error(`缺少 ${manifestPath}：先跑客户端构建（vite build）`);
  const manifest = await readJson<Record<string, { file: string } | undefined>>(manifestPath);
  const style = manifest[CONTENT_CSS_SOURCE];
  if (style === undefined) throw new Error(`manifest 里没有 ${CONTENT_CSS_SOURCE}：检查 vite.config.ts 的 build input`);
  return { rootPrefix: ROOT_PREFIX, cssHref: `${ROOT_PREFIX}${style.file}` };
}

interface WrittenPage {
  path: string;
  bytes: number;
  gzipBytes: number;
  summary: string;
}

/** 落地一页；硬约束（零 JS、无根绝对路径）在这里就地拦，不留给人工验收 */
async function writePage(relativePath: string, html: string, summary: string): Promise<WrittenPage> {
  if (/<script/i.test(html)) throw new Error(`${relativePath} 含 <script>：内容页必须零客户端 JS`);
  if (/(?:href|src)="\//.test(html)) throw new Error(`${relativePath} 含根绝对路径：子路径部署会 404`);
  const file = join(outRoot, relativePath, "index.html");
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html, "utf8");
  return {
    path: `${relativePath}/index.html`,
    bytes: Buffer.byteLength(html, "utf8"),
    gzipBytes: gzipSync(html).length,
    summary,
  };
}

const ssrEntry = join(ssrRoot, "entry-ssr.js");
if (!existsSync(ssrEntry)) throw new Error(`缺少 ${ssrEntry}：先跑 SSR 构建（vite build -c vite.content.config.ts）`);
const ssr = (await import(pathToFileURL(ssrEntry).href)) as typeof import("@/content/entry-ssr");

const inputs = await loadInputs();
const paths = await loadPagePaths();
const pages: WrittenPage[] = [];

for (const input of inputs) {
  const data = buildAuthorPage(input, RHYTHMIC_SPECS);
  const summary = `已编年 ${data.dated.length} / 只系地待年 ${data.placedUndated.length} / 未编年 ${data.undated.length}；compiled 匹配 ${data.matchedCount}、未匹配 ${data.unmatchedCount}`;
  pages.push(await writePage(`author/${data.id}`, ssr.renderAuthorPage(data, paths), summary));
}

for (const spec of RHYTHMIC_SPECS) {
  const data = buildRhythmicPage(spec, inputs);
  const total = data.groups.reduce((sum, group) => sum + group.entries.length, 0);
  pages.push(await writePage(`rhythmic/${spec.slug}`, ssr.renderRhythmicPage(data, paths), `${total} 首 / ${data.groups.length} 家`));
}

for (const page of pages) {
  console.log(`[content] ${page.path}  ${kilobytes(page.bytes)}（gzip ${kilobytes(page.gzipBytes)}）｜${page.summary}`);
}
console.log(`[content] ${pages.length} 页 · 样式表 ${paths.cssHref}`);
