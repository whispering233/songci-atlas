import { describe, expect, it } from "vitest";
import { eraOf, ganzhiOf, suggestYears } from "@songci/shared/lib/era";

describe("干支与年号（era）", () => {
  it("六十甲子：公元 4 年为甲子", () => {
    expect(ganzhiOf(1084)).toBe("甲子");
    expect(ganzhiOf(1186)).toBe("丙午");
    expect(ganzhiOf(1176)).toBe("丙申");
    expect(ganzhiOf(1191)).toBe("辛亥");
  });

  it("年号区间：首年、末年与交界", () => {
    expect(eraOf(960)?.name).toBe("建隆");
    expect(eraOf(1101)?.name).toBe("建中靖国");
    expect(eraOf(1176)?.name).toBe("淳熙");
    expect(eraOf(1207)?.name).toBe("开禧");
    expect(eraOf(1279)?.name).toBe("祥兴");
  });

  it("年号 + 干支：淳熙丙申 → 1176", () => {
    expect(suggestYears("淳熙丙申至日余過維揚夜雪初霽", 1155, 1221)).toEqual([
      { year: 1176, label: "淳熙丙申" },
    ]);
  });

  it("仅干支：限定作者生卒年", () => {
    expect(suggestYears("丙午人日予客長沙", 1155, 1221).map((hint) => hint.year)).toEqual([1186]);
  });

  it("繁体年号也能识别：紹熙辛亥 → 1191", () => {
    expect(suggestYears("紹熙辛亥除夕", 1155, 1221).map((hint) => hint.year)).toEqual([1191]);
  });

  it("异体年号也能归一：寶慶丙戌 → 1226，熈寧戊申 → 1068", () => {
    expect(suggestYears("寶慶丙戌", 1155, 1245).map((hint) => hint.year)).toEqual([1226]);
    expect(suggestYears("熈寧戊申", 1037, 1101).map((hint) => hint.year)).toEqual([1068]);
  });

  it("没有干支时不产生候选", () => {
    expect(suggestYears("中秋作夲名小秦王入腔即陽關曲", 1037, 1101)).toEqual([]);
  });
});
