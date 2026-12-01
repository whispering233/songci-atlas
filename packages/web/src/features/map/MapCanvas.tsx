import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import styles from "./MapCanvas.module.css";
import { IMAGE_BOUNDS, SONG_VIEW, TERRAIN_FILE, TERRAIN_FILE_LO } from "./projection";
import { clusterYearLabel, type PlaceCluster, type PlotStop } from "@/shared/lib/timeline";
import type { AtlasState } from "@/shared/lib/url";
import type { StopKind } from "@songci/shared/types/data";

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
  /** 一地一标记：已按地名聚合的可见站点（D15） */
  clusters: PlaceCluster[];
  /** 单人模式的轨迹序列；跨作者视图传空数组，此时图上不存在折线（D14、20-map.md §5） */
  trajectory: PlotStop[];
  state: AtlasState;
  authorName?: string;
  selectedStopId?: string;
  selectedPlaceId?: string;
  /** 点聚合标记：由 App 决定写 ?stop 还是 ?place（url-protocol.md §2） */
  onSelectCluster: (cluster: PlaceCluster) => void;
  /** 点地名注记：反查该地全部作品（跨作者，20-map.md §5） */
  onSelectPlace: (placeId: string) => void;
}

/** 注记避让的最小间距（CSS 像素） */
const LABEL_GAP = 46;

/** 标记样式按 stops.kind 区分，不按作者分色（D15）：贬所最重，途经最轻 */
const KIND_STYLE: Record<StopKind, { weight: number; fillOpacity: number; dashArray?: string }> = {
  贬所: { weight: 2.2, fillOpacity: 0.95 },
  任所: { weight: 1.6, fillOpacity: 0.8 },
  居所: { weight: 1.1, fillOpacity: 0.55 },
  游历: { weight: 1.1, fillOpacity: 0.34 },
  途经: { weight: 1, fillOpacity: 0.14, dashArray: "2 3" },
};

/** 视野：整幅宋境（含海南）按容器比例装入，四边留 16px 供描边呼吸 */
const fitView = (map: L.Map) => map.fitBounds(SONG_VIEW, { animate: false, padding: [16, 16] });

export default function MapCanvas({
  clusters,
  trajectory,
  state,
  authorName,
  selectedStopId,
  selectedPlaceId,
  onSelectCluster,
  onSelectPlace,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const onSelectClusterRef = useRef(onSelectCluster);
  onSelectClusterRef.current = onSelectCluster;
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
    const paper = token("--color-paper");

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
        // 双层描边（20-map.md §3.3）：外层浅而宽压住地形花纹，内层深而细定边界。
        // 外层用纸色不用纯白：纸底之上不叠纯白（ui/DESIGN.md §1）
        L.polyline(latlngs, { color: paper, weight: 7, opacity: 0.5, interactive: false }).addTo(overlay);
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
    };
  }, []);

  // 聚合标记、轨迹、注记随状态重建（量级：十位，无需增量 diff）
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // 读 CSS 变量；读不到时回退到 tokens.css 的同值（改 token 要同步改这里）
    const readToken = (name: string, fallback: string) => {
      const host = hostRef.current;
      return host ? getComputedStyle(host).getPropertyValue(name).trim() || fallback : fallback;
    };
    const ink = readToken("--color-ink", "#2a2622");
    const cinnabar = readToken("--color-cinnabar", "#b2371f");

    const group = L.layerGroup().addTo(map);

    // 折线只属于单人：跨作者视图 trajectory 为空，图上一条轨迹都不存在（D14）
    if (trajectory.length > 1) {
      L.polyline(
        trajectory.map((stop) => L.latLng(stop.lat, stop.lon)),
        { color: cinnabar, weight: 1.1, opacity: 0.4, dashArray: "3 5", interactive: false },
      ).addTo(group);
    }

    for (const cluster of clusters) {
      const selected =
        cluster.place === selectedPlaceId ||
        (selectedStopId !== undefined && cluster.stops.some((stop) => stop.id === selectedStopId));
      const style = KIND_STYLE[cluster.kind];
      const works = cluster.works.length;
      // 空心标记同时表达两种情形：当前年段无作品，或整簇站点都只到「年不确定」（20-map.md §4）
      const hollow = works === 0 || cluster.stops.every((stop) => stop.precision === "uncertain");
      const marker = L.circleMarker([cluster.lat, cluster.lon], {
        radius: selected ? 7 : works > 0 ? Math.min(6, 4 + Math.log2(works)) : 3,
        color: ink,
        weight: selected ? 2.4 : style.weight,
        dashArray: style.dashArray,
        fillColor: cinnabar,
        fillOpacity: hollow ? 0.12 : style.fillOpacity,
      }).addTo(group);
      marker.bindTooltip(`${cluster.song}\u3000${cluster.kind}\u3000此地 ${cluster.authors.length} 人 · ${works} 首`, {
        direction: "top",
        offset: [0, -6],
      });
      // 作者模式下点标记 = 定位该作者在此地的站（写 ?stop）；跨作者视图写 ?place（url-protocol.md §2）
      marker.on("click", () => onSelectClusterRef.current(cluster));
    }

    // 注记避让：作品多的先占位；与已放置注记过近的直接不画（比叠字好看）
    const placed: L.Point[] = [];
    for (const cluster of clusters) {
      const point = map.latLngToContainerPoint([cluster.lat, cluster.lon]);
      if (placed.some((other) => other.distanceTo(point) < LABEL_GAP)) continue;
      placed.push(point);
      const years = clusterYearLabel(cluster, state);
      const label = L.marker([cluster.lat, cluster.lon], {
        title: `${cluster.song}：反查此地全部作品`,
        icon: L.divIcon({
          className: styles.labelAnchor,
          html: `<span class="${styles.label}">${cluster.song}</span><span class="${styles.labelYear}">${years}</span>`,
          iconSize: [0, 0],
        }),
      }).addTo(group);
      label.on("click", () => onSelectPlaceRef.current(cluster.place));
    }

    return () => {
      group.remove();
    };
  }, [clusters, trajectory, state, selectedStopId, selectedPlaceId]);

  // Leaflet 只给容器设 tabIndex=0，不设 role；没有 role 的 aria-label 会被 AT 忽略（20-map.md §8）
  return (
    <div
      ref={hostRef}
      className={styles.map}
      role="region"
      aria-label={authorName ? `${authorName}创作轨迹地图` : "宋代词人分布地图"}
    />
  );
}
