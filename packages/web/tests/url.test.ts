import { describe, expect, it } from "vitest";
import { DEFAULT_YEAR, isStopVisible, parseState, readState, serializeState } from "@/shared/lib/url";
import type { Stop } from "@songci/shared/types/data";

const stop = (patch: Partial<Stop> = {}): Stop => ({
  id: "s1",
  author: "sushi",
  place: "huangzhou",
  from: 1080,
  to: 1084,
  precision: "year",
  kind: "贬所",
  source: ["《宋史》卷三三八"],
  ...patch,
});

describe("URL 协议（docs/api/url-protocol.md）", () => {
  it("空查询串给出默认状态", () => {
    expect(parseState("")).toEqual({ year: DEFAULT_YEAR, granularity: "all" });
  });

  it("年份越界被夹到 960–1279", () => {
    expect(parseState("?year=400").year).toBe(960);
    expect(parseState("?year=2000").year).toBe(1279);
    expect(parseState("?year=abc").year).toBe(DEFAULT_YEAR);
  });

  it("非法粒度回落默认，无 author 时忽略 stop", () => {
    expect(parseState("?granularity=century").granularity).toBe("all");
    expect(parseState("?stop=3").stop).toBeUndefined();
    expect(parseState("?author=sushi&stop=3").stop).toBe(3);
    expect(parseState("?author=sushi&stop=0").stop).toBeUndefined();
    // 跨作者视图不产生 ?stop（url-protocol.md §2），序列化也不得凭空补上
    expect(parseState("?year=1186&stop=3").stop).toBeUndefined();
    expect(serializeState({ year: 1082, granularity: "all", stop: 3 })).toBe("");
  });

  it("序列化只写非默认值，且可回环", () => {
    expect(serializeState({ year: DEFAULT_YEAR, granularity: "all" })).toBe("");
    const state = { year: 1082, granularity: "decade" as const, author: "sushi", stop: 2 };
    expect(serializeState(state)).toBe("?granularity=decade&author=sushi&stop=2");
    expect(parseState(serializeState(state))).toEqual(state);
  });

  it("地名反查参数按协议顺序序列化，空值不写", () => {
    expect(parseState("?place=huangzhou").place).toBe("huangzhou");
    expect(parseState("?place=").place).toBeUndefined();
    expect(serializeState({ year: DEFAULT_YEAR, granularity: "all", place: "huangzhou" })).toBe("?place=huangzhou");
    // 顺序：year → granularity → author → place → stop
    expect(serializeState({ year: 1085, granularity: "year", author: "sushi", place: "huangzhou", stop: 3 })).toBe(
      "?year=1085&author=sushi&place=huangzhou&stop=3",
    );
    // author 与 place 并存时两个都保留，优先级由界面决定
    expect(parseState("?author=sushi&place=huangzhou")).toEqual({ year: DEFAULT_YEAR, granularity: "all", author: "sushi", place: "huangzhou" });
  });

  it("URL 给了 year 就按年看，显式 granularity 优先", () => {
    expect(parseState("?year=1100").granularity).toBe("year");
    expect(parseState("?year=1100&granularity=all").granularity).toBe("all");
    expect(parseState("?year=1100&granularity=decade").granularity).toBe("decade");
    expect(parseState("?year=1100&granularity=century").granularity).toBe("year");
    expect(parseState("?granularity=decade").granularity).toBe("decade");
  });

  it("span 只收窄时间轴：越界夹取、格式错或倒序则忽略", () => {
    expect(parseState("?span=1080-1101").span).toEqual({ from: 1080, to: 1101 });
    expect(parseState("?span=abc").span).toBeUndefined();
    expect(parseState("?span=1080").span).toBeUndefined();
    expect(parseState("?span=1101-1080").span).toBeUndefined();
    expect(parseState("?span=100-2000").span).toEqual({ from: 960, to: 1279 });
    // 顺序：… → stop → span
    expect(
      serializeState({ year: 1085, granularity: "year", author: "sushi", place: "huangzhou", stop: 3, span: { from: 1080, to: 1085 } }),
    ).toBe("?year=1085&author=sushi&place=huangzhou&stop=3&span=1080-1085");
    // 带 year 时 all 必须显式写进 URL，否则 parse 会推成 year 粒度
    expect(serializeState({ year: 1085, granularity: "all", span: { from: 1080, to: 1085 } })).toBe(
      "?year=1085&granularity=all&span=1080-1085",
    );
    expect(parseState(serializeState({ year: 1085, granularity: "all", span: { from: 1080, to: 1085 } }))).toEqual({
      year: 1085,
      granularity: "all",
      span: { from: 1080, to: 1085 },
    });
  });

  it("年粒度不含 uncertain 站点，十年粒度按区间相交判定", () => {
    const uncertain = stop({ precision: "uncertain" });
    expect(isStopVisible(uncertain, { year: 1082, granularity: "year" })).toBe(false);
    expect(isStopVisible(uncertain, { year: 1082, granularity: "decade" })).toBe(true);
    expect(isStopVisible(uncertain, { year: 1082, granularity: "all" })).toBe(true);
    expect(isStopVisible(stop(), { year: 1085, granularity: "year" })).toBe(false);
    expect(isStopVisible(stop(), { year: 1085, granularity: "decade" })).toBe(true);
    expect(isStopVisible(stop(), { year: 1089, granularity: "decade" })).toBe(true);
    expect(isStopVisible(stop(), { year: 1090, granularity: "decade" })).toBe(false);
  });
});

describe("readState 的降级提示（url-protocol.md §3）", () => {
  it("无参数时不产生提示", () => {
    expect(readState("").notices).toEqual([]);
  });

  it("year 越界：夹到边界并给提示", () => {
    const { state, notices } = readState("?year=9999");
    expect(state.year).toBe(1279);
    expect(state.granularity).toBe("year");
    expect(notices).toHaveLength(1);
    expect(notices[0]).toContain("超出");
  });

  it("year 非数字：按未写 year 处理，不提升粒度", () => {
    const { state, notices } = readState("?year=abc");
    expect(state.year).toBe(DEFAULT_YEAR);
    expect(state.granularity).toBe("all");
    expect(notices).toHaveLength(1);
    expect(notices[0]).toContain("不是数字");
  });

  it("author 与 place 同时出现：提示地名未生效", () => {
    expect(readState("?author=sushi&place=huangzhou").notices).toContain("地名筛选未生效：作者模式优先");
  });

  it("跨作者视图的 stop 被忽略并提示", () => {
    const { state, notices } = readState("?stop=3");
    expect(state.stop).toBeUndefined();
    expect(notices).toHaveLength(1);
  });
});
