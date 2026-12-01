import { YEAR_MAX, YEAR_MIN, type Stop } from "@songci/shared/types/data";

export type Granularity = "year" | "decade" | "all";

export interface AtlasState {
  year: number;
  granularity: Granularity;
  author?: string;
  place?: string;
  stop?: number;
  /** 时间轴可见区间（url-protocol.md §1），只约束滑杆范围，不改 year */
  span?: { from: number; to: number };
}

// 首屏默认年：苏轼黄州段（元丰五年，赤壁怀古那组），作为叙事起点。
// 默认粒度是「全宋」，首屏本来就不会空，这个年份只决定滑杆初始位置与年视图的落点。
export const DEFAULT_YEAR = 1082;
/** 首屏默认粒度取「全宋」：稀疏数据下按年切片只剩一个点，看不到轨迹 */
export const DEFAULT_GRANULARITY: Granularity = "all";
// 数据覆盖区间只在数据层定义（packages/shared/src/types/data.ts），这里转发给站点内部用
export { YEAR_MAX, YEAR_MIN };
const GRANULARITIES: Granularity[] = ["year", "decade", "all"];

const clampYear = (value: number) => Math.min(YEAR_MAX, Math.max(YEAR_MIN, Math.round(value)));

/** `span=from-to`：两端夹到 960–1279；格式错或倒序时整条忽略（url-protocol.md §3） */
function parseSpan(raw: string | null): { from: number; to: number } | undefined {
  if (!raw) return undefined;
  const [rawFrom, rawTo] = raw.split("-").map((part) => Number(part.trim()));
  if (!Number.isInteger(rawFrom) || !Number.isInteger(rawTo)) return undefined;
  const from = clampYear(rawFrom);
  const to = clampYear(rawTo);
  return from <= to ? { from, to } : undefined;
}

/**
 * 解析查询串并给出降级提示。任何非法值都降级到默认，不抛异常、不白屏（api/url-protocol.md §3）；
 * 提示是语法层的（越界 / 非数字 / author 与 place 互斥），语义层的（站点越界、年份超出作者生卒年）
 * 需要数据集，由 App 追加。
 */
export function readState(search: string): { state: AtlasState; notices: string[] } {
  const params = new URLSearchParams(search);
  const notices: string[] = [];

  const rawYearText = params.get("year");
  const hasYear = rawYearText !== null && rawYearText.trim() !== "";
  const rawYear = Number(rawYearText);
  // 非数字按「未写 year」处理：既不夹取，也不把粒度提升为 year（url-protocol.md §3）
  const validYear = hasYear && Number.isFinite(rawYear);
  let year = DEFAULT_YEAR;
  if (validYear) {
    year = clampYear(rawYear);
    if (year !== Math.round(rawYear)) notices.push(`年份 ${rawYearText ?? ""} 超出 ${YEAR_MIN}–${YEAR_MAX}，已按边界处理`);
  } else if (hasYear) {
    notices.push(`年份「${rawYearText ?? ""}」不是数字，已忽略`);
  }

  const rawGrain = params.get("granularity");
  let granularity: Granularity = DEFAULT_GRANULARITY;
  if (GRANULARITIES.includes(rawGrain as Granularity)) granularity = rawGrain as Granularity;
  // URL 明确给了有效 year 就按年看；没给或非法才用默认的「全宋」（url-protocol.md §3）
  else if (validYear) granularity = "year";

  const author = params.get("author")?.trim() || undefined;
  const place = params.get("place")?.trim() || undefined;
  const rawStop = Number(params.get("stop"));
  const span = parseSpan(params.get("span"));

  const state: AtlasState = { year, granularity };
  if (author) state.author = author;
  // author 与 place 同时出现时 author 优先（url-protocol.md §2），place 留给界面做提示
  if (place) state.place = place;
  if (author && Number.isInteger(rawStop) && rawStop >= 1) state.stop = rawStop;
  if (span) state.span = span;

  if (author && place) notices.push("地名筛选未生效：作者模式优先");
  if (!author && params.has("stop")) notices.push("站点序号只在作者模式下生效，已忽略");
  return { state, notices };
}

/** 只取状态；提示见 readState（保持旧签名，既有调用方与测试不用改） */
export function parseState(search: string): AtlasState {
  return readState(search).state;
}

/** 序列化：只写非默认值，保持链接短；顺序固定 year → granularity → author → place → stop → span */
export function serializeState(state: AtlasState): string {
  const parts: string[] = [];
  const writesYear = state.year !== DEFAULT_YEAR;
  if (writesYear) parts.push(`year=${state.year}`);
  // 带 year 时 parse 会推成 year 粒度：这种可以省；但 all 必须显式写，否则回环会变样
  const implied = writesYear && state.granularity === "year";
  if (!implied && !(state.granularity === DEFAULT_GRANULARITY && !writesYear)) parts.push(`granularity=${state.granularity}`);
  if (state.author) parts.push(`author=${state.author}`);
  if (state.place) parts.push(`place=${state.place}`);
  if (state.author && state.stop) parts.push(`stop=${state.stop}`);
  if (state.span) parts.push(`span=${state.span.from}-${state.span.to}`);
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
