import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import styles from "./MapCanvas.module.css";
import { IMAGE_BOUNDS, SONG_VIEW, TERRAIN_FILE, TERRAIN_FILE_LO } from "./projection";
import { countWorks, stopYearLabel, type PlotStop } from "@/shared/lib/timeline";
import type { AtlasState } from "@/shared/lib/url";

/** 平铺坐标数组 [lon,lat,lon,lat,…] → Leaflet 需要的 [lat,lon] 序列 */
const toLatLngs = (flat: number[]): L.LatLngTuple[] => {
  const points: L.LatLngTuple[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) points.push([flat[i + 1], flat[i]]);
  return points;
};

const fetchJson = async <T,>(name: string, fallback: T): Promise<T> => {
  // 相对路径：页面挂在哪一级目录都能取到同级的 assets/
  const response = await fetch(`assets/${name}`);
  if (!response.ok) return fallback;
  return (await response.json()) as T;
};

interface RiverFile {
  rivers: { w: number; p: number[] }[];
}
interface LakeFile {
  lakes: number[][];
}

interface Props {
  stops: PlotStop[];
  state: AtlasState;
  authorName: string;
  /** 选中的站点 id（序号是作者全量站序，不随粒度过滤变化） */
  selectedId?: string;
  onSelect: (ordinal: number) => void;
  /** 点地名注记：反查该地全部作品（跨作者，20-map.md §5） */
  onSelectPlace: (placeId: string) => void;
}

/** 注记避让的最小间距（CSS 像素） */
const LABEL_GAP = 46;

/** 视野：整幅宋境（含海南）按容器比例装入，四边留 16px 供描边呼吸 */
const fitView = (map: L.Map) => map.fitBounds(SONG_VIEW, { animate: false, padding: [16, 16] });

export default function MapCanvas({ stops, state, authorName, selectedId, onSelect, onSelectPlace }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onSelectPlaceRef = useRef(onSelectPlace);
  onSelectPlaceRef.current = onSelectPlace;

  // 底图只建一次：地形栅格 + 水系 + 疆域
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const map = L.map(host, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 4,
      maxZoom: 9,
      // 关掉级数吸附：fitBounds 会把 5.63 级向下取整成 5 级，整幅栅格缩成一半，宋境只剩半个舞台宽
      zoomSnap: 0,
      maxBounds: L.latLngBounds(IMAGE_BOUNDS).pad(0.5),
      maxBoundsViscosity: 0.7,
    });
    mapRef.current = map;
    fitView(map);

    const token = (name: string) => getComputedStyle(host).getPropertyValue(name).trim();
    const water = token("--color-water");
    const ink = token("--color-ink");
    const land = token("--color-land");

    // 地形两档：窄屏先用低级（21 KB），放大到 1:1 以上再换高级（20-map.md §3、§7）
    const TERRAIN_LO = `assets/${TERRAIN_FILE_LO}`;
    const TERRAIN_HI = `assets/${TERRAIN_FILE}`;
    const terrain = L.imageOverlay(host.clientWidth < 900 ? TERRAIN_LO : TERRAIN_HI, IMAGE_BOUNDS, {
      className: styles.terrain,
      interactive: false,
    }).addTo(map);
    // 896 宽在 zoom 6 正好 1:1，再放大就是插值；此时补一次高级图
    let upgraded = host.clientWidth >= 900;
    map.on("zoomend", () => {
      if (upgraded || map.getZoom() < 6) return;
      upgraded = true;
      terrain.setUrl(TERRAIN_HI);
    });

    const overlay = L.layerGroup().addTo(map);
    overlayRef.current = overlay;

    void (async () => {
      const [riverFile, lakeFile, territory] = await Promise.all([
        fetchJson<RiverFile>("rivers.json", { rivers: [] }),
        fetchJson<LakeFile>("lakes.json", { lakes: [] }),
        fetchJson<GeoJSON.Feature<GeoJSON.Polygon> | null>("song-territory.json", null),
      ]);

      if (!mapRef.current) return;

      for (const river of riverFile.rivers) {
        L.polyline(toLatLngs(river.p), {
          color: water,
          weight: Math.min(1.6, Math.max(0.5, river.w * 0.7)),
          opacity: 0.5,
          interactive: false,
        }).addTo(overlay);
      }
      for (const lake of lakeFile.lakes) {
        L.polygon(toLatLngs(lake), {
          color: water,
          weight: 0.6,
          opacity: 0.5,
          fillColor: water,
          fillOpacity: 0.35,
          interactive: false,
        }).addTo(overlay);
      }

      const ring = territory?.geometry.coordinates[0];
      if (ring) {
        const latlngs = toLatLngs(ring.flat());
        L.polygon(latlngs, { stroke: false, fillColor: land, fillOpacity: 0.14, interactive: false }).addTo(overlay);
        // 双层描边（20-map.md §3.3）：外层浅而宽压住地形花纹，内层深而细定边界
        L.polyline(latlngs, { color: "#ffffff", weight: 7, opacity: 0.5, interactive: false }).addTo(overlay);
        L.polyline(latlngs, { color: ink, weight: 1.8, opacity: 0.9, interactive: false }).addTo(overlay);
      }
    })();

    // 容器尺寸变了（窗口缩放、侧栏收展）要重算视野：只 invalidateSize 会留下纸边，甚至仍是旧缩放
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      if (host.clientWidth > 2 && host.clientHeight > 2) fitView(map);
    });
    observer.observe(host);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  // 站点、轨迹、注记随状态重建（量级：十位，无需增量 diff）
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const host = hostRef.current;
    const ink = host ? getComputedStyle(host).getPropertyValue("--color-ink").trim() : "#332";
    const cinnabar = host ? getComputedStyle(host).getPropertyValue("--color-cinnabar").trim() : "#9d2b1f";

    const group = L.layerGroup().addTo(map);
    const points = stops.map((stop) => L.latLng(stop.lat, stop.lon));

    if (points.length > 1) {
      L.polyline(points, {
        color: cinnabar,
        weight: 1.1,
        opacity: 0.4,
        dashArray: "3 5",
        interactive: false,
      }).addTo(group);
    }

    stops.forEach((stop, index) => {
      const selected = selectedId !== undefined && stop.id === selectedId;
      const marker = L.circleMarker([stop.lat, stop.lon], {
        radius: selected ? 6.5 : stop.works.length > 0 ? 4.5 : 3,
        color: ink,
        weight: 1,
        fillColor: cinnabar,
        fillOpacity: stop.works.length > 0 ? 0.9 : 0.35,
      }).addTo(group);
      const years = stopYearLabel(stop, state);
      marker.bindTooltip(`${stop.song}\u3000${years}\u3000${stop.works.length} 首`, { direction: "top", offset: [0, -6] });
      marker.on("click", () => onSelectRef.current(index + 1));
    });

    // 注记避让：作品多的先占位；与已放置注记过近的直接不画（比叠字好看）
    const placed: L.Point[] = [];
    const ranked = [...stops].sort((a, b) => countWorks([b]) - countWorks([a]));
    for (const stop of ranked) {
      const point = map.latLngToContainerPoint([stop.lat, stop.lon]);
      if (placed.some((other) => other.distanceTo(point) < LABEL_GAP)) continue;
      placed.push(point);
      const years = stopYearLabel(stop, state);
      const label = L.marker([stop.lat, stop.lon], {
        title: `${stop.song}：反查此地全部作品`,
        icon: L.divIcon({
          className: styles.labelAnchor,
          html: `<span class="${styles.label}">${stop.song}</span><span class="${styles.labelYear}">${years}</span>`,
          iconSize: [0, 0],
        }),
      }).addTo(group);
      label.on("click", () => onSelectPlaceRef.current(stop.place));
    }

    return () => {
      group.remove();
    };
  }, [stops, state.granularity, state.year, authorName, selectedId]);

  return <div ref={hostRef} className={styles.map} aria-label={`${authorName}创作轨迹地图`} />;
}
