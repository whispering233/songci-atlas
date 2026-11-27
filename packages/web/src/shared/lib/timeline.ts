import { isStopVisible, type AtlasState } from "@/shared/lib/url";
import type { Dataset, Place, Stop, Work } from "@/shared/types/data";

/** 站点 + 其地名解析结果，地图层只认这个结构 */
export interface PlotStop extends Stop {
  lon: number;
  lat: number;
  song: string;
  works: Work[];
}

const byId = (places: Place[]) => new Map(places.map((place) => [place.id, place]));

/** 取某作者在当前时间粒度下可见的站点，按起始年排序（轨迹连线据此推进） */
export function plotStops(dataset: Dataset, authorId: string, state: AtlasState): PlotStop[] {
  const places = byId(dataset.places);
  const worksByStop = new Map<string, Work[]>();
  for (const work of dataset.works) {
    if (work.author !== authorId || !work.stop) continue;
    const list = worksByStop.get(work.stop) ?? [];
    list.push(work);
    worksByStop.set(work.stop, list);
  }

  const plots: PlotStop[] = [];
  for (const stop of dataset.stops) {
    if (stop.author !== authorId || !isStopVisible(stop, state)) continue;
    const place = places.get(stop.place);
    // 地名缺失的站点直接丢弃：宁可少画，不画到 (0,0) 这种错位坐标上
    if (!place) continue;
    plots.push({ ...stop, lon: place.lon, lat: place.lat, song: place.song, works: worksByStop.get(stop.id) ?? [] });
  }
  return plots.sort((a, b) => a.from - b.from || a.to - b.to);
}

export const countWorks = (stops: PlotStop[]) => stops.reduce((sum, stop) => sum + stop.works.length, 0);

/** 时间轴标注：按当前粒度取该站点的年份显示形式 */
export function stopYearLabel(stop: Stop, state: AtlasState): string {
  if (stop.precision === "uncertain") return "约";
  if (state.granularity === "all") return String(stop.from);
  return stop.from === stop.to ? String(stop.from) : `${stop.from}–${stop.to}`;
}
