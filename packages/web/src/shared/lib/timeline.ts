import { isStopVisible, type AtlasState } from "@/shared/lib/url";
import { yearRange } from "@songci/shared/lib/format";
import type { Dataset, Place, Stop, StopKind, Work } from "@songci/shared/types/data";

/** 站点 + 其地名解析结果，地图层只认这个结构 */
export interface PlotStop extends Stop {
  lon: number;
  lat: number;
  song: string;
  works: Work[];
}

/** 一地一标记（D15）：同一地名下的可见站点合并成一个点，聚合只在视图层做一次 */
export interface PlaceCluster {
  /** places.id，也是点击后写进 URL 的 ?place= */
  place: string;
  song: string;
  lon: number;
  lat: number;
  /** 聚合内 kind 多值时取优先级最高者：贬所 > 任所 > 居所 > 游历 > 途经（20-map.md §4） */
  kind: StopKind;
  /** 聚合内的可见站点，按起始年排序 */
  stops: PlotStop[];
  /** 此地当前可见的作者（N 人） */
  authors: string[];
  /** 此地当前可见的作品（M 首）；无作品的空站也算一站，只是记 0 */
  works: Work[];
}

/** 地图层的全部输入：站点、聚合标记、轨迹与时间轴计数 */
export interface MapView {
  stops: PlotStop[];
  clusters: PlaceCluster[];
  /** 折线只属于单人：跨作者视图恒为空数组（20-map.md §5、D14） */
  trajectory: PlotStop[];
  /** 当前视图的站点数，跨作者时是全局可见站点数 */
  stopCount: number;
  /** 当前视图的作品数 */
  workCount: number;
}

/** 标记样式与聚合取值的优先级（D15） */
const KIND_PRIORITY: StopKind[] = ["贬所", "任所", "居所", "游历", "途经"];

const kindRank = (kind: StopKind) => {
  const index = KIND_PRIORITY.indexOf(kind);
  return index === -1 ? KIND_PRIORITY.length : index;
};

const byId = (places: Place[]) => new Map(places.map((place) => [place.id, place]));

/** 作品按站点分组；其中一条作品属于哪个站点由校验保证（validate.ts §作品） */
function worksByStop(dataset: Dataset): Map<string, Work[]> {
  const grouped = new Map<string, Work[]>();
  for (const work of dataset.works) {
    if (!work.stop) continue;
    const list = grouped.get(work.stop) ?? [];
    list.push(work);
    grouped.set(work.stop, list);
  }
  return grouped;
}

/** 取某一作者在当前粒度下可见的站点，按起始年排序（轨迹连线据此推进） */
export function plotStops(dataset: Dataset, authorId: string, state: AtlasState): PlotStop[] {
  return visiblePlots(dataset, state, authorId);
}

/** 取全部作者在当前粒度下可见的站点（D14：无 ?author= 时的默认主体） */
export function plotAllStops(dataset: Dataset, state: AtlasState): PlotStop[] {
  return visiblePlots(dataset, state, undefined);
}

function visiblePlots(dataset: Dataset, state: AtlasState, authorId: string | undefined): PlotStop[] {
  const places = byId(dataset.places);
  const works = worksByStop(dataset);

  const plots: PlotStop[] = [];
  for (const stop of dataset.stops) {
    if (authorId !== undefined && stop.author !== authorId) continue;
    if (!isStopVisible(stop, state)) continue;
    const place = places.get(stop.place);
    // 地名缺失的站点直接丢弃：宁可少画，不画到 (0,0) 这种错位坐标上
    if (!place) continue;
    plots.push({ ...stop, lon: place.lon, lat: place.lat, song: place.song, works: works.get(stop.id) ?? [] });
  }
  return plots.sort((a, b) => a.from - b.from || a.to - b.to);
}

/**
 * 按地名聚合可见站点（D15）。
 * 三人同地只出一个标记：`authors` 是 N 人，`works` 是 M 首，`kind` 取优先级最高者。
 */
export function aggregateByPlace(plots: PlotStop[], state: AtlasState): PlaceCluster[] {
  const clusters = new Map<string, PlaceCluster>();
  for (const plot of plots) {
    const cluster: PlaceCluster = clusters.get(plot.place) ?? {
      place: plot.place,
      song: plot.song,
      lon: plot.lon,
      lat: plot.lat,
      kind: plot.kind,
      stops: [],
      authors: [],
      works: [],
    };
    cluster.stops.push(plot);
    if (!cluster.authors.includes(plot.author)) cluster.authors.push(plot.author);
    for (const work of plot.works) if (isWorkVisible(work, state)) cluster.works.push(work);
    if (kindRank(plot.kind) < kindRank(cluster.kind)) cluster.kind = plot.kind;
    clusters.set(plot.place, cluster);
  }
  // 作者多、作品多的地名排前面：注记避让按这个次序占位
  return [...clusters.values()].sort(
    (a, b) => b.authors.length - a.authors.length || b.works.length - a.works.length || a.song.localeCompare(b.song),
  );
}

/** 地图层的一次性投影：站点、聚合、轨迹与计数同源，跨作者时 trajectory 为空 */export function buildMapView(dataset: Dataset, authorId: string | undefined, state: AtlasState): MapView {
  const stops = authorId ? plotStops(dataset, authorId, state) : plotAllStops(dataset, state);
  return {
    stops,
    clusters: aggregateByPlace(stops, state),
    // 折线只属于单人：跨作者视图传空数组，MapCanvas 因此不建折线（20-map.md §5）
    trajectory: authorId ? stops : [],
    stopCount: stops.length,
    workCount: countVisibleWorks(stops, state),
  };
}

/** 作品在这一粒度下是否计入「当前视图」：全宋全计；年 / 十年按编年落点（url-protocol.md §1） */
export function isWorkVisible(work: Work, state: AtlasState): boolean {
  if (state.granularity === "all") return true;
  // 未定年的作品落不到具体年段上（schema §5 作品三态）
  if (work.year === undefined) return false;
  if (state.granularity === "year") return work.year === state.year;
  const decadeStart = Math.floor(state.year / 10) * 10;
  return decadeStart <= work.year && work.year <= decadeStart + 9;
}

export const countVisibleWorks = (stops: PlotStop[], state: AtlasState) =>
  stops.reduce((sum, stop) => sum + stop.works.filter((work) => isWorkVisible(work, state)).length, 0);

/** 地名反查面板的一组：一位作者在其地的可见作品 */
export interface PlaceAuthorGroup {
  author: string;
  works: Work[];
}

/** 地名反查面板的数据：按作者分组（D15），分组次序按 authors 表，链接与列表位置才稳定 */
export function placeWorkGroups(dataset: Dataset, placeId: string, state: AtlasState): PlaceAuthorGroup[] {
  // 分组以「当前视图在此地有站的作者」为准：无作品的空站也占一行，只是列不出作品
  const plots = visiblePlots(dataset, state, undefined).filter((stop) => stop.place === placeId);
  const byAuthor = new Map<string, Work[]>();
  for (const plot of plots) {
    const list = byAuthor.get(plot.author) ?? [];
    for (const work of plot.works) if (isWorkVisible(work, state)) list.push(work);
    byAuthor.set(plot.author, list);
  }
  return dataset.authors
    .filter((author) => byAuthor.has(author.id))
    .map((author) => ({
      author: author.id,
      works: (byAuthor.get(author.id) ?? []).sort((a, b) => (a.year ?? 0) - (b.year ?? 0)),
    }));
}

/** 时间轴标注：按当前粒度取该站点的年份显示形式 */
export function stopYearLabel(stop: Stop, state: AtlasState): string {
  if (stop.precision === "uncertain") return "约";
  if (state.granularity === "all") return String(stop.from);
  return yearRange(stop.from, stop.to);
}

/** 聚合标记的年份标注：一站就照旧，多站取可见站点的年份跨度 */
export function clusterYearLabel(cluster: PlaceCluster, state: AtlasState): string {
  if (cluster.stops.length === 1) return stopYearLabel(cluster.stops[0], state);
  const from = Math.min(...cluster.stops.map((stop) => stop.from));
  const to = Math.max(...cluster.stops.map((stop) => stop.to));
  return yearRange(from, to);
}

/**
 * 作者模式的时间轴区间：出生年 → 卒年；缺项用其站点序列的首尾兜底（李清照、姜夔无卒年）。
 * 显式 `?span=` 优先于它（url-protocol.md §3：span 只约束滑杆范围，不改 year）。
 */
export function authorSpan(
  author: { birth?: number; death?: number },
  stops: PlotStop[],
): { from: number; to: number } | undefined {
  const from = author.birth ?? stops[0]?.from;
  const to = author.death ?? stops[stops.length - 1]?.to;
  if (from === undefined || to === undefined) return undefined;
  return from <= to ? { from, to } : { from: to, to: from };
}
