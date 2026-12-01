import { describe, expect, it } from "vitest";
import {
  buildAuthorPage,
  buildPoetIndex,
  buildRhythmicPage,
  mergeAuthorWorks,
  type AuthorInput,
  type AuthorPageData,
  type RhythmicSpec,
  type TextbaseWork,
} from "@/shared/lib/content-pages";
import type { Work } from "@songci/shared/types/data";

// 词牌登记的一条（data/compiled/rhythmics.json 的页面侧形状）
const specs: RhythmicSpec[] = [
  { slug: "huan-xi-sha", name: "浣溪沙", raws: ["浣溪沙", "浣溪紗"], note: "底本作《浣溪紗》：紗、沙同音通假" },
  { slug: "zhe-gu-tian", name: "鹧鸪天", raws: ["鹧鸪天", "鷓鴣天"] },
];

/** 130 个词牌页共用算好的词人页数据（build-content.ts 同此口径） */
const pagesOf = (...inputs: AuthorInput[]): AuthorPageData[] => inputs.map((item) => buildAuthorPage(item, specs));

const text = (body: string): TextbaseWork => ({ rhythmic: "鷓鴣天", text: body, source: "《東坡詞》四庫本 KR4j0005 卷1" });

/** 默认造一首「已编年」的作品；要造另两态就覆写 year / stop */
const work = (patch: Partial<Work> = {}): Work => ({
  id: "sushi-1073-01",
  author: "sushi",
  stop: "sushi-hangzhou-1071",
  rhythmic: "浣溪沙",
  text: "一葉舟輕",
  year: 1073,
  precision: "year",
  evidence: "编年结论",
  source: ["《東坡詞》四庫本 KR4j0005 卷1"],
  ...patch,
});

/** 只系地待年：有 stop、无 year */
const placedWork = (patch: Partial<Work> = {}): Work =>
  work({ stop: "sushi-huangzhou-1080", year: undefined, precision: "uncertain", ...patch });

/** 未编年：stop 与 year 都缺 */
const unplacedWork = (patch: Partial<Work> = {}): Work =>
  work({ stop: undefined, year: undefined, precision: "uncertain", evidence: "未编年", ...patch });

const input = (patch: Partial<AuthorInput> = {}): AuthorInput => ({
  profile: { id: "sushi", name: "苏轼", birth: 1037, death: 1101, bio_short: "眉州眉山人。" },
  compiled: [],
  textbase: [],
  ...patch,
});

describe("mergeAuthorWorks", () => {
  it("正文逐字相等的 textbase 条目被消耗，compiled 侧进已编年", () => {
    const merged = mergeAuthorWorks(input({ compiled: [work({ text: "同文" })], textbase: [text("同文"), text("另文")] }));
    expect(merged.dated).toHaveLength(1);
    expect(merged.dated[0].textbase?.text).toBe("同文");
    expect(merged.undated.map((item) => item.textbase?.text)).toEqual(["另文"]);
    expect(merged.matchedCount).toBe(1);
    expect(merged.unmatchedCount).toBe(0);
  });

  it("同文多首按次数一对一消耗，剩余才算未编年", () => {
    const merged = mergeAuthorWorks(input({ compiled: [work({ text: "同文" })], textbase: [text("同文"), text("同文")] }));
    expect(merged.matchedCount).toBe(1);
    expect(merged.undated).toHaveLength(1);
  });

  it("textbase 找不到同文时仍然算已编年，但计入未匹配", () => {
    const merged = mergeAuthorWorks(input({ compiled: [work({ text: "四庫改字" })], textbase: [text("今本用字")] }));
    expect(merged.dated).toHaveLength(1);
    expect(merged.dated[0].textbase).toBeUndefined();
    expect(merged.unmatchedCount).toBe(1);
    expect(merged.undated).toHaveLength(1);
  });

  it("只合并同一作者：别的作者的 compiled 作品不进来", () => {
    const merged = mergeAuthorWorks(input({ compiled: [work({ author: "jiaxuan" })], textbase: [] }));
    expect(merged.dated).toHaveLength(0);
    expect(merged.unmatchedCount).toBe(0);
  });

  it("已编年按年排序", () => {
    const merged = mergeAuthorWorks(
      input({ compiled: [work({ id: "b", year: 1082 }), work({ id: "a", year: 1073 })] }),
    );
    expect(merged.dated.map((item) => item.work?.id)).toEqual(["a", "b"]);
  });

  it("作品三态拆成三栏：有年 / 只系地待年 / 未编年", () => {
    const merged = mergeAuthorWorks(
      input({
        compiled: [
          work({ id: "dated", year: 1073 }),
          placedWork({ id: "placed" }),
          unplacedWork({ id: "unplaced" }),
        ],
        textbase: [text("只存文本层")],
      }),
    );
    expect(merged.dated.map((item) => item.work?.id)).toEqual(["dated"]);
    expect(merged.placedUndated.map((item) => item.work?.id)).toEqual(["placed"]);
    // 未编年栏既有编译层没系地的作品，也有 textbase 侧未被消耗的条目
    expect(merged.undated.map((item) => item.work?.id ?? item.textbase?.text)).toEqual(["unplaced", "只存文本层"]);
  });

  it("系地但不系年的作品不计入已编年，也不丢", () => {
    const merged = mergeAuthorWorks(input({ compiled: [placedWork({ stop: "liqingzhao-kaifeng-1101" })] }));
    expect(merged.dated).toHaveLength(0);
    expect(merged.placedUndated).toHaveLength(1);
    expect(merged.placedUndated[0].work?.year).toBeUndefined();
  });
});

describe("buildAuthorPage", () => {
  it("未编年按简体词牌排序，并带上底本原字", () => {
    const page = buildAuthorPage(
      input({
        textbase: [
          { rhythmic: "鷓鴣天", text: "其一", source: "底本" },
          { rhythmic: "浣溪沙", text: "其二", source: "底本" },
        ],
      }),
      specs,
    );
    expect(page.undated.map((entry) => entry.rhythmic)).toEqual(["浣溪沙", "鹧鸪天"]);
    expect(page.undated[1].rhythmicRaw).toBe("鷓鴣天");
    // 繁简字形相同的词牌不重复注「底本作」
    expect(page.undated[0].rhythmicRaw).toBeUndefined();
  });

  it("只系地待年的作品进中栏，标 yearUnknown（「年期不详」）", () => {
    const page = buildAuthorPage(input({ compiled: [placedWork()] }), specs);
    expect(page.dated).toHaveLength(0);
    expect(page.placedUndated).toHaveLength(1);
    expect(page.placedUndated[0].year).toBeUndefined();
    expect(page.placedUndated[0].yearUnknown).toBe(true);
  });

  it("编译层没系地的作品落在未编年栏，底本原字取自 textbase 侧", () => {
    const page = buildAuthorPage(
      input({
        compiled: [unplacedWork({ id: "nc-1", rhythmic: "鹧鸪天", text: "同文" })],
        textbase: [text("同文")],
      }),
      specs,
    );
    expect(page.dated).toHaveLength(0);
    expect(page.placedUndated).toHaveLength(0);
    expect(page.undated).toHaveLength(1);
    expect(page.undated[0].rhythmic).toBe("鹧鸪天");
    expect(page.undated[0].rhythmicRaw).toBe("鷓鴣天");
  });

  it("三栏各自按口径排序：已编年按年、中栏与未编年按词牌", () => {
    const page = buildAuthorPage(
      input({
        compiled: [
          work({ id: "late", year: 1085, rhythmic: "浣溪沙" }),
          work({ id: "early", year: 1073, rhythmic: "鹧鸪天" }),
          placedWork({ id: "placed-b", stop: "s1", rhythmic: "浣溪沙" }),
          placedWork({ id: "placed-a", stop: "s2", rhythmic: "蝶恋花" }),
        ],
      }),
      specs,
    );
    expect(page.dated.map((entry) => entry.year)).toEqual([1073, 1085]);
    expect(page.placedUndated.map((entry) => entry.rhythmic)).toEqual(["蝶恋花", "浣溪沙"]);
  });
});

describe("buildRhythmicPage", () => {
  const jiaxuan = input({
    profile: { id: "jiaxuan", name: "辛弃疾" },
    textbase: [text("甲"), text("乙")],
  });
  const sushi = input({ textbase: [text("丙")] });

  it("跨作者分组，按收录数降序，按简体词牌过滤", () => {
    const page = buildRhythmicPage(specs[1], pagesOf(sushi, jiaxuan));
    expect(page.name).toBe("鹧鸪天");
    expect(page.rawSpellings).toEqual(["鷓鴣天"]);
    expect(page.count).toBe(3);
    expect(page.groups.map((group) => group.authorName)).toEqual(["辛弃疾", "苏轼"]);
    expect(page.groups[0].entries).toHaveLength(2);
  });

  it("只收该词牌：别的词牌不进组", () => {
    const only = input({ textbase: [{ rhythmic: "浣溪沙", text: "丁", source: "底本" }] });
    expect(buildRhythmicPage(specs[1], pagesOf(only)).groups).toHaveLength(0);
  });

  it("变体写法并进同一个词牌页：浣溪紗 与 浣溪沙 同组", () => {
    const mixed = input({
      textbase: [
        { rhythmic: "浣溪沙", text: "其一", source: "底本" },
        { rhythmic: "浣溪紗", text: "其二", source: "底本" },
      ],
    });
    const page = buildRhythmicPage(specs[0], pagesOf(mixed));
    expect(page.groups[0].entries.map((entry) => entry.text)).toEqual(["其一", "其二"]);
    expect(page.groups[0].entries.map((entry) => entry.rhythmicRaw)).toEqual([undefined, "浣溪紗"]);
    expect(page.rawSpellings).toEqual(["浣溪紗"]);
  });

  it("已编年在前、只系地待年居中、未编年随后", () => {
    const page = buildRhythmicPage(
      specs[0],
      pagesOf(
        input({
          compiled: [
            work({ id: "w1", year: 1078, text: "已编" }),
            placedWork({ id: "w2", stop: "s1", text: "待年" }),
          ],
          textbase: [{ rhythmic: "浣溪沙", text: "未编", source: "底本" }],
        }),
      ),
    );
    expect(page.groups[0].entries.map((entry) => [entry.text, entry.year])).toEqual([
      ["已编", 1078],
      ["待年", undefined],
      ["未编", undefined],
    ]);
  });
});

describe("buildPoetIndex", () => {
  it("有编年数据的家在前并按已编年数降序，其余按 id 字母序", () => {
    const rows = buildPoetIndex([
      pagesOf(input({ profile: { id: "chenyuyi", name: "陈与义" }, textbase: [{ rhythmic: "浣溪沙", text: "甲", source: "底本" }] }))[0],
      pagesOf(input({ compiled: [work({ id: "a-1" })] }))[0],
      pagesOf(
        input({
          compiled: [work({ id: "b-1", author: "aaa" }), work({ id: "b-2", author: "aaa", stop: "sushi-huangzhou-1080", year: 1080 })],
          profile: { id: "aaa", name: "甲" },
        }),
      )[0],
      pagesOf(input({ profile: { id: "aak", name: "乙" }, textbase: [{ rhythmic: "浣溪沙", text: "乙", source: "底本" }] }))[0],
    ]);
    expect(rows.map((row) => row.id)).toEqual(["aaa", "sushi", "aak", "chenyuyi"]);
    expect(rows[0].datedCount).toBe(2);
    expect(rows[1].datedCount).toBe(1);
    // 只有文本层的两家按 id 排，计数留在未编年栏
    expect(rows[2].undatedCount).toBe(1);
  });

  it("只系地待年的家按「未编年」分组，但计数单列", () => {
    const [row] = buildPoetIndex([pagesOf(input({ compiled: [placedWork()] }))[0]]);
    expect(row.datedCount).toBe(0);
    expect(row.placedUndatedCount).toBe(1);
  });
});
