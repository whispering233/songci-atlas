/**
 * 内容页（词人页 / 词牌索引 / 词牌页）渲染入口：读 data/ 的 compiled 与 textbase 两处数据，
 * 渲染成零客户端 JS 的静态 HTML 写进 dist/，并顺带写 sitemap.xml。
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
import {
  buildAuthorPage,
  buildPoetIndex,
  buildRhythmicPage,
  type AuthorInput,
  type AuthorPageData,
  type AuthorProfile,
  type PagePaths,
  type RhythmicSpec,
  type TextbaseWork,
} from "@/shared/lib/content-pages";
import {
  buildRhythmicIndex,
  pageWorthyEntries,
  type RhythmicEntry,
  type RhythmicIndexRow,
} from "@/shared/lib/rhythmics";
import type { Author, Work } from "@songci/shared/types/data";
import { resolveTextbaseAuthors } from "@songci/shared/lib/textbase";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const webRoot = fileURLToPath(new URL("..", import.meta.url));
const dataRoot = join(repoRoot, "data");
const outRoot = join(webRoot, "dist");
const ssrRoot = join(webRoot, "dist-ssr");

/** 词人页与词牌页都在两层目录下（`author/<id>/`、`rhythmic/<slug>/`），回链前缀固定两级 */
const ROOT_PREFIX = "../../";
/** 词牌索引页在 `rhythmic/`，从两层深的页面回它要多带一段目录 */
const RHYTHMIC_INDEX_FROM_PAGE = `${ROOT_PREFIX}rhythmic/`;
/** 索引页本身只有一层深（`rhythmic/index.html`、`author/index.html`） */
const INDEX_PAGE_PREFIX = "../";
/** 内容页样式表的 manifest 键：与 vite.config.ts 的 input 源文件一一对应 */
const CONTENT_CSS_SOURCE = "src/content/content.css";
/** 报告里的体积写法（每页 HTML 的字节数） */
const kilobytes = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

/**
 * 词人页的输入：每家在各自词集文件里取 textbase 侧全量文本，再按 `authors.id` 取 compiled 侧编年数据
 * （两套命名经 TEXTBASE_TO_AUTHOR 一一对应）。作者名与生卒优先取 authors.json；
 * 只有文本层的 18 家没有 compiled 行，生卒、传略、站点留空——不编。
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

/** 词牌登记表（data/compiled/rhythmics.json，由 scripts/build-rhythmics.ts 生成）→ 页面侧的形状 */
async function loadRhythmics(): Promise<{ entries: RhythmicEntry[]; specs: RhythmicSpec[] }> {
  const path = join(dataRoot, "compiled/rhythmics.json");
  if (!existsSync(path)) throw new Error(`缺少 ${path}：先跑 pnpm -F web build:rhythmics`);
  const entries = await readJson<RhythmicEntry[]>(path);
  return {
    entries,
    specs: entries.map((entry) => ({ slug: entry.slug, name: entry.key, raws: entry.raw, note: entry.note })),
  };
}

/** 内容页样式表由客户端构建产出（带哈希），实际文件名从 manifest 读 */
async function loadStyleHref(): Promise<string> {
  const manifestPath = join(outRoot, ".vite/manifest.json");
  if (!existsSync(manifestPath)) throw new Error(`缺少 ${manifestPath}：先跑客户端构建（vite build）`);
  const manifest = await readJson<Record<string, { file: string } | undefined>>(manifestPath);
  const style = manifest[CONTENT_CSS_SOURCE];
  if (style === undefined) throw new Error(`manifest 里没有 ${CONTENT_CSS_SOURCE}：检查 vite.config.ts 的 build input`);
  return style.file;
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
const { entries, specs } = await loadRhythmics();
const styleFile = await loadStyleHref();

/** 三处页面共用的样式表与根前缀；差别只在回词牌索引要几级目录 */
const pagePaths: PagePaths = {
  rootPrefix: ROOT_PREFIX,
  cssHref: `${ROOT_PREFIX}${styleFile}`,
  rhythmicIndexHref: RHYTHMIC_INDEX_FROM_PAGE,
  poetsIndexHref: `${ROOT_PREFIX}author/`,
  aboutHref: `${ROOT_PREFIX}about.html`,
};
/** 一层深的索引页（`rhythmic/` 与 `author/`）：回自己要 `./`，回对方要多带一段目录 */
const indexPathFor = (self: "poets" | "rhythmics"): PagePaths => ({
  rootPrefix: INDEX_PAGE_PREFIX,
  cssHref: `${INDEX_PAGE_PREFIX}${styleFile}`,
  rhythmicIndexHref: self === "rhythmics" ? "./" : `${INDEX_PAGE_PREFIX}rhythmic/`,
  poetsIndexHref: self === "poets" ? "./" : `${INDEX_PAGE_PREFIX}author/`,
  aboutHref: `${INDEX_PAGE_PREFIX}about.html`,
});

const pages: WrittenPage[] = [];
/** 站内可达性清单：sitemap.xml 与自检都从这里取 */
const sitemap: string[] = ["./", "about.html"];

// 1) 22 家词人页：作品三栏（已编年 / 只系地待年 / 未编年）都在这一份数据里算一次
const authorPages: AuthorPageData[] = [];
for (const input of inputs) {
  const data = buildAuthorPage(input, specs);
  authorPages.push(data);
  const summary = `已编年 ${data.dated.length} / 只系地待年 ${data.placedUndated.length} / 未编年 ${data.undated.length}；compiled 匹配 ${data.matchedCount}、未匹配 ${data.unmatchedCount}`;
  pages.push(await writePage(`author/${data.id}`, ssr.renderAuthorPage(data, pagePaths), summary));
  sitemap.push(`author/${data.id}/`);
}

// 2) 词人索引页：站内唯一的词人列表（22 家的入口）。
//    在此之前地图页与词人页互不相通，读者只能靠搜索引擎或 sitemap 找到某个词人。
const poetRows = buildPoetIndex(authorPages);
pages.push(
  await writePage(
    "author",
    ssr.renderPoetsIndexPage(poetRows, indexPathFor("poets")),
    `${poetRows.length} 家（已编年系地 ${poetRows.filter((row) => row.datedCount > 0).length} 家）`,
  ),
);
sitemap.push("author/");

// 3) 词牌索引页：只列词牌名、收录数与作者数，正文一律不进
const indexRows: RhythmicIndexRow[] = buildRhythmicIndex(entries, authorPages);
pages.push(
  await writePage(
    "rhythmic",
    ssr.renderRhythmicIndexPage(indexRows, indexPathFor("rhythmics")),
    `${indexRows.length} 个词牌（≥5 首 ${indexRows.filter((row) => row.pageWorthy).length} 个可点进详情）`,
  ),
);
sitemap.push("rhythmic/");

// 4) 词牌页：只给达到门槛的词牌建页，全部从算好的词人页取数，不重复合并
for (const spec of specs) {
  const entry = entries.find((item) => item.slug === spec.slug);
  if (entry === undefined || entry.count < 5) continue;
  const data = buildRhythmicPage(spec, authorPages);
  pages.push(
    await writePage(`rhythmic/${spec.slug}`, ssr.renderRhythmicPage(data, pagePaths), `${data.count} 首 / ${data.groups.length} 家`),
  );
  sitemap.push(`rhythmic/${spec.slug}/`);
}

const indexCount = pageWorthyEntries(entries).length;

/**
 * 生产站点基址。GitHub Pages 项目站点固定为 `https://<user>.github.io/<repo>/`；
 * 换平台或接自定义域名时只改这一处。
 *
 * sitemaps.org 协议要求 `loc` 是绝对 URL，相对路径虽能表达站内路径，但不会被搜索引擎收录——
 * 因此这里拼前缀；页面内部的链接与资源仍全部相对，保证子路径部署不 404。
 */
const SITE_ORIGIN = "https://whispering233.github.io/songci-atlas/";
const absoluteLoc = (loc: string) => new URL(loc === "./" ? "." : loc.replace(/^\.\//, ""), SITE_ORIGIN).href;
const sitemapXml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemap.map((loc) => `  <url><loc>${absoluteLoc(loc)}</loc></url>`),
  "</urlset>",
  "",
].join("\n");
if (/(?:href|src)="\//.test(sitemapXml)) throw new Error("sitemap 含根绝对路径：子路径部署会 404");
if (!sitemapXml.split("<loc>").slice(1).every((s) => s.startsWith("https://"))) {
  throw new Error("sitemap 的 loc 必须是绝对 URL（sitemaps.org 协议）");
}
await writeFile(join(outRoot, "sitemap.xml"), sitemapXml, "utf8");

for (const page of pages) {
  console.log(`[content] ${page.path}  ${kilobytes(page.bytes)}（gzip ${kilobytes(page.gzipBytes)}）｜${page.summary}`);
}
const largest = pages.reduce((max, page) => (page.bytes > max.bytes ? page : max), pages[0]);
console.log(
  `[content] ${pages.length} 页 = 词人 ${authorPages.length} + 词牌 ${indexCount} + 索引 2 · sitemap ${sitemap.length} 条 · 样式表 ${styleFile}`,
);
console.log(`[content] 最大单页 ${largest.path} ${kilobytes(largest.bytes)}（gzip ${kilobytes(largest.gzipBytes)}）`);
