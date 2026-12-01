import { describe, expect, it } from "vitest";
import { summarize, validateDataset, type Issue } from "@songci/shared/lib/validate";
import type { Dataset } from "@songci/shared/types/data";

const valid: Dataset = {
  authors: [{ id: "sushi", name: "苏轼", birth: 1037, death: 1101, source: ["《宋史》卷338"] }],
  places: [
    {
      id: "huangzhou",
      song: "黄州",
      modern: "湖北黄冈",
      lon: 114.88,
      lat: 30.45,
      admin: "州",
      coord_source: ["GeoNames"],
      source: ["《宋史·地理志》"],
    },
  ],
  stops: [
    {
      id: "sushi-huangzhou-1080",
      author: "sushi",
      place: "huangzhou",
      from: 1080,
      to: 1084,
      precision: "year",
      kind: "贬所",
      source: ["《宋史》卷338"],
    },
  ],
  works: [
    {
      id: "sushi-1082-01",
      author: "sushi",
      stop: "sushi-huangzhou-1080",
      rhythmic: "念奴娇",
      preface: "赤壁怀古",
      text: "大江东去",
      year: 1082,
      precision: "year",
      evidence: "自证",
      source: ["《东坡词》四库本 KR4j0005"],
    },
  ],
};

const clone = (): Dataset => structuredClone(valid);
const errorsOf = (ds: Dataset): Issue[] => validateDataset(ds).filter((i) => i.level === "error");
const hasError = (ds: Dataset, needle: string) =>
  errorsOf(ds).some((i) => `${i.path} ${i.message}`.includes(needle));

describe("validateDataset", () => {
  it("正样本零问题", () => {
    const issues = validateDataset(clone());
    expect(issues).toEqual([]);
    expect(summarize(issues)).toEqual({ errors: 0, warnings: 0 });
  });

  it("id 重复", () => {
    const ds = clone();
    ds.authors.push({ ...ds.authors[0]! });
    expect(hasError(ds, "id 重复")).toBe(true);
  });

  it("source 不得填数据库名", () => {
    const ds = clone();
    ds.stops[0]!.source = ["CBDB"];
    expect(hasError(ds, "不得填数据库名")).toBe(true);
  });

  it("站点引用不存在的地点", () => {
    const ds = clone();
    ds.stops[0]!.place = "nowhere";
    expect(hasError(ds, "不存在的地点")).toBe(true);
  });

  it("站点 precision 不收 month", () => {
    const ds = clone();
    (ds.stops[0] as unknown as { precision: string }).precision = "month";
    expect(hasError(ds, "站点 precision 只能取")).toBe(true);
  });

  it("站点 to 早于 from", () => {
    const ds = clone();
    ds.stops[0]!.to = 1070;
    expect(hasError(ds, "早于 from")).toBe(true);
  });

  it("作品年份落在站点区间外", () => {
    const ds = clone();
    ds.works[0]!.year = 1090;
    expect(hasError(ds, "不在所属站点区间")).toBe(true);
  });

  it("uncertain 时 year 必须留空", () => {
    const ds = clone();
    ds.works[0]!.precision = "uncertain";
    expect(hasError(ds, "必须留空")).toBe(true);
  });

  it("year 精度时 year 必填", () => {
    const ds = clone();
    delete ds.works[0]!.year;
    expect(hasError(ds, "year 必填")).toBe(true);
  });

  it("作品年份超出作者生卒年 → 警告而非错误", () => {
    const ds = clone();
    ds.authors[0]!.death = 1081;
    const issues = validateDataset(ds);
    expect(issues.filter((i) => i.level === "error")).toHaveLength(0);
    expect(issues.some((i) => i.level === "warning" && i.message.includes("生卒年"))).toBe(true);
  });

  it("地名经纬度越界", () => {
    const ds = clone();
    ds.places[0]!.lon = 300;
    expect(hasError(ds, "lon 应在")).toBe(true);
  });

  it("birth 晚于 death", () => {
    const ds = clone();
    ds.authors[0]!.birth = 1100;
    ds.authors[0]!.death = 1090;
    expect(hasError(ds, "晚于 death")).toBe(true);
  });

  it("places.road 悬空且不在基线内 → 错误", () => {
    const ds = clone();
    ds.places[0]!.road = "两浙西路";
    expect(hasError(ds, "不是已有的路级地名")).toBe(true);
  });

  it("places.road 悬空但命中基线 → 警告", () => {
    const ds = clone();
    ds.places[0]!.road = "两浙西路";
    const issues = validateDataset(ds, { danglingRoads: ["两浙西路"] });
    expect(issues.filter((i) => i.level === "error")).toHaveLength(0);
    expect(issues.some((i) => i.level === "warning" && i.message.startsWith("基线内缺项"))).toBe(true);
  });

  it("同作者同地年段重叠 → 错误", () => {
    const ds = clone();
    ds.stops.push({ ...ds.stops[0]!, id: "sushi-huangzhou-1083", from: 1083, to: 1086 });
    expect(hasError(ds, "重叠")).toBe(true);
    expect(hasError(ds, "sushi-huangzhou-1080")).toBe(true);
    expect(hasError(ds, "sushi-huangzhou-1083")).toBe(true);
  });

  it("同地去而复返但年段不重叠 → 通过", () => {
    const ds = clone();
    ds.stops.push({ ...ds.stops[0]!, id: "sushi-huangzhou-1089", from: 1089, to: 1091 });
    expect(validateDataset(ds)).toEqual([]);
  });

  it("未系地但 precision=year → 错误；三态齐备则通过", () => {
    const ds = clone();
    delete ds.works[0]!.stop;
    delete ds.works[0]!.year;
    expect(hasError(ds, "precision 必须为 uncertain")).toBe(true);

    const ok = clone();
    delete ok.works[0]!.stop;
    delete ok.works[0]!.year;
    ok.works[0]!.precision = "uncertain";
    expect(validateDataset(ok)).toEqual([]);
  });

  it("未系地却有 year → 错误", () => {
    const ds = clone();
    delete ds.works[0]!.stop;
    ds.works[0]!.precision = "uncertain";
    expect(hasError(ds, "未系地不存在精确年份")).toBe(true);
  });

  it("reviewed 非布尔 → 错误", () => {
    const ds = clone();
    (ds.works[0] as unknown as { reviewed: string }).reviewed = "yes";
    expect(hasError(ds, "reviewed 若存在必须为布尔值")).toBe(true);
  });

  it("缺 evidence → 错误", () => {
    const ds = clone();
    delete (ds.works[0] as unknown as { evidence?: string }).evidence;
    const errors = errorsOf(ds);
    expect(errors).toHaveLength(1);
    expect(hasError(ds, "evidence 必填")).toBe(true);
  });

  it("evidence=未编年却带 year → 错误；系地待年（无 year）仍通过", () => {
    const ds = clone();
    ds.works[0]!.evidence = "未编年";
    const errors = errorsOf(ds);
    expect(errors).toHaveLength(1);
    expect(hasError(ds, "evidence=未编年 时 year 必须留空")).toBe(true);

    const placed = clone();
    placed.works[0]!.evidence = "未编年";
    delete placed.works[0]!.year;
    placed.works[0]!.precision = "uncertain";
    expect(validateDataset(placed)).toEqual([]);
  });

  it("evidence=存疑或组词但无 note → 错误", () => {
    for (const evidence of ["存疑", "组词"] as const) {
      const ds = clone();
      ds.works[0]!.evidence = evidence;
      const errors = errorsOf(ds);
      expect(errors).toHaveLength(1);
      expect(hasError(ds, `evidence=${evidence} 时 note 必填`)).toBe(true);
    }
  });

  it("基线项已失效（路已补齐）→ 警告", () => {
    const ds = clone();
    ds.places.push({
      id: "liangxilu",
      song: "两浙西路",
      modern: "浙江杭州",
      lon: 120.15,
      lat: 30.27,
      admin: "路",
      coord_source: ["GeoNames CN"],
      source: ["《宋史》卷88 地理志四"],
    });
    ds.places[0]!.road = "两浙西路";
    const issues = validateDataset(ds, { danglingRoads: ["两浙西路"] });
    expect(issues.filter((i) => i.level === "error")).toHaveLength(0);
    expect(issues.some((i) => i.level === "warning" && i.message.includes("基线项已失效"))).toBe(true);
  });
});
