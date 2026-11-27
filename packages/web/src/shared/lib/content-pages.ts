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

/** 词牌：slug 与繁→简的对应关系（本卡只硬编码 5 条，全量留 T9） */
export interface RhythmicSpec {
  /** URL 段，无声调拼音 */
  slug: string;
  /** 页面显示与排序用的简体规范名 */
  name: string;
  /** 底本原字；与 `name` 不同时页面注明「底本作…」 */
  raw: string;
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
}

/** 词人页头部所需的最少信息；`data/compiled/authors.json` 暂只有苏轼一家 */
export interface AuthorProfile {
  id: string;
  name: string;
  birth?: number;
  death?: number;
  bio_short?: string;
  source?: string[];
}

/** 已编年 / 未编年共用的条目形状：组件不再关心数据来自哪一侧 */
export interface ContentEntry {
  /** 简体规范词牌；无映射时回退底本原字 */
  rhythmic: string;
  /** 底本原字，仅在与 `rhythmic` 不同时给出（四库本多用繁体） */
  rhythmicRaw?: string;
  preface?: string;
  text: string;
  year?: number;
  /** 已编年但年份待考（compiled 侧 `precision = uncertain`） */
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
  /** 未编年，按词牌排序 */
  undated: ContentEntry[];
  /** 苏轼页的合并率（T9 决定合并规则是否更换的依据） */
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
  /** spec.raw 与 name 不同时给出，用于「底本作《鷓鴣天》」 */
  rhythmicRaw?: string;
  groups: RhythmicGroup[];
}

export interface MergedWorks {
  /** compiled 侧全部作品（不论是否在 textbase 里找到同文），带上被消耗的 textbase 条目 */
  dated: { work: Work; source?: TextbaseWork }[];
  /** textbase 侧未被消耗的条目——即「未编年」 */
  undated: TextbaseWork[];
  matchedCount: number;
  unmatchedCount: number;
}

/** 按 `spec.raw` 或 `spec.name` 认词牌；两边都不认得就返回 undefined */
function findSpec(rhythmic: string, specs: RhythmicSpec[]): RhythmicSpec | undefined {
  return specs.find((spec) => spec.raw === rhythmic || spec.name === rhythmic);
}

/**
 * 合并 compiled 与 textbase，口径为本卡临时约定（T9 再定稿）：
 * 同一 author 下，`work.text` 与某条 textbase 正文**逐字相等**即视为同一首——
 * compiled 侧进「已编年」，textbase 侧被消耗、不再重复列。
 * 同文多首按出现次数一对一消耗，不猜篇名、不求模糊匹配。
 */
export function mergeAuthorWorks(input: AuthorInput): MergedWorks {
  const { id } = input.profile;
  const compiled = input.compiled.filter((work) => work.author === id);
  const pool = input.textbase;
  const consumed = new Set<number>();

  const dated = compiled
    .map((work) => {
      const index = pool.findIndex((candidate, i) => !consumed.has(i) && candidate.text === work.text);
      if (index < 0) return { work };
      consumed.add(index);
      return { work, source: pool[index] };
    })
    .sort((a, b) => {
      const left = a.work.year ?? Number.MAX_SAFE_INTEGER;
      const right = b.work.year ?? Number.MAX_SAFE_INTEGER;
      return left - right || a.work.id.localeCompare(b.work.id);
    });

  const undated = pool.filter((_, index) => !consumed.has(index));
  const matchedCount = dated.filter((item) => item.source !== undefined).length;

  return { dated, undated, matchedCount, unmatchedCount: dated.length - matchedCount };
}

function datedEntry(work: Work, source: TextbaseWork | undefined, specs: RhythmicSpec[]): ContentEntry {
  const spec = findSpec(work.rhythmic, specs);
  const rhythmic = spec?.name ?? work.rhythmic;
  // 底本原字优先取 textbase 侧（compiled 侧只存简体规范名，没有原字）
  const raw = source?.rhythmic;
  return {
    rhythmic,
    rhythmicRaw: raw !== undefined && raw !== rhythmic ? raw : undefined,
    preface: work.preface,
    text: work.text,
    year: work.year,
    yearUnknown: work.year === undefined,
  };
}

function undatedEntry(work: TextbaseWork, specs: RhythmicSpec[]): ContentEntry {
  const spec = findSpec(work.rhythmic, specs);
  const rhythmic = spec?.name ?? work.rhythmic;
  return {
    rhythmic,
    rhythmicRaw: rhythmic !== work.rhythmic ? work.rhythmic : undefined,
    preface: work.preface,
    text: work.text,
  };
}

export function buildAuthorPage(input: AuthorInput, specs: RhythmicSpec[]): AuthorPageData {
  const merged = mergeAuthorWorks(input);
  return {
    id: input.profile.id,
    name: input.profile.name,
    birth: input.profile.birth,
    death: input.profile.death,
    bio_short: input.profile.bio_short,
    source: input.profile.source,
    dated: merged.dated.map((item) => datedEntry(item.work, item.source, specs)),
    undated: merged.undated
      .map((work) => undatedEntry(work, specs))
      .sort((a, b) => a.rhythmic.localeCompare(b.rhythmic, "zh-Hans-CN")),
    matchedCount: merged.matchedCount,
    unmatchedCount: merged.unmatchedCount,
  };
}

/** 词牌页：跨作者列出该词牌下的全部作品，按作者分组、组内先已编年后未编年 */
export function buildRhythmicPage(spec: RhythmicSpec, inputs: AuthorInput[]): RhythmicPageData {
  const groups: RhythmicGroup[] = [];
  for (const input of inputs) {
    const page = buildAuthorPage(input, [spec]);
    const entries = [...page.dated, ...page.undated].filter((entry) => entry.rhythmic === spec.name);
    if (entries.length > 0) {
      groups.push({ authorId: page.id, authorName: page.name, entries });
    }
  }
  groups.sort((a, b) => b.entries.length - a.entries.length || a.authorName.localeCompare(b.authorName, "zh-Hans-CN"));
  return {
    slug: spec.slug,
    name: spec.name,
    rhythmicRaw: spec.raw === spec.name ? undefined : spec.raw,
    groups,
  };
}
