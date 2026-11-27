/**
 * `data/compiled/rhythmics.json` 的词牌登记：一条 = 一个词牌（简体规范名），
 * `raw` 记全部原始写法，`count` 记作品总数。字段口径见 docs/design/30-content-pages.md §2.1。
 */

export interface RhythmicEntry {
  /** 简体规范名，页面标题、排序、分组的依据 */
  key: string;
  /** URL 段，无声调拼音小写连字符 */
  slug: string;
  /** 底本与编译层出现过的全部原始写法（含异体、通假），至少含 `key` 本身 */
  raw: string[];
  /** 该词牌的作品总数（与词人页的合并口径一致：一首作品只计一次） */
  count: number;
  /** 归并用字的依据；只有发生异体/通假/异写归并的条目才有 */
  note?: string;
}

/** 建词牌页的门槛：≥5 首；低于此只在索引页列名与计数，不内嵌正文 */
export const RHYTHMIC_PAGE_MIN_COUNT = 5;
