import { describe, expect, it } from "vitest";
import { splitQuatrains } from "@/shared/lib/text";

// 四库本正文无标点，只有全角空格分阕（data/compiled/works.json 20 首实测）
describe("splitQuatrains", () => {
  it("按全角空格切上下阕", () => {
    expect(splitQuatrains("一葉舟輕雙槳鴻驚\u3000重重似畫曲曲如屏")).toEqual(["一葉舟輕雙槳鴻驚", "重重似畫曲曲如屏"]);
  });

  it("没有分隔符时整首一段", () => {
    expect(splitQuatrains("大江東去")).toEqual(["大江東去"]);
  });

  it("连续或首尾分隔符不产生空段", () => {
    expect(splitQuatrains("\u3000上半\u3000\u3000下半\u3000")).toEqual(["上半", "下半"]);
    expect(splitQuatrains("")).toEqual([]);
  });

  it("顺带去掉半角空格", () => {
    expect(splitQuatrains(" 上半 \u3000 下半 ")).toEqual(["上半", "下半"]);
  });
});
