/**
 * 内容页（词人页 / 词牌页）的纯模型：数据合并、排序、词牌归一。
 * 组件只管画，不做任何取数判断；口径见 docs/design/30-content-pages.md。
 */
import type { Work } from "@/shared/types/data";

/** `data/textbase/*.json` 的条目形状（文本层，未经编年系地） */
export interface TextbaseWork {
  rhythmic: string;
  mode?: string;
  preface?: string;
  text: string;
  source: string;
}

/** 词牌：取自 `data/compiled/rhythmics.json` 的一条（key/slug/raw/note 的页面侧名字） */
export interface RhythmicSpec {
  /** URL 段，无声调拼音 */
  slug: string;
  /** 页面显示与排序用的简体规范名 */
  name: string;
  /** 数据里出现过的全部原始写法（含 `name` 本身）；与 `name` 不同的注明「底本作…」 */
  raws: string[];
  /** 归并用字的依据，来自登记表的 `note` */
  note?: string;
}

/**
 * 页面里的相对链接前缀：内容页都挂在两层目录下（`author/<id>/`、`rhythmic/<slug>/`），
 * 样式表文件名带哈希、由客户端构建的 manifest 给出，均在构建期算好传给页面。
 */
export interface PagePaths {
  /** 回站点根，如 `../../` */
  rootPrefix: string;
  /** 样式表路径（含哈希文件名），如 `../../assets/content-3f2a.css` */
  cssHref: string;
  /** 词牌索引页的相对路径：内容页是两层目录，两个索引页自己是一层 */
  rhythmicIndexHref: string;
  /** 词人索引页（`author/`）的相对路径 */
  poetsIndexHref: string;
  /** 数据出处页（`about.html`）的相对路径 */
  aboutHref: string;
}

/**
 * 词人索引页的一行。只取列表要用的字段：生卒、三栏计数。
 * 有编年数据的家（compiled 侧有行）与只有文本层的 18 家共用这一行，靠计数区分。
 */
export interface PoetIndexRow {
  id: string;
  name: string;
  birth?: number;
  death?: number;
  datedCount: number;
  placedUndatedCount: number;
  undatedCount: number;
}

/**
 * 索引页排序：先把有编年系地的家按已编年数降序（读者最可能点前面几家），
 * 其余只有文本层的按 id 字母序。两级内部保持稳定，不因数据微调乱跳。
 */
export function buildPoetIndex(pages: AuthorPageData[]): PoetIndexRow[] {
  const rows = pages.map((page) => ({
    id: page.id,
    name: page.name,
    birth: page.birth,
    death: page.death,
    datedCount: page.dated.length,
    placedUndatedCount: page.placedUndated.length,
    undatedCount: page.undated.length,
  }));
  const dated = rows.filter((row) => row.datedCount > 0).sort((a, b) => b.datedCount - a.datedCount || a.id.localeCompare(b.id));
  const rest = rows.filter((row) => row.datedCount === 0).sort((a, b) => a.id.localeCompare(b.id));
  return [...dated, ...rest];
}

/** 词人页头部所需的最少信息；18 家只有文本层，除 id 与 name 外都缺 */
export interface AuthorProfile {
  id: string;
  name: string;
  birth?: number;
  death?: number;
  bio_short?: string;
  source?: string[];
}

/**
 * 作品的三种状态（docs/db/schema.md §5）：三栏各取其一，不合并。
 * - 已编年：`year` 存在 → 按年排序，投影到地图；
 * - 只系地待年：有 `stop` 无 `year` → 标「年期不详」，只进十年及以上粒度视图；
 * - 未编年：无 `stop` → 不显示年份、不投影到地图，按词牌排序。
 */
export type WorkState = "dated" | "placedUndated" | "undated";

/** 已编年 / 未编年共用的条目形状：组件不再关心数据来自哪一侧 */
export interface ContentEntry {
  /** 简体规范词牌；无映射时回退底本原字 */
  rhythmic: string;
  /** 底本原字，仅在与 `rhythmic` 不同时给出（四库本多用繁体） */
  rhythmicRaw?: string;
  preface?: string;
  text: string;
  year?: number;
  /** 已系地但年份待考：显示「年期不详」 */
  yearUnknown?: boolean;
}

/** 一位作者的原始输入：compiled 侧编年数据 + textbase 侧全量文本 */
export interface AuthorInput {
  profile: AuthorProfile;
  compiled: Work[];
  textbase: TextbaseWork[];
}

export interface AuthorPageData {
  id: string;
  name: string;
  birth?: number;
  death?: number;
  bio_short?: string;
  /** 生卒与行迹据何书，取自 authors.json（textbase 侧没有） */
  source?: string[];
  /** 已编年，按年排序；缺年的排在最后 */
  dated: ContentEntry[];
  /** 只系地待年，按词牌排序 */
  placedUndated: ContentEntry[];
  /** 未编年，按词牌排序 */
  undated: ContentEntry[];
  /** 合并率（compiled 与 textbase 逐字相等命中的比例），构建日志用 */
  matchedCount: number;
  unmatchedCount: number;
}

export interface RhythmicGroup {
  authorId: string;
  authorName: string;
  entries: ContentEntry[];
}

export interface RhythmicPageData {
  slug: string;
  name: string;
  /** 与 `name` 不同的底本写法，用于「底本又作《鷓鴣天》」；纯繁简差异也列在这里 */
  rawSpellings: string[];
  /** 归并用字的依据（异体/通假），来自登记表 */
  note?: string;
  /** 该词牌的作品总数（跨作者），与登记表的 count 同源 */
  count: number;
  groups: RhythmicGroup[];
}

/**
 * 一首作品的来路：编译层的编年字段 + textbase 侧同文条目（取底本原字与正文）。
 * 三栏共用这一种形状，谁有哪一侧由数据决定。
 */
export interface MergedEntry {
  work?: Work;
  textbase?: TextbaseWork;
}

export interface MergedWorks {
  /** 三态之一：已编年 */
  dated: MergedEntry[];
  /** 三态之二：只系地待年 */
  placedUndated: MergedEntry[];
  /** 三态之三：未编年（编译层没系地的作品 + textbase 未被消耗的条目） */
  undated: MergedEntry[];
  matchedCount: number;
  unmatchedCount: number;
}

/** 按 `spec.raws`（全部原始写法）或 `spec.name` 认词牌；都不认得就返回 undefined */
function findSpec(rhythmic: string, specs: RhythmicSpec[]): RhythmicSpec | undefined {
  return specs.find((spec) => spec.name === rhythmic || spec.raws.includes(rhythmic));
}

/** 作品三态（schema §5）：由 `year` / `stop` 推导，不另设字段 */
export function workState(work: Work): WorkState {
  if (work.year !== undefined) return "dated";
  if (work.stop !== undefined) return "placedUndated";
  return "undated";
}

/**
 * 合并 compiled 与 textbase：
 * 同一 author 下，`work.text` 与某条 textbase 正文**逐字相等**即视为同一首——
 * 两边合成一条，textbase 侧被消耗、不再重复列（实测四家 110/110 全部命中）。
 * 同文多首按出现次数一对一消耗，不猜篇名、不求模糊匹配。
 */
export function mergeAuthorWorks(input: AuthorInput): MergedWorks {
  const { id } = input.profile;
  const compiled = input.compiled.filter((work) => work.author === id);
  const pool = input.textbase;
  const consumed = new Set<number>();

  const merged: MergedEntry[] = compiled.map((work) => {
    const index = pool.findIndex((candidate, i) => !consumed.has(i) && candidate.text === work.text);
    if (index < 0) return { work };
    consumed.add(index);
    return { work, textbase: pool[index] };
  });

  const dated = merged
    .filter((entry) => entry.work !== undefined && workState(entry.work) === "dated")
    .sort((a, b) => {
      const left = a.work?.year ?? Number.MAX_SAFE_INTEGER;
      const right = b.work?.year ?? Number.MAX_SAFE_INTEGER;
      return left - right || (a.work?.id ?? "").localeCompare(b.work?.id ?? "");
    });
  const placedUndated = merged.filter((entry) => entry.work !== undefined && workState(entry.work) === "placedUndated");
  const undated: MergedEntry[] = [
    ...merged.filter((entry) => entry.work !== undefined && workState(entry.work) === "undated"),
    ...pool.filter((_, index) => !consumed.has(index)).map((textbase) => ({ textbase })),
  ];

  const matchedCount = merged.filter((entry) => entry.textbase !== undefined).length;
  return { dated, placedUndated, undated, matchedCount, unmatchedCount: merged.length - matchedCount };
}

/** 底本原字：textbase 侧优先（编译层只存规范名 + 可选的 rhythmic_raw） */
function rawRhythmic(entry: MergedEntry): string | undefined {
  return entry.textbase?.rhythmic ?? entry.work?.rhythmic_raw;
}

function toContentEntry(entry: MergedEntry, specs: RhythmicSpec[]): ContentEntry {
  const work = entry.work;
  const raw = rawRhythmic(entry);
  const declared = work?.rhythmic ?? raw;
  const spec = declared === undefined ? undefined : findSpec(declared, specs);
  const rhythmic = spec?.name ?? declared ?? "";
  return {
    rhythmic,
    rhythmicRaw: raw !== undefined && raw !== rhythmic ? raw : undefined,
    preface: work?.preface ?? entry.textbase?.preface,
    text: work?.text ?? entry.textbase?.text ?? "",
    year: work?.year,
    yearUnknown: work !== undefined && workState(work) === "placedUndated",
  };
}

const byRhythmic = (left: ContentEntry, right: ContentEntry): number =>
  left.rhythmic.localeCompare(right.rhythmic, "zh-Hans-CN");

export function buildAuthorPage(input: AuthorInput, specs: RhythmicSpec[]): AuthorPageData {
  const merged = mergeAuthorWorks(input);
  return {
    id: input.profile.id,
    name: input.profile.name,
    birth: input.profile.birth,
    death: input.profile.death,
    bio_short: input.profile.bio_short,
    source: input.profile.source,
    dated: merged.dated.map((entry) => toContentEntry(entry, specs)),
    placedUndated: merged.placedUndated.map((entry) => toContentEntry(entry, specs)).sort(byRhythmic),
    undated: merged.undated.map((entry) => toContentEntry(entry, specs)).sort(byRhythmic),
    matchedCount: merged.matchedCount,
    unmatchedCount: merged.unmatchedCount,
  };
}

/** 词人页里的全部作品（三栏合一），按栏顺序：已编年 → 只系地待年 → 未编年 */
export const allEntries = (page: AuthorPageData): ContentEntry[] => [
  ...page.dated,
  ...page.placedUndated,
  ...page.undated,
];

/**
 * 词牌页：跨作者列出该词牌下的全部作品，按作者分组、组内先已编年，再只系地待年，最后未编年。
 * 输入是算好的词人页——130 个词牌页共用同一批数据，不重复合并。
 */
export function buildRhythmicPage(spec: RhythmicSpec, pages: AuthorPageData[]): RhythmicPageData {
  const groups: RhythmicGroup[] = [];
  let count = 0;
  for (const page of pages) {
    const entries = allEntries(page).filter((entry) => entry.rhythmic === spec.name);
    if (entries.length === 0) continue;
    count += entries.length;
    groups.push({ authorId: page.id, authorName: page.name, entries });
  }
  groups.sort((a, b) => b.entries.length - a.entries.length || a.authorName.localeCompare(b.authorName, "zh-Hans-CN"));
  return {
    slug: spec.slug,
    name: spec.name,
    rawSpellings: spec.raws.filter((raw) => raw !== spec.name),
    note: spec.note,
    count,
    groups,
  };
}
