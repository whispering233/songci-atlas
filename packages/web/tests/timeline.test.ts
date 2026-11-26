import { describe, expect, it } from "vitest";
import { countWorks, plotStops } from "@/shared/lib/timeline";
import type { Dataset } from "@/shared/types/data";

const dataset: Dataset = {
  authors: [{ id: "sushi", name: "苏轼", source: ["《宋史》卷三三八"] }],
  places: [
    { id: "mizhou", song: "密州", modern: "山东诸城", lon: 119.4, lat: 35.99, coord_source: ["GeoNames"], source: ["《宋史·地理志》"] },
    { id: "huangzhou", song: "黄州", modern: "湖北黄冈", lon: 114.87, lat: 30.45, coord_source: ["GeoNames"], source: ["《宋史·地理志》"] },
  ],
  stops: [
    { id: "s-huangzhou", author: "sushi", place: "huangzhou", from: 1080, to: 1084, precision: "year", kind: "贬所", source: ["《续资治通鉴长编》"] },
    { id: "s-mizhou", author: "sushi", place: "mizhou", from: 1074, to: 1076, precision: "year", kind: "任所", source: ["《宋史》卷三三八"] },
    { id: "s-ghost", author: "sushi", place: "nowhere", from: 1070, to: 1071, precision: "year", kind: "途经", source: ["《苏轼诗集》"] },
    { id: "s-other", author: "other", place: "mizhou", from: 1080, to: 1080, precision: "year", kind: "游历", source: ["《宋史》"] },
  ],
  works: [
    { id: "w1", author: "sushi", stop: "s-huangzhou", rhythmic: "念奴娇", text: "大江东去", precision: "year", source: ["《东坡乐府》"] },
    { id: "w2", author: "sushi", stop: "s-mizhou", rhythmic: "江城子", text: "十年生死两茫茫", precision: "year", source: ["《东坡乐府》"] },
    { id: "w3", author: "other", stop: "s-mizhou", rhythmic: "水调歌头", text: "明月几时有", precision: "year", source: ["《乐全集》"] },
  ],
};

describe("站点投影", () => {
  it("只取该作者、该粒度可见的站点，按起始年排序，带上坐标与作品", () => {
    const stops = plotStops(dataset, "sushi", { year: 1082, granularity: "all" });
    expect(stops.map((item) => item.id)).toEqual(["s-mizhou", "s-huangzhou"]);
    expect(stops[0]).toMatchObject({ lon: 119.4, lat: 35.99, song: "密州" });
    expect(countWorks(stops)).toBe(2);
  });

  it("地名缺失的站点被丢弃（不画到错误坐标上）", () => {
    const stops = plotStops(dataset, "sushi", { year: 1082, granularity: "all" });
    expect(stops.some((item) => item.id === "s-ghost")).toBe(false);
  });

  it("年粒度过滤掉区间外的站点", () => {
    expect(plotStops(dataset, "sushi", { year: 1082, granularity: "year" }).map((s) => s.id)).toEqual(["s-huangzhou"]);
  });
});
