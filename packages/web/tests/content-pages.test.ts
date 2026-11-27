import { describe, expect, it } from "vitest";
import {
  buildAuthorPage,
  buildRhythmicPage,
  mergeAuthorWorks,
  type AuthorInput,
  type RhythmicSpec,
  type TextbaseWork,
} from "@/shared/lib/content-pages";
import type { Work } from "@/shared/types/data";

// 本卡临时合并口径（docs/design/30-content-pages.md §2.1 / T9 再定稿）
const specs: RhythmicSpec[] = [
  { slug: "huan-xi-sha", name: "浣溪沙", raw: "浣溪沙" },
  { slug: "zhe-gu-tian", name: "鹧鸪天", raw: "鷓鴣天" },
];

const text = (body: string): TextbaseWork => ({ rhythmic: "鷓鴣天", text: body, source: "《東坡詞》四庫本 KR4j0005 卷1" });

const work = (patch: Partial<Work> = {}): Work => ({
  id: "sushi-1073-01",
  author: "sushi",
  rhythmic: "浣溪沙",
  text: "一葉舟輕",
  precision: "year",
  source: ["《東坡詞》四庫本 KR4j0005 卷1"],
  ...patch,
});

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
    expect(merged.dated[0].source?.text).toBe("同文");
    expect(merged.undated.map((item) => item.text)).toEqual(["另文"]);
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
    expect(merged.dated[0].source).toBeUndefined();
    expect(merged.unmatchedCount).toBe(1);
    expect(merged.undated).toHaveLength(1);
  });

  it("只合并同一作者：别的作者的 compiled 作品不进来", () => {
    const merged = mergeAuthorWorks(input({ compiled: [work({ author: "jiaxuan" })], textbase: [] }));
    expect(merged.dated).toHaveLength(0);
    expect(merged.unmatchedCount).toBe(0);
  });

  it("已编年按年排序，缺年排在最后", () => {
    const merged = mergeAuthorWorks(
      input({
        compiled: [
          work({ id: "b", year: 1082 }),
          work({ id: "a", year: 1073 }),
          work({ id: "c", precision: "uncertain" }),
        ],
      }),
    );
    expect(merged.dated.map((item) => item.work.id)).toEqual(["a", "b", "c"]);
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

  it("已编年缺年时标 yearUnknown", () => {
    const page = buildAuthorPage(input({ compiled: [work({ precision: "uncertain" })] }), specs);
    expect(page.dated[0].year).toBeUndefined();
    expect(page.dated[0].yearUnknown).toBe(true);
  });
});

describe("buildRhythmicPage", () => {
  const jiaxuan = input({
    profile: { id: "jiaxuan", name: "辛弃疾" },
    textbase: [text("甲"), text("乙")],
  });
  const sushi = input({ textbase: [text("丙")] });

  it("跨作者分组，按收录数降序，按简体词牌过滤", () => {
    const page = buildRhythmicPage(specs[1], [sushi, jiaxuan]);
    expect(page.name).toBe("鹧鸪天");
    expect(page.rhythmicRaw).toBe("鷓鴣天");
    expect(page.groups.map((group) => group.authorName)).toEqual(["辛弃疾", "苏轼"]);
    expect(page.groups[0].entries).toHaveLength(2);
  });

  it("只收该词牌：别的词牌不进组", () => {
    const page = buildRhythmicPage(specs[1], [input({ textbase: [{ rhythmic: "浣溪沙", text: "丁", source: "底本" }] })]);
    expect(page.groups).toHaveLength(0);
  });

  it("已编年在前、未编年随后", () => {
    const page = buildRhythmicPage(
      specs[0],
      [
        input({
          compiled: [work({ id: "w1", year: 1078, text: "已编" })],
          textbase: [{ rhythmic: "浣溪沙", text: "未编", source: "底本" }],
        }),
      ],
    );
    expect(page.groups[0].entries.map((entry) => entry.year)).toEqual([1078, undefined]);
  });
});
