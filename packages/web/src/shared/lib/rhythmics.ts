/**
 * `data/compiled/rhythmics.json` 的词牌登记：一条 = 一个词牌（简体规范名），
 * `raw` 记全部原始写法，`count` 记作品总数。字段口径见 docs/design/30-content-pages.md §2.1。
 */
import { allEntries, type AuthorPageData } from "@/shared/lib/content-pages";
import type { RhythmicEntry } from "@songci/shared/types/data";

/** 建词牌页的门槛：≥5 首；低于此只在索引页列名与计数，不内嵌正文 */
export const RHYTHMIC_PAGE_MIN_COUNT = 5;

export interface RhythmicIndexRow {
  /** 简体规范名，也是索引页的排序与检索入口 */
  name: string;
  slug: string;
  count: number;
  /** 该词牌收了几家（跨作者分组的组数） */
  authorCount: number;
  /** 达到建页门槛：索引页里的名字可点进词牌页 */
  pageWorthy: boolean;
}

/** 词牌页集合：只给达到门槛的词牌建页，其余只在索引页列名与计数 */
export const pageWorthyEntries = (entries: RhythmicEntry[]): RhythmicEntry[] =>
  entries.filter((entry) => entry.count >= RHYTHMIC_PAGE_MIN_COUNT);

/**
 * 词牌索引页的数据：只列词牌名、收录数与收录作者数，**不内嵌正文**——
 * 内嵌会把索引页做成全站最大页，与文档 §7.4 的 LCP 目标冲突。
 */
export function buildRhythmicIndex(entries: RhythmicEntry[], pages: AuthorPageData[]): RhythmicIndexRow[] {
  const authors = new Map<string, Set<string>>();
  for (const page of pages) {
    for (const entry of allEntries(page)) {
      const seen = authors.get(entry.rhythmic) ?? new Set<string>();
      seen.add(page.id);
      authors.set(entry.rhythmic, seen);
    }
  }
  return entries.map((entry) => ({
    name: entry.key,
    slug: entry.slug,
    count: entry.count,
    authorCount: authors.get(entry.key)?.size ?? 0,
    pageWorthy: entry.count >= RHYTHMIC_PAGE_MIN_COUNT,
  }));
}
