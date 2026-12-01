/**
 * 数据模型类型。字段口径以 docs/db/schema.md 为准，改这里必须同步改文档。
 */

export const WORK_PRECISIONS = ["year", "month", "uncertain"] as const;
export type WorkPrecision = (typeof WORK_PRECISIONS)[number];

/** 站点是年段，不精确到月（schema §5） */
export const STOP_PRECISIONS = ["year", "uncertain"] as const;
export type StopPrecision = (typeof STOP_PRECISIONS)[number];

/** 编年依据的分级（schema §4 works.evidence）：未编年 ⇒ 无 year；存疑 / 组词 ⇒ note 必填 */
export const WORK_EVIDENCES = ["自证", "编年结论", "组词", "存疑", "未编年"] as const;
export type WorkEvidence = (typeof WORK_EVIDENCES)[number];

export const STOP_KINDS = ["任所", "贬所", "游历", "居所", "途经"] as const;
export type StopKind = (typeof STOP_KINDS)[number];

export const ADMIN_LEVELS = ["路", "州", "县", "名胜"] as const;
export type AdminLevel = (typeof ADMIN_LEVELS)[number];

export const DYNASTY_STAGES = [
  "北宋前期",
  "北宋中后期",
  "南北宋之交",
  "南宋前期",
  "南宋中后期",
  "宋末",
] as const;
export type DynastyStage = (typeof DYNASTY_STAGES)[number];

/** 数据覆盖区间（含端点） */
export const YEAR_MIN = 960;
export const YEAR_MAX = 1279;

export interface Author {
  id: string;
  name: string;
  aliases?: string[];
  birth?: number;
  death?: number;
  birth_precision?: "year" | "uncertain";
  dynasty_stage?: DynastyStage;
  bio_short?: string;
  /** 必填，且必须是原典（不得填数据库名） */
  source: string[];
}

export interface Place {
  id: string;
  /** 宋代地名 */
  song: string;
  aliases?: string[];
  /** 今地名 */
  modern: string;
  lon: number;
  lat: number;
  admin?: AdminLevel;
  road?: string;
  /** 坐标据何核对（现代地名库） */
  coord_source: string[];
  source: string[];
}

export interface Stop {
  id: string;
  author: string;
  place: string;
  /** 起始年 */
  from: number;
  /** 结束年；单年时等于 from */
  to: number;
  precision: StopPrecision;
  kind: StopKind;
  note?: string;
  source: string[];
}

export interface Work {
  id: string;
  author: string;
  /** 缺失 = 未系地（schema §5 作品三态）；未系地时 year 须缺失、precision 须为 uncertain */
  stop?: string;
  rhythmic: string;
  /** 底本原字（如《鷓鴣天》）；与 rhythmic 不同时页面注明「底本作…」 */
  rhythmic_raw?: string;
  /** 宫调，如「中吕宫」；仅部分词集（如白石）标注，四库本写在词牌之后 */
  mode?: string;
  /** 小序；四库本需人工切分，不含校记与宫调 */
  preface?: string;
  text: string;
  year?: number;
  precision: WorkPrecision;
  /** 编年依据分级；未编年时 year 须缺失（只约束「无年」，不约束「无站」） */
  evidence: WorkEvidence;
  source: string[];
  /** 是否已与影印本逐字对校；默认 false，false 时内容页须显示“未经校勘” */
  reviewed?: boolean;
  note?: string;
}

export interface Dataset {
  authors: Author[];
  places: Place[];
  stops: Stop[];
  works: Work[];
}

/**
 * 底本条目（`data/textbase/*.json` 的一条）：正文、词牌与出处原样透传，界面只读。
 * 全仓只此一处定义——编辑台、构建脚本、导入器都引用它。
 */
export interface TextbasePiece {
  /** 底本原字，未归一 */
  rhythmic: string;
  preface?: string;
  text: string;
  juan: string;
  source: string;
  mode?: string;
}

/** 一部底本的清单行：文件名只用于读文本，authorId 用于关联编年数据 */
export interface TextbaseSummary {
  file: string;
  authorId: string;
  count: number;
}

/** 词牌登记表一条（`data/compiled/rhythmics.json`），字段口径见 30-content-pages.md §2.1 */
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
