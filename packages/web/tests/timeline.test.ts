import { describe, expect, it } from "vitest";
import {
  aggregateByPlace,
  buildMapView,
  clusterYearLabel,
  countVisibleWorks,
  isWorkVisible,
  placeWorkGroups,
  plotAllStops,
  plotStops,
} from "@/shared/lib/timeline";
import type { Dataset } from "@songci/shared/types/data";

const dataset: Dataset = {
  authors: [
    { id: "sushi", name: "苏轼", source: ["《宋史》卷三三八"] },
    { id: "jiangkui", name: "姜夔", source: ["《宋史翼》卷二八"] },
  ],
  places: [
    { id: "mizhou", song: "密州", modern: "山东诸城", lon: 119.4, lat: 35.99, coord_source: ["GeoNames"], source: ["《宋史·地理志》"] },
    { id: "huangzhou", song: "黄州", modern: "湖北黄冈", lon: 114.87, lat: 30.45, coord_source: ["GeoNames"], source: ["《宋史·地理志》"] },
    { id: "yangzhou", song: "扬州", modern: "江苏扬州", lon: 119.42, lat: 32.39, coord_source: ["GeoNames"], source: ["《宋史·地理志》"] },
  ],
  stops: [
    { id: "s-huangzhou", author: "sushi", place: "huangzhou", from: 1080, to: 1084, precision: "year", kind: "贬所", source: ["《续资治通鉴长编》"] },
    { id: "s-mizhou", author: "sushi", place: "mizhou", from: 1074, to: 1076, precision: "year", kind: "任所", source: ["《宋史》卷三三八"] },
    { id: "s-ghost", author: "sushi", place: "nowhere", from: 1070, to: 1071, precision: "year", kind: "途经", source: ["《苏轼诗集》"] },
    { id: "k-huangzhou", author: "jiangkui", place: "huangzhou", from: 1082, to: 1082, precision: "year", kind: "途经", source: ["《白石道人歌曲》"] },
    // 空站：年段内没有任何作品，也要出现在图上
    { id: "k-yangzhou", author: "jiangkui", place: "yangzhou", from: 1082, to: 1082, precision: "year", kind: "游历", source: ["《白石道人歌曲》"] },
  ],
  works: [
    { id: "w1", author: "sushi", stop: "s-huangzhou", rhythmic: "念奴娇", text: "大江东去", year: 1082, precision: "year", evidence: "编年结论", source: ["《东坡乐府》"] },
    { id: "w2", author: "sushi", stop: "s-mizhou", rhythmic: "江城子", text: "十年生死两茫茫", precision: "uncertain", evidence: "编年结论", source: ["《东坡乐府》"] },
    { id: "w3", author: "jiangkui", stop: "k-huangzhou", rhythmic: "扬州慢", text: "淮左名都", year: 1082, precision: "year", evidence: "自证", source: ["《白石道人歌曲》"] },
  ],
};

describe("站点投影", () => {
  it("只取该作者、该粒度可见的站点，按起始年排序，带上坐标与作品", () => {
    const stops = plotStops(dataset, "sushi", { year: 1082, granularity: "all" });
    expect(stops.map((item) => item.id)).toEqual(["s-mizhou", "s-huangzhou"]);
    expect(stops[0]).toMatchObject({ lon: 119.4, lat: 35.99, song: "密州" });
    expect(countVisibleWorks(stops, { year: 1082, granularity: "all" })).toBe(2);
  });

  it("地名缺失的站点被丢弃（不画到错误坐标上）", () => {
    const stops = plotStops(dataset, "sushi", { year: 1082, granularity: "all" });
    expect(stops.some((item) => item.id === "s-ghost")).toBe(false);
  });

  it("年粒度过滤掉区间外的站点", () => {
    expect(plotStops(dataset, "sushi", { year: 1082, granularity: "year" }).map((s) => s.id)).toEqual(["s-huangzhou"]);
  });

  it("author 缺席时取全部作者的可见站点（D14：默认主体是时代，不是某个人）", () => {
    const state = { year: 1082, granularity: "year" as const };
    expect(plotAllStops(dataset, state).map((stop) => stop.id)).toEqual(["s-huangzhou", "k-huangzhou", "k-yangzhou"]);
  });
});

describe("一地聚合（D15）", () => {
  const state = { year: 1082, granularity: "year" as const };

  it("同一地名的站点合成一个标记，记下人数、作品数与优先级最高的 kind", () => {
    const [huangzhou] = aggregateByPlace(plotAllStops(dataset, state), state).filter((c) => c.place === "huangzhou");
    expect(huangzhou.stops.map((stop) => stop.id)).toEqual(["s-huangzhou", "k-huangzhou"]);
    expect(huangzhou.authors).toEqual(["sushi", "jiangkui"]);
    expect(huangzhou.works.map((work) => work.id)).toEqual(["w1", "w3"]);
    // 贬所 > 途经
    expect(huangzhou.kind).toBe("贬所");
    expect(huangzhou).toMatchObject({ song: "黄州", lon: 114.87, lat: 30.45 });
  });

  it("空站也出标记，只是作品数记 0", () => {
    const yangzhou = aggregateByPlace(plotAllStops(dataset, state), state).find((c) => c.place === "yangzhou");
    expect(yangzhou?.stops.map((stop) => stop.id)).toEqual(["k-yangzhou"]);
    expect(yangzhou?.works).toEqual([]);
    expect(yangzhou?.kind).toBe("游历");
  });

  it("聚合只做一次，不改站点数据本身", () => {
    const stops = plotAllStops(dataset, state);
    aggregateByPlace(stops, state);
    expect(stops.map((stop) => stop.id)).toEqual(["s-huangzhou", "k-huangzhou", "k-yangzhou"]);
  });

  it("聚合标记的年份标注：多站取年份跨度", () => {
    const cluster = aggregateByPlace(plotAllStops(dataset, { year: 1082, granularity: "all" }), {
      year: 1082,
      granularity: "all",
    }).find((item) => item.place === "huangzhou");
    expect(cluster && clusterYearLabel(cluster, state)).toBe("1080–1084");
  });
});

describe("地图视图（D14）", () => {
  const state = { year: 1082, granularity: "year" as const };

  it("跨作者视图不产生轨迹，只有 ?author= 才有折线", () => {
    expect(buildMapView(dataset, undefined, state).trajectory).toEqual([]);
    const single = buildMapView(dataset, "jiangkui", state);
    expect(single.trajectory.map((stop) => stop.id)).toEqual(["k-huangzhou", "k-yangzhou"]);
    expect(single.stops.map((stop) => stop.id)).toEqual(single.trajectory.map((stop) => stop.id));
  });

  it("时间轴计数是当前视图（跨作者时为全局可见站点与作品）", () => {
    const all = buildMapView(dataset, undefined, state);
    expect(all.stopCount).toBe(3);
    expect(all.workCount).toBe(2);
    const single = buildMapView(dataset, "sushi", state);
    expect(single.stopCount).toBe(1);
    expect(single.workCount).toBe(1);
  });

  it("从单人切回跨作者后轨迹清空（不留旧线）", () => {
    const single = buildMapView(dataset, "sushi", state);
    expect(single.trajectory.length).toBeGreaterThan(0);
    expect(buildMapView(dataset, undefined, state).trajectory).toEqual([]);
  });
});

describe("地名反查面板（D15）", () => {
  it("同一地的作品按作者分组列出，组序按 authors 表", () => {
    const groups = placeWorkGroups(dataset, "huangzhou", { year: 1082, granularity: "all" });
    expect(groups.map((group) => group.author)).toEqual(["sushi", "jiangkui"]);
    expect(groups.map((group) => group.works.map((work) => work.id))).toEqual([["w1"], ["w3"]]);
  });

  it("该地该年段无作品时返回空作品组（界面改报「当前共 N 站 / M 首」）", () => {
    expect(placeWorkGroups(dataset, "huangzhou", { year: 1090, granularity: "year" })).toEqual([]);
    // 该地有站但无作品：作者仍在组里，作品为空
    expect(placeWorkGroups(dataset, "yangzhou", { year: 1082, granularity: "year" })).toEqual([
      { author: "jiangkui", works: [] },
    ]);
  });
});

describe("作品可见性", () => {
  it("全宋全计；年 / 十年按编年落点；未定年只进全宋", () => {
    const [w1, w2] = dataset.works;
    expect(isWorkVisible(w1, { year: 1085, granularity: "all" })).toBe(true);
    expect(isWorkVisible(w1, { year: 1082, granularity: "year" })).toBe(true);
    expect(isWorkVisible(w1, { year: 1083, granularity: "year" })).toBe(false);
    expect(isWorkVisible(w1, { year: 1089, granularity: "decade" })).toBe(true);
    expect(isWorkVisible(w1, { year: 1090, granularity: "decade" })).toBe(false);
    expect(isWorkVisible(w2, { year: 1082, granularity: "all" })).toBe(true);
    expect(isWorkVisible(w2, { year: 1082, granularity: "year" })).toBe(false);
    expect(isWorkVisible(w2, { year: 1082, granularity: "decade" })).toBe(false);
  });
});
