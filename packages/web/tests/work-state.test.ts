import { describe, expect, it } from "vitest";
import { workState } from "@songci/shared/lib/work-state";

describe("workState（schema §5 作品三态）", () => {
  it("无 stop 即未系地，即使带 year（非法数据按未系地处理，不猜）", () => {
    expect(workState({})).toBe("undated");
    expect(workState({ year: 1100 })).toBe("undated");
  });

  it("有 stop 无 year 是只系地待年", () => {
    expect(workState({ stop: "sushi-huangzhou-1080" })).toBe("placedUndated");
  });

  it("有 stop 有 year 是已编年", () => {
    expect(workState({ stop: "sushi-huangzhou-1080", year: 1082 })).toBe("dated");
  });

  it("三态互斥且穷尽：任意 stop × year 组合都落到某一态", () => {
    const combos = [
      { stop: undefined, year: undefined },
      { stop: undefined, year: 1100 },
      { stop: "s", year: undefined },
      { stop: "s", year: 1100 },
    ] as const;
    const states = combos.map((combo) => workState(combo));
    expect(states).toEqual(["undated", "undated", "placedUndated", "dated"]);
    expect(new Set(states).size).toBe(3);
  });
});
