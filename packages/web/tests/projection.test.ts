import { describe, expect, it } from "vitest";
import { LAT_MAX, LAT_MIN, LON_MAX, LON_MIN } from "@/features/map/projection";
import { BBOX } from "../scripts/bake/grid";

// 客户端投影常量与烘焙脚本必须逐字一致，否则栅格与矢量错位
describe("底图投影与烘焙网格一致", () => {
  it("四个边界值与 scripts/bake/grid.ts 的 BBOX 相同", () => {
    const [lonMin, latMin, lonMax, latMax] = BBOX;
    expect([LON_MIN, LAT_MIN, LON_MAX, LAT_MAX]).toEqual([lonMin, latMin, lonMax, latMax]);
  });

  it("覆盖宋境主体（经纬度落在合理范围）", () => {
    expect(LON_MIN).toBeCloseTo(84.375, 3);
    expect(LON_MAX).toBeCloseTo(140.625, 3);
    expect(LAT_MIN).toBeLessThan(20);
    expect(LAT_MAX).toBeGreaterThan(42);
  });
});
