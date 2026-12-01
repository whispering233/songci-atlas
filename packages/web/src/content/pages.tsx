/**
 * 内容页的 React 组件：只在构建期被 renderToStaticMarkup 渲染一次，
 * 产物是零客户端 JS 的 HTML（正文展开靠原生 <details>）。
 * 样式走 content.css 的普通类名，不内联、不用 CSS Modules。
 */
import type { ReactNode } from "react";
import type {
  AuthorPageData,
  ContentEntry,
  PagePaths,
  PoetIndexRow,
  RhythmicPageData,
} from "@/shared/lib/content-pages";
import { RHYTHMIC_PAGE_MIN_COUNT, type RhythmicIndexRow } from "@/shared/lib/rhythmics";
import { splitQuatrains } from "@/shared/lib/text";

interface DocumentProps {
  title: string;
  /** 相对链接前缀，由构建期算出（回站点根 + 带哈希的样式表） */
  paths: PagePaths;
  children: ReactNode;
}

export function Document({ title, paths, children }: DocumentProps) {
  return (
    <html lang="zh-Hans">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <link rel="stylesheet" href={paths.cssHref} />
      </head>
      <body>{children}</body>
    </html>
  );
}

type SiteSection = "poets" | "rhythmics";

/**
 * 全站顶栏：地图页与内容页共用同一组入口（舆图 / 词人 / 词牌 / 关于）。
 * 内容页在构建期烤成静态 HTML，所以这里拿不到 history，当前页靠 `section` 参数传进来。
 */
function SiteHead({ paths, section }: { paths: PagePaths; section: SiteSection }) {
  const items: { key: string; label: string; href: string }[] = [
    { key: "map", label: "舆图", href: paths.rootPrefix },
    { key: "poets", label: "词人", href: paths.poetsIndexHref },
    { key: "rhythmics", label: "词牌", href: paths.rhythmicIndexHref },
    { key: "about", label: "关于", href: paths.aboutHref },
  ];
  return (
    <header className="site__head">
      <a className="site__brand" href={paths.rootPrefix}>
        宋词舆图
      </a>
      <nav className="site__nav" aria-label="站内导航">
        {items.map((item) =>
          item.key === section ? (
            <a className="site__nav-link" href={item.href} aria-current="page" key={item.key}>
              {item.label}
            </a>
          ) : (
            <a className="site__nav-link" href={item.href} key={item.key}>
              {item.label}
            </a>
          ),
        )}
      </nav>
    </header>
  );
}

function Entry({ entry }: { entry: ContentEntry }) {
  const year = entry.year !== undefined ? `${entry.year}` : entry.yearUnknown ? "年期不详" : undefined;
  return (
    <li className="content__entry">
      <details>
        <summary className="content__summary">
          {year !== undefined && <span className="content__year">{year}</span>}
          <span className="content__rhythmic">{entry.rhythmic}</span>
          {entry.preface !== undefined && <span className="content__preface">{entry.preface}</span>}
        </summary>
        <div className="content__verse">
          {splitQuatrains(entry.text).map((line, index) => (
            <p className="content__line" key={index}>
              {line}
            </p>
          ))}
        </div>
        {entry.rhythmicRaw !== undefined && (
          <p className="content__raw">底本作《{entry.rhythmicRaw}》</p>
        )}
      </details>
    </li>
  );
}

function EntryList({ entries }: { entries: ContentEntry[] }) {
  return (
    <ol className="content__list">
      {entries.map((entry, index) => (
        <Entry entry={entry} key={index} />
      ))}
    </ol>
  );
}

/** 页面级许可与数据声明；词人页额外带上生卒传略的出处（authors.json 的 source） */
function Foot({ sources }: { sources?: string[] }) {
  return (
    <footer className="content__foot">
      {sources !== undefined && sources.length > 0 && <p>生卒与传略据{sources.join("、")}。</p>}
      <p>
        底本：四库本词集（汉籍リポジトリ Kanripo，KR4 系列），CC BY-SA 4.0；机器切分、未经逐字校勘，讹脱以影印本为准。
      </p>
      <p>本站自建层（词牌归一、编年判定、页面结构）以 CC BY 4.0 发布。</p>
    </footer>
  );
}

function lifespan(data: { birth?: number; death?: number }): string {
  if (data.birth !== undefined && data.death !== undefined) return `${data.birth}–${data.death}`;
  if (data.birth !== undefined) return `生 ${data.birth}，卒年待考`;
  if (data.death !== undefined) return `卒 ${data.death}，生年待考`;
  return "生卒待补";
}

export function AuthorPage({ data, paths }: { data: AuthorPageData; paths: PagePaths }) {
  return (
    <Document title={`${data.name} · 宋词舆图`} paths={paths}>
      <SiteHead paths={paths} section="poets" />
      <main className="content">
        <header className="content__head">
          <h1 className="content__title">{data.name}</h1>
          <p className="content__life">{lifespan(data)}</p>
          {data.bio_short !== undefined && <p className="content__bio">{data.bio_short}</p>}
          <nav className="content__nav">
            <a href={`${paths.rootPrefix}?author=${data.id}`}>在地图上重走</a>
          </nav>
        </header>

        <section className="content__section">
          <h2 className="content__heading">
            已编年<span className="content__count">{data.dated.length} 首</span>
          </h2>
          {data.dated.length === 0 ? (
            <p className="content__note">尚无作品完成编年系地。</p>
          ) : (
            <EntryList entries={data.dated} />
          )}
        </section>

        <section className="content__section">
          <h2 className="content__heading">
            只系地待年<span className="content__count">{data.placedUndated.length} 首</span>
          </h2>
          <p className="content__note">已知作于何地、创作年份待考，标「年期不详」；只进十年及以上粒度的图层，不标单年。</p>
          {data.placedUndated.length === 0 ? <p className="content__note">无。</p> : <EntryList entries={data.placedUndated} />}
        </section>

        <section className="content__section">
          <h2 className="content__heading">
            未编年<span className="content__count">{data.undated.length} 首</span>
          </h2>
          <p className="content__note">未编年、不投影到地图：不显示年份，按词牌排序。</p>
          {data.undated.length === 0 ? <p className="content__note">无。</p> : <EntryList entries={data.undated} />}
        </section>

        <Foot sources={data.source} />
      </main>
    </Document>
  );
}

export function RhythmicPage({ data, paths }: { data: RhythmicPageData; paths: PagePaths }) {
  return (
    <Document title={`${data.name} · 词牌 · 宋词舆图`} paths={paths}>
      <SiteHead paths={paths} section="rhythmics" />
      <main className="content">
        <header className="content__head">
          <h1 className="content__title">{data.name}</h1>
          <p className="content__life">
            词牌 · 收录 {data.count} 首 · {data.groups.length} 家
          </p>
          {data.rawSpellings.length > 0 && (
            <p className="content__note">底本又作{data.rawSpellings.map((raw) => `《${raw}》`).join("")}。</p>
          )}
          {data.note !== undefined && <p className="content__note">{data.note}。</p>}
        </header>

        {data.groups.map((group) => (
          <section className="content__section" key={group.authorId}>
            <h2 className="content__heading">
              <a className="content__author-link" href={`${paths.rootPrefix}author/${group.authorId}/`}>
                {group.authorName}
              </a>
              <span className="content__count">{group.entries.length} 首</span>
            </h2>
            <EntryList entries={group.entries} />
          </section>
        ))}

        <Foot />
      </main>
    </Document>
  );
}

/**
 * 词牌索引页：只列词牌名、收录数与收录作者数。
 * 达到门槛（`RHYTHMIC_PAGE_MIN_COUNT`，当前 5 首）的可点进词牌页，其余只在页内列名——正文一律不进索引页。
 */
export function RhythmicIndexPage({ rows, paths }: { rows: RhythmicIndexRow[]; paths: PagePaths }) {
  const paged = rows.filter((row) => row.pageWorthy);
  const listed = rows.filter((row) => !row.pageWorthy);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const row = (item: RhythmicIndexRow) => (
    <li className="content__index-item" key={item.name}>
      {item.pageWorthy ? (
        <a className="content__index-link" href={`./${item.slug}/`}>
          {item.name}
        </a>
      ) : (
        <span className="content__index-name">{item.name}</span>
      )}
      <span className="content__count">
        {item.count} 首 · {item.authorCount} 家
      </span>
    </li>
  );

  return (
    <Document title="词牌索引 · 宋词舆图" paths={paths}>
      <SiteHead paths={paths} section="rhythmics" />
      <main className="content">
        <header className="content__head">
          <h1 className="content__title">词牌索引</h1>
          <p className="content__life">
            共 {rows.length} 个词牌 · {total} 首
          </p>
          <p className="content__note">
            {paged.length} 个词牌收录 ≥{RHYTHMIC_PAGE_MIN_COUNT} 首，可点进详情；其余 {listed.length} 个只在此列名与计数，不内嵌正文。
          </p>
        </header>

        <section className="content__section">
          <h2 className="content__heading">
            ≥{RHYTHMIC_PAGE_MIN_COUNT} 首<span className="content__count">{paged.length} 个</span>
          </h2>
          <ul className="content__index">{paged.map(row)}</ul>
        </section>

        <section className="content__section">
          <h2 className="content__heading">
            其余<span className="content__count">{listed.length} 个</span>
          </h2>
          <p className="content__note">收录不足 5 首，暂不单独建页。</p>
          <ul className="content__index">{listed.map(row)}</ul>
        </section>

        <Foot />
      </main>
    </Document>
  );
}

/**
 * 词人索引页（`author/`）：22 家的入口。在此之前词人页之间无互链，
 * 只能靠搜索引擎或 sitemap 找到，这一页是站内唯一的词人列表。
 * 分两段：已编年系地（可去地图重走）与只有文本层（只有词作，无行迹）。
 */
export function PoetsIndexPage({ rows, paths }: { rows: PoetIndexRow[]; paths: PagePaths }) {
  const dated = rows.filter((row) => row.datedCount > 0);
  const textOnly = rows.filter((row) => row.datedCount === 0);
  const totalDated = rows.reduce((sum, row) => sum + row.datedCount, 0);
  const totalWorks = rows.reduce((sum, row) => sum + row.datedCount + row.placedUndatedCount + row.undatedCount, 0);
  const row = (item: PoetIndexRow) => (
    <li className="content__index-item" key={item.id}>
      <a className="content__index-link" href={`./${item.id}/`}>
        {item.name}
      </a>
      <span className="content__life-inline">{lifespan(item)}</span>
      <span className="content__count">
        {item.datedCount > 0
          ? `已编年 ${item.datedCount} 首`
          : item.placedUndatedCount > 0
            ? `只系地 ${item.placedUndatedCount} 首`
            : `未编年 ${item.undatedCount} 首`}
      </span>
    </li>
  );

  return (
    <Document title="词人索引 · 宋词舆图" paths={paths}>
      <SiteHead paths={paths} section="poets" />
      <main className="content">
        <header className="content__head">
          <h1 className="content__title">词人索引</h1>
          <p className="content__life">
            共 {rows.length} 家 · {totalWorks} 首 · 已编年 {totalDated} 首
          </p>
          <p className="content__note">
            底本为四库本词集 22 部，正文不改字。已编年系地的家可点「在地图上重走」；其余只有文本层，作品按词牌列在各自页面。
          </p>
        </header>

        {dated.length > 0 && (
          <section className="content__section">
            <h2 className="content__heading">
              已编年系地<span className="content__count">{dated.length} 家</span>
            </h2>
            <ul className="content__index">{dated.map(row)}</ul>
          </section>
        )}

        <section className="content__section">
          <h2 className="content__heading">
            只有文本层<span className="content__count">{textOnly.length} 家</span>
          </h2>
          <p className="content__note">尚未编年系地，不投影到地图，只有词作文本。</p>
          <ul className="content__index">{textOnly.map(row)}</ul>
        </section>

        <Foot />
      </main>
    </Document>
  );
}
