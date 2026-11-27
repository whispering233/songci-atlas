import type { Stop } from "@/shared/types/data";

export type Granularity = "year" | "decade" | "all";

export interface AtlasState {
  year: number;
  granularity: Granularity;
  author?: string;
  place?: string;
  stop?: number;
}

/** 首屏默认年：苏轼黄州段（数据密度峰值），待全量数据后再按站点数排序选 */
export const DEFAULT_YEAR = 1082;
/** 首屏默认粒度取「全宋」：稀疏数据下按年切片只剩一个点，看不到轨迹 */
export const DEFAULT_GRANULARITY: Granularity = "all";
export const YEAR_MIN = 960;
export const YEAR_MAX = 1279;
const GRANULARITIES: Granularity[] = ["year", "decade", "all"];

const clampYear = (value: number) => Math.min(YEAR_MAX, Math.max(YEAR_MIN, Math.round(value)));

/** 解析查询串。任何非法值都降级到默认，不抛异常、不白屏（api/url-protocol.md §3） */
export function parseState(search: string): AtlasState {
  const params = new URLSearchParams(search);
  const rawYear = Number(params.get("year"));
  const year = Number.isFinite(rawYear) && params.has("year") ? clampYear(rawYear) : DEFAULT_YEAR;

  const rawGrain = params.get("granularity");
  const granularity = GRANULARITIES.includes(rawGrain as Granularity) ? (rawGrain as Granularity) : DEFAULT_GRANULARITY;

  const author = params.get("author")?.trim() || undefined;
  const place = params.get("place")?.trim() || undefined;
  const rawStop = Number(params.get("stop"));

  const state: AtlasState = { year, granularity };
  if (author) state.author = author;
  // author 与 place 同时出现时 author 优先（url-protocol.md §2），place 留给界面做提示
  if (place) state.place = place;
  if (author && Number.isInteger(rawStop) && rawStop >= 1) state.stop = rawStop;
  return state;
}

/** 序列化：只写非默认值，保持链接短；顺序固定 year → granularity → author → place → stop */
export function serializeState(state: AtlasState): string {
  const parts: string[] = [];
  if (state.year !== DEFAULT_YEAR) parts.push(`year=${state.year}`);
  if (state.granularity !== DEFAULT_GRANULARITY) parts.push(`granularity=${state.granularity}`);
  if (state.author) parts.push(`author=${state.author}`);
  if (state.place) parts.push(`place=${state.place}`);
  if (state.author && state.stop) parts.push(`stop=${state.stop}`);
  return parts.length === 0 ? "" : `?${parts.join("&")}`;
}

/** 该站点在这一时间粒度下是否可见；uncertain 的站点不在"年"粒度出现（db/schema.md §5） */
export function isStopVisible(stop: Stop, state: AtlasState): boolean {
  if (state.granularity === "all") return true;
  if (state.granularity === "year") {
    return stop.precision !== "uncertain" && stop.from <= state.year && state.year <= stop.to;
  }
  const decadeStart = Math.floor(state.year / 10) * 10;
  return stop.from <= decadeStart + 9 && stop.to >= decadeStart;
}
