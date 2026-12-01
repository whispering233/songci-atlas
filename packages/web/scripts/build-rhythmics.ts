/**
 * 生成 `data/compiled/rhythmics.json`：词牌登记表。
 *
 * 输入只有两处既有数据（只读）：`data/textbase/*.json`（文本层原字）、
 * `data/compiled/works.json`（编译层）；加上 `data/textbase/normalize-map.json`
 * 的异体归一表和 `scripts/rhythmics-map.ts` 的字级转换表。
 *
 * 口径：
 * - 条目 = 一个词牌（简体规范名）。同一词牌的原始写法（繁体、异体、通假）都收进 `raw`；
 * - `count` 用与词人页完全相同的合并规则（`mergeAuthorWorks`：同一作者下正文逐字相等即同一首），
 *   所以 sum(count) 等于全部作品数，一首作品只计一次；
 * - 转换只用字级对应，异体/通假另表并写进 `note`；无法确定的不猜——宁可留原字。
 *
 * 用法：pnpm -F web build:rhythmics
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { mergeAuthorWorks, type AuthorInput, type TextbaseWork } from "@/shared/lib/content-pages";
import { RHYTHMIC_PAGE_MIN_COUNT, type RhythmicEntry } from "@/shared/lib/rhythmics";
import type { Work } from "@songci/shared/types/data";
import {
  KEY_SPELLINGS,
  PINYIN,
  RAW_SPELLINGS,
  TRADITIONAL_TO_SIMPLIFIED,
  VARIANT_TO_STANDARD,
  WORD_SLUG_READINGS,
} from "./rhythmics-map";
import { TEXTBASE_TO_AUTHOR } from "@songci/shared/lib/textbase";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const dataRoot = join(repoRoot, "data");
const outFile = join(dataRoot, "compiled/rhythmics.json");

type NormalizeMap = Record<string, string>;

/** 异体归一（沿用 textbase 的检索表）：先把字形拉到一个写法上，再做繁→简 */
const normalize = (raw: string, map: NormalizeMap): string =>
  [...raw].map((char) => map[char] ?? char).join("");

/** 繁→简 + 异体→正字，逐字对应；表里没有的字视为已经是规范写法 */
const simplify = (form: string): string =>
  [...form].map((char) => TRADITIONAL_TO_SIMPLIFIED[char] ?? VARIANT_TO_STANDARD[char] ?? char).join("");

const slugOf = (key: string): string => {
  const fixed = WORD_SLUG_READINGS[key];
  if (fixed !== undefined) return fixed;
  return [...key]
    .map((char) => {
      const pinyin = PINYIN[char];
      if (pinyin === undefined) throw new Error(`词牌「${key}」里的「${char}」缺拼音：补 scripts/rhythmics-map.ts 的 PINYIN`);
      return pinyin;
    })
    .join("-");
};

/** 整条词牌的两个归并层次：先按原字写法查，再按字级转换后的写法查 */
function keyOf(raw: string, map: NormalizeMap): string {
  const normalized = normalize(raw, map);
  const pre = RAW_SPELLINGS[normalized];
  const simplified = pre?.key ?? simplify(normalized);
  return KEY_SPELLINGS[simplified]?.key ?? simplified;
}

/**
 * 归并依据：只给发生过「异体/通假/异写」归并的条目写 note。
 * 纯繁→简（鷓鴣天→鹧鸪天）是字级对应，不算归并，不写 note。
 */
function noteOf(key: string, raws: string[], map: NormalizeMap): string | undefined {
  const clauses: string[] = [];

  for (const raw of raws) {
    const normalized = normalize(raw, map);
    const spelled = RAW_SPELLINGS[normalized];
    if (spelled !== undefined && spelled.key === key) clauses.push(spelled.note);
    const merged = KEY_SPELLINGS[simplify(normalized)];
    if (merged !== undefined && merged.key === key) clauses.push(merged.note);
  }

  // 异体字：同一正字下只写一句，把出现该异体的写法都列上
  const variantRaws = new Map<string, string[]>();
  for (const raw of raws) {
    for (const char of new Set(raw)) {
      const standard = VARIANT_TO_STANDARD[char];
      if (standard === undefined) continue;
      const list = variantRaws.get(standard) ?? [];
      if (!list.includes(raw)) list.push(raw);
      variantRaws.set(standard, list);
    }
  }
  for (const [standard, listed] of variantRaws) {
    const variants = [...new Set(listed.flatMap((raw) => [...raw].filter((char) => VARIANT_TO_STANDARD[char] === standard)))];
    clauses.push(`底本又作《${listed.join("》《")}》：${variants.join("、")}为${standard}之异体`);
  }

  const unique = [...new Set(clauses)];
  return unique.length === 0 ? undefined : unique.join("；");
}

const readJson = async <T>(path: string): Promise<T> => JSON.parse(await readFile(path, "utf8")) as T;

const normalizeMap = await readJson<NormalizeMap>(join(dataRoot, "textbase/normalize-map.json"));
const works = await readJson<Work[]>(join(dataRoot, "compiled/works.json"));
const textbaseFiles = (await readdir(join(dataRoot, "textbase"))).filter(
  (name) => name.endsWith(".json") && name !== "normalize-map.json",
);

/** 词牌 → 作品数与原始写法 */
const spellings = new Map<string, { raws: Set<string>; count: number }>();
const addRaw = (key: string, raw: string): void => {
  const row = spellings.get(key) ?? { raws: new Set<string>(), count: 0 };
  row.raws.add(raw);
  spellings.set(key, row);
};
const bump = (key: string, raw: string): void => {
  const row = spellings.get(key) ?? { raws: new Set<string>(), count: 0 };
  row.raws.add(raw);
  row.count += 1;
  spellings.set(key, row);
};

/** 覆盖检查：每一个原字都必须落进某一条 raw，缺一个就报错，不许静默漏掉 */
const uncovered: string[] = [];
const cover = (raw: string, where: string): string => {
  const key = keyOf(raw, normalizeMap);
  if (key.length === 0) uncovered.push(`${where}：词牌名为空`);
  return key;
};
/** 规范名与底本原字归不进同一个词牌的情形：只报不断（数据缺陷归数据卡修），不许静默挑一个 */
const inconsistent = new Set<string>();

for (const name of textbaseFiles) {
  const fileKey = name.replace(/\.json$/, "");
  const authorId = TEXTBASE_TO_AUTHOR[fileKey] ?? fileKey;
  const textbase = await readJson<TextbaseWork[]>(join(dataRoot, "textbase", name));
  const input: AuthorInput = {
    profile: { id: authorId, name: authorId },
    compiled: works.filter((work) => work.author === authorId),
    textbase,
  };
  const merged = mergeAuthorWorks(input);

  // 三态作品都算一次：有编译层作品的计入它声明的规范名（`rhythmic`），
  // 底本原字与 textbase 侧写法只在能归进同一个词牌时并入 `raw`（schema §4：两者是同一首词的两个写法）
  for (const item of [...merged.dated, ...merged.placedUndated, ...merged.undated]) {
    const work = item.work;
    if (work === undefined) {
      const raw = item.textbase?.rhythmic;
      if (raw === undefined) continue;
      bump(cover(raw, `textbase ${name}`), raw);
      continue;
    }
    const key = cover(work.rhythmic, `works.json ${work.id} rhythmic`);
    bump(key, work.rhythmic);
    for (const [other, where] of [
      [work.rhythmic_raw, `works.json ${work.id} rhythmic_raw`],
      [item.textbase?.rhythmic, `textbase ${name}`],
    ] as const) {
      if (other === undefined) continue;
      if (cover(other, where) === key) addRaw(key, other);
      else inconsistent.add(`${work.id}：规范名「${work.rhythmic}」与底本原字「${other}」归不进同一个词牌`);
    }
  }
}

// 编译层自己的两个字段也要能落到条目里（rhythmic 是简体规范名、rhythmic_raw 是底本原字）
for (const work of works) {
  cover(work.rhythmic, `works.json ${work.id} rhythmic`);
  if (work.rhythmic_raw === undefined) continue;
  cover(work.rhythmic_raw, `works.json ${work.id} rhythmic_raw`);
  if (keyOf(work.rhythmic_raw, normalizeMap) !== keyOf(work.rhythmic, normalizeMap)) {
    inconsistent.add(
      `works.json ${work.id}：rhythmic「${work.rhythmic}」与 rhythmic_raw「${work.rhythmic_raw}」归不进同一个词牌`,
    );
  }
}
if (uncovered.length > 0) throw new Error(`词牌归一有漏项：\n${uncovered.join("\n")}`);

const entries: RhythmicEntry[] = [];
for (const [key, row] of spellings) {
  const raws = [...row.raws].sort((left, right) => {
    if (left === key) return -1;
    if (right === key) return 1;
    return left.localeCompare(right, "zh-Hans-CN");
  });
  const note = noteOf(key, raws, normalizeMap);
  entries.push({ key, slug: slugOf(key), raw: raws, count: row.count, ...(note === undefined ? {} : { note }) });
}
entries.sort((left, right) => right.count - left.count || left.key.localeCompare(right.key, "zh-Hans-CN"));

// 硬约束：slug 唯一、非空、只用小写字母与连字符（同音撞车时允许末尾一个声调数字）；raw 不得跨条目重复
const seenSlug = new Map<string, string>();
const seenRaw = new Map<string, string>();
const problems: string[] = [];
for (const entry of entries) {
  if (!/^[a-z]+(?:-[a-z]+)*(?:[1-5])?$/.test(entry.slug)) problems.push(`slug 不合规：${entry.key} → ${entry.slug}`);
  const clash = seenSlug.get(entry.slug);
  if (clash !== undefined) problems.push(`slug 冲突：${clash} 与 ${entry.key} 都是 ${entry.slug}`);
  seenSlug.set(entry.slug, entry.key);
  for (const raw of entry.raw) {
    const owner = seenRaw.get(raw);
    if (owner !== undefined) problems.push(`原字重复：${raw} 同属 ${owner} 与 ${entry.key}`);
    seenRaw.set(raw, entry.key);
  }
}
if (problems.length > 0) throw new Error(`词牌登记表有冲突：\n${problems.join("\n")}`);

await writeFile(outFile, `${JSON.stringify(entries, null, 2)}\n`, "utf8");

const total = entries.reduce((sum, entry) => sum + entry.count, 0);
const pageWorthy = entries.filter((entry) => entry.count >= RHYTHMIC_PAGE_MIN_COUNT);
console.log(`[rhythmics] ${entries.length} 个词牌 · ${total} 首 · 原字写法 ${seenRaw.size} 种`);
console.log(`[rhythmics] ≥${RHYTHMIC_PAGE_MIN_COUNT} 首 ${pageWorthy.length} 个 · ≥10 首 ${entries.filter((entry) => entry.count >= 10).length} 个`);
console.log(
  `[rhythmics] 多种写法 ${entries.filter((entry) => entry.raw.length > 1).length} 个（其中带归并依据 ${entries.filter((entry) => entry.note !== undefined).length} 个）→ ${outFile}`,
);
if (inconsistent.size > 0) {
  console.log(`[rhythmics] 编译层规范名与底本原字归不进同一词牌 ${inconsistent.size} 处（已按各自的规范名分列）：`);
  for (const line of inconsistent) console.log(`[rhythmics]   ${line}`);
}
