import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  KEY_SPELLINGS,
  PINYIN,
  RAW_SPELLINGS,
  TRADITIONAL_TO_SIMPLIFIED,
  VARIANT_TO_STANDARD,
  WORD_SLUG_READINGS,
} from "../scripts/rhythmics-map";
import { TEXTBASE_TO_AUTHOR } from "@songci/shared/lib/textbase";
import {
  buildAuthorPage,
  mergeAuthorWorks,
  type AuthorInput,
  type RhythmicSpec,
  type TextbaseWork,
} from "@/shared/lib/content-pages";
import {
  buildRhythmicIndex,
  pageWorthyEntries,
  RHYTHMIC_PAGE_MIN_COUNT,
  type RhythmicEntry,
} from "@/shared/lib/rhythmics";
import type { Work } from "@songci/shared/types/data";

const dataRoot = fileURLToPath(new URL("../../../data", import.meta.url));
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

const entries = readJson<RhythmicEntry[]>(join(dataRoot, "compiled/rhythmics.json"));
const works = readJson<Work[]>(join(dataRoot, "compiled/works.json"));
const normalizeMap = readJson<Record<string, string>>(join(dataRoot, "textbase/normalize-map.json"));
const textbaseFiles = readdirSync(join(dataRoot, "textbase")).filter(
  (name) => name.endsWith(".json") && name !== "normalize-map.json",
);
const textbases = new Map(
  textbaseFiles.map((name) => [name, readJson<TextbaseWork[]>(join(dataRoot, "textbase", name))]),
);

/** 与 scripts/build-rhythmics.ts 同一套字级规则：独立复算一遍，防 JSON 与数据脱节 */
const normalize = (raw: string): string => [...raw].map((char) => normalizeMap[char] ?? char).join("");
const simplify = (form: string): string =>
  [...form].map((char) => TRADITIONAL_TO_SIMPLIFIED[char] ?? VARIANT_TO_STANDARD[char] ?? char).join("");
const keyOf = (raw: string): string => {
  const pre = RAW_SPELLINGS[normalize(raw)];
  const simplified = pre?.key ?? simplify(normalize(raw));
  return KEY_SPELLINGS[simplified]?.key ?? simplified;
};

/** 数据里出现过的全部词牌原字，带出处，供逐字核对 */
const spellings: { raw: string; where: string }[] = [
  ...textbaseFiles.flatMap((name) =>
    (textbases.get(name) ?? []).map((row) => ({ raw: row.rhythmic, where: `textbase/${name}` })),
  ),
  ...works.flatMap((work) => [
    { raw: work.rhythmic, where: `works.json ${work.id}` },
    ...(work.rhythmic_raw === undefined ? [] : [{ raw: work.rhythmic_raw, where: `works.json ${work.id}` }]),
  ]),
];

const byRaw = new Map<string, RhythmicEntry>();
for (const entry of entries) for (const raw of entry.raw) byRaw.set(raw, entry);

describe("rhythmics.json 覆盖", () => {
  it("每一个词牌原字都能落到某一条 raw 里，一个都不漏", () => {
    const missing = spellings.filter((item) => !entryOf(item.raw));
    expect(missing).toEqual([]);
  });

  it("raw 只有一条归属：同一原字不会同时出现在两个词牌下", () => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      for (const raw of entry.raw) counts.set(raw, (counts.get(raw) ?? 0) + 1);
    }
    expect([...counts].filter(([, times]) => times !== 1)).toEqual([]);
  });

  it("raw 里的写法都来自数据，不凭空造字", () => {
    const known = new Set(spellings.map((item) => item.raw));
    const invented = entries.flatMap((entry) => entry.raw.filter((raw) => !known.has(raw)));
    expect(invented).toEqual([]);
  });

  it("条目的 key 就是它全部写法归一后的结果", () => {
    for (const entry of entries) {
      for (const raw of entry.raw) expect(keyOf(raw)).toBe(entry.key);
    }
  });
});

/** 原字 → 条目（不存在时返回 undefined，便于在断言里打印） */
function entryOf(raw: string): RhythmicEntry | undefined {
  return byRaw.get(raw);
}

describe("rhythmics.json 字段", () => {
  it("key 非空且不含可再转换的字：简体规范名不留繁体与异体", () => {
    for (const entry of entries) {
      expect(entry.key.length).toBeGreaterThan(0);
      for (const char of entry.key) {
        expect(TRADITIONAL_TO_SIMPLIFIED[char], `${entry.key} 的「${char}」仍是繁体`).toBeUndefined();
        expect(VARIANT_TO_STANDARD[char], `${entry.key} 的「${char}」仍是异体`).toBeUndefined();
      }
    }
  });

  it("slug 非空、只用小写字母与连字符，且互不重复", () => {
    for (const entry of entries) expect(entry.slug).toMatch(/^[a-z]+(?:-[a-z]+)*(?:[1-5])?$/);
    const slugs = entries.map((entry) => entry.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const keys = entries.map((entry) => entry.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("slug = 逐字无声音调拼音；多音字只走 WORD_SLUG_READINGS", () => {
    for (const entry of entries) {
      const fixed = WORD_SLUG_READINGS[entry.key];
      if (fixed !== undefined) {
        expect(entry.slug).toBe(fixed);
        continue;
      }
      const spelled = [...entry.key].map((char) => {
        const pinyin = PINYIN[char];
        expect(pinyin, `${entry.key} 的「${char}」缺拼音`).toBeDefined();
        return pinyin;
      });
      expect(entry.slug).toBe(spelled.join("-"));
    }
  });

  it("每个词牌至少一种写法；count 为正整数", () => {
    for (const entry of entries) {
      expect(entry.raw.length).toBeGreaterThan(0);
      expect(Number.isInteger(entry.count) && entry.count > 0, `${entry.key} count=${entry.count}`).toBe(true);
    }
  });
});

describe("rhythmics.json 计数", () => {
  /** 与词人页同一口径（mergeAuthorWorks）复算每个词牌的作品数 */
  const recount = (): Map<string, number> => {
    const counts = new Map<string, number>();
    const bump = (raw: string): void => {
      counts.set(keyOf(raw), (counts.get(keyOf(raw)) ?? 0) + 1);
    };
    for (const name of textbaseFiles) {
      const authorId = TEXTBASE_TO_AUTHOR[name.replace(/\.json$/, "")] ?? name.replace(/\.json$/, "");
      const input: AuthorInput = {
        profile: { id: authorId, name: authorId },
        compiled: works.filter((work) => work.author === authorId),
        textbase: textbases.get(name) ?? [],
      };
      const merged = mergeAuthorWorks(input);
      for (const item of [...merged.dated, ...merged.placedUndated, ...merged.undated]) {
        const raw = item.work?.rhythmic ?? item.textbase?.rhythmic;
        if (raw !== undefined) bump(raw);
      }
    }
    return counts;
  };

  const recounted = recount();

  it("count 等于按作品合并口径复算的数目", () => {
    const mismatched = entries.filter((entry) => (recounted.get(entry.key) ?? 0) !== entry.count);
    expect(mismatched).toEqual([]);
  });

  it("sum(count) 等于全部作品数：一首只计一次", () => {
    expect([...recounted.values()].reduce((sum, count) => sum + count, 0)).toBe(3670);
    expect(entries.reduce((sum, entry) => sum + entry.count, 0)).toBe(3670);
  });

  it("每个复算出的词牌都在登记表里", () => {
    const known = new Set(entries.map((entry) => entry.key));
    expect([...recounted.keys()].filter((key) => !known.has(key))).toEqual([]);
  });
});

describe("rhythmics.json 繁简与异体（本卡要修的缺陷）", () => {
  it("浣溪紗 8 首归到浣溪沙页：条目含原字与归并依据", () => {
    const entry = entries.find((item) => item.key === "浣溪沙");
    expect(entry).toBeDefined();
    expect(entry?.raw).toContain("浣溪紗");
    expect(entry?.count).toBe(227);
    expect(entry?.note).toContain("紗、沙同音通假");
  });

  it("异体字并进正字：朩→木、㸃→点、僊→仙 都落在同一条", () => {
    expect(entries.find((item) => item.raw.includes("減字朩蘭花"))?.key).toBe("减字木兰花");
    expect(entries.find((item) => item.raw.includes("㸃絳唇"))?.key).toBe("点绛唇");
    expect(entries.find((item) => item.raw.includes("臨江僊"))?.key).toBe("临江仙");
  });

  it("多音字按词牌通行读法定音", () => {
    const slug = (key: string): string | undefined => entries.find((item) => item.key === key)?.slug;
    expect(slug("浣溪沙")).toBe("huan-xi-sha");
    expect(slug("鹧鸪天")).toBe("zhe-gu-tian");
    expect(slug("踏莎行")).toBe("ta-suo-xing"); // 莎读 suō，不作 shā
    expect(slug("清平乐")).toBe("qing-ping-yue"); // 乐读 yuè
    expect(slug("小重山")).toBe("xiao-chong-shan"); // 重读 chóng
    expect(slug("六么令")).toBe("liu-yao-ling"); // 么借作幺，读 yāo
    expect(slug("徵招")).toBe("zhi-zhao"); // 五音之徵读 zhǐ
    expect(slug("角招")).toBe("jue-zhao"); // 五音之角读 jué
    expect(slug("尉迟杯")).toBe("yu-chi-bei"); // 尉迟读 yù chí
  });

  it("同音撞车的两个不同词牌 slug 各不相同", () => {
    const xin = entries.find((item) => item.key === "探芳信");
    const xinNew = entries.find((item) => item.key === "探芳新");
    expect(xin?.slug).toBe("tan-fang-xin");
    expect(xinNew?.slug).toBe("tan-fang-xin1");
  });

  it("建页门槛：≥5 首的词牌数与登记表自洽", () => {
    // 《莎行》（7 首）归一进《踏莎行》后少一个词牌页，故为 129 而不是 130
    expect(entries.filter((entry) => entry.count >= RHYTHMIC_PAGE_MIN_COUNT)).toHaveLength(129);
    expect(pageWorthyEntries(entries)).toHaveLength(129);
  });
});

describe("buildRhythmicIndex", () => {
  const specs: RhythmicSpec[] = [
    { slug: "huan-xi-sha", name: "浣溪沙", raws: ["浣溪沙", "浣溪紗"] },
    { slug: "sha-xing", name: "莎行", raws: ["莎行"] },
  ];
  const textbase = (rhythmic: string, body: string): TextbaseWork => ({ rhythmic, text: body, source: "底本" });
  const pages = [
    buildAuthorPage(
      { profile: { id: "a", name: "甲" }, compiled: [], textbase: [textbase("浣溪沙", "一"), textbase("浣溪紗", "二")] },
      specs,
    ),
    buildAuthorPage(
      { profile: { id: "b", name: "乙" }, compiled: [], textbase: [textbase("浣溪沙", "三")] },
      specs,
    ),
  ];
  const rows = buildRhythmicIndex(
    [
      { key: "浣溪沙", slug: "huan-xi-sha", raw: ["浣溪沙", "浣溪紗"], count: 3 },
      { key: "莎行", slug: "sha-xing", raw: ["莎行"], count: 1 },
    ],
    pages,
  );

  it("一行一个词牌：只带名、计数与收录作者数", () => {
    expect(rows.map((row) => [row.name, row.count, row.authorCount])).toEqual([
      ["浣溪沙", 3, 2],
      ["莎行", 1, 0],
    ]);
  });

  it("达到门槛的才可点进详情，其余只列名", () => {
    expect(rows.map((row) => row.pageWorthy)).toEqual([false, false]);
    expect(buildRhythmicIndex([{ key: "浣溪沙", slug: "huan-xi-sha", raw: ["浣溪沙"], count: 5 }], pages)[0].pageWorthy).toBe(
      true,
    );
  });
});
