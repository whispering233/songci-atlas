import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./App.module.css";
import MapCanvas from "@/features/map/MapCanvas";
import Timeline from "@/features/timeline/Timeline";
import WorkRow from "@/features/work/WorkRow";
import { loadDataset } from "@/shared/lib/load";
import { countWorks, plotStops, stopYearLabel } from "@/shared/lib/timeline";
import { parseState, serializeState, type AtlasState } from "@/shared/lib/url";
import type { Dataset } from "@/shared/types/data";

export default function App() {
  const [state, setState] = useState<AtlasState>(() => parseState(window.location.search));
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 侧栏打开的作品卡（同一时刻只开一首）
  const [openWork, setOpenWork] = useState<string | null>(null);

  useEffect(() => {
    loadDataset().then(setDataset, (reason: unknown) => setError(String(reason)));
  }, []);

  // URL 是唯一事实来源（docs/api/url-protocol.md）：每次状态变更替换历史条目，不新增
  useEffect(() => {
    const query = serializeState(state);
    window.history.replaceState(null, "", `${window.location.pathname}${query}`);
  }, [state]);

  useEffect(() => {
    const onPop = () => setState(parseState(window.location.search));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const update = useCallback((patch: Partial<AtlasState>, fallbackAuthor?: string) => {
    setState((prev) => {
      // 在「全宋」下拖动时间轴 = 表示要看时段，自动落到十年粒度（再点「全宋」可退回）
      const next = { ...prev, ...patch };
      if (patch.year !== undefined && prev.granularity === "all") next.granularity = "decade";
      // 站点序号以作者为前提（url-protocol.md §2），点站时把作者一并写进链接
      if (patch.stop !== undefined && !next.author) next.author = fallbackAuthor;
      // 点地名注记 = 进地名反查模式，与作者模式互斥（url-protocol.md §2）
      if (patch.place !== undefined) {
        delete next.author;
        delete next.stop;
      }
      // 时间粒度或年份变化后，原选中站点可能已不可见，直接丢弃选中
      if (patch.year !== undefined || patch.granularity !== undefined || patch.author !== undefined) delete next.stop;
      return next;
    });
  }, []);

  const authorId = state.author ?? dataset?.authors[0]?.id;
  const author = dataset?.authors.find((item) => item.id === authorId);
  const stops = useMemo(
    () => (dataset && authorId ? plotStops(dataset, authorId, state) : []),
    [dataset, authorId, state],
  );
  // 站序按该作者全部站点（按年排序）编号，与当前粒度无关，链接才不会指向别的站
  const allStops = useMemo(
    () => (dataset && authorId ? plotStops(dataset, authorId, { ...state, granularity: "all" }) : []),
    [dataset, authorId, state],
  );
  const selected = state.stop ? allStops[state.stop - 1] : undefined;
  // 地名反查：author 与 place 同时出现时 author 优先，place 不生效（url-protocol.md §2）
  const place = useMemo(
    () => (dataset && state.place ? dataset.places.find((item) => item.id === state.place) : undefined),
    [dataset, state.place],
  );
  const placeMode = Boolean(place) && !state.author;
  // 年粒度且没选站点/地名：右栏改为当年作品列表
  const yearMode = state.granularity === "year" && !placeMode && !selected;
  const placeWorks = useMemo(() => {
    if (!dataset || !place || !placeMode) return [];
    const stopIds = new Set(dataset.stops.filter((stop) => stop.place === place.id).map((stop) => stop.id));
    // 年粒度下只看该年（url-protocol.md §2「year + place」）
    const year = state.granularity === "year" ? state.year : undefined;
    return dataset.works
      .filter((work) => work.stop !== undefined && stopIds.has(work.stop) && (year === undefined || work.year === year))
      .sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
  }, [dataset, place, placeMode, state.granularity, state.year]);
  const authorName = (id: string) => dataset?.authors.find((item) => item.id === id)?.name ?? id;
  const stopsById = useMemo(() => new Map(dataset?.stops.map((stop) => [stop.id, stop])), [dataset]);
  const placesById = useMemo(() => new Map(dataset?.places.map((item) => [item.id, item])), [dataset]);
  // 作品卡的上下文：作者、宋名、今地、编年
  const workContext = (work: { author: string; stop?: string; year?: number }) => {
    const stop = work.stop ? stopsById.get(work.stop) : undefined;
    const stopPlace = stop ? placesById.get(stop.place) : undefined;
    return {
      author: authorName(work.author),
      place: stopPlace?.song ?? "",
      modern: stopPlace?.modern ?? "",
      year: work.year ? `${work.year} 年` : "约",
    };
  };
  const toggleWork = (id: string) => setOpenWork((current) => (current === id ? null : id));
  // 年粒度且没选站点/地名时，右栏列当年全部系地作品（url-protocol.md §5）
  const yearWorks = useMemo(
    () =>
      dataset && state.granularity === "year"
        ? dataset.works.filter((work) => work.year === state.year).sort((a, b) => a.author.localeCompare(b.author))
        : [],
    [dataset, state.granularity, state.year],
  );

  return (
    <div className={styles.shell}>
      <header className={styles.masthead}>
        <h1 className={styles.title}>宋词舆图</h1>
        <p className={styles.subtitle}>
          {author ? `${author.name}\u3000${author.bio_short ?? ""}` : "拖动时间轴，看某个年代散落在宋境上的词。"}
        </p>
        <a className={styles.link} href="about.html">
          数据出处与许可
        </a>
      </header>

      <main className={styles.stage}>
        <div className={styles.mapWrap}>
          {error ? (
            <p className={styles.notice}>数据读取失败：{error}</p>
          ) : dataset ? (
            <MapCanvas
              stops={stops}
              state={state}
              authorName={author?.name ?? ""}
              selectedId={selected?.id}
              onSelect={(ordinal) => update({ stop: ordinal }, authorId)}
              onSelectPlace={(placeId) => update({ place: placeId })}
            />
          ) : (
            <p className={styles.notice}>载入中……</p>
          )}
        </div>

        <aside className={styles.panel} aria-label={placeMode ? "地名" : yearMode ? "年份" : "站点"}>
          {placeMode && place ? (
            <>
              <h2 className={styles.panelTitle}>
                {place.song}
                <span className={styles.panelYear}>{place.modern}</span>
              </h2>
              <p className={styles.panelNote}>
                {placeWorks.length === 0
                  ? "此地暂无系地作品。"
                  : `${state.granularity === "year" ? `${state.year} 年` : "此地"}收录 ${placeWorks.length} 首`}
              </p>
              {placeWorks.length > 0 && (
                <ul className={styles.workList}>
                  {placeWorks.map((work) => (
                    <WorkRow
                      key={work.id}
                      work={work}
                      context={workContext(work)}
                      open={openWork === work.id}
                      onToggle={() => toggleWork(work.id)}
                    />
                  ))}
                </ul>
              )}
            </>
          ) : selected ? (
            <>
              <h2 className={styles.panelTitle}>
                {selected.song}
                <span className={styles.panelYear}>{stopYearLabel(selected, state)}</span>
              </h2>
              {selected.note && <p className={styles.panelNote}>{selected.note}</p>}
              {selected.works.length === 0 ? (
                <p className={styles.panelNote}>此地暂无系地作品。</p>
              ) : (
                <ul className={styles.workList}>
                  {selected.works.map((work) => (
                    <WorkRow
                      key={work.id}
                      work={work}
                      context={workContext(work)}
                      open={openWork === work.id}
                      onToggle={() => toggleWork(work.id)}
                    />
                  ))}
                </ul>
              )}
            </>
          ) : yearMode ? (
            <>
              <h2 className={styles.panelTitle}>
                {state.year} 年
                <span className={styles.panelYear}>{yearWorks.length} 首</span>
              </h2>
              {yearWorks.length === 0 ? (
                <p className={styles.panelNote}>该年暂无系地作品。</p>
              ) : (
                <ul className={styles.workList}>
                  {yearWorks.map((work) => (
                    <WorkRow
                      key={work.id}
                      work={work}
                      context={workContext(work)}
                      open={openWork === work.id}
                      onToggle={() => toggleWork(work.id)}
                    />
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className={styles.panelHint}>点地图上的站点或地名，看此地的词。</p>
          )}
        </aside>
      </main>

      <Timeline
        state={state}
        stopCount={stops.length}
        workCount={countWorks(stops)}
        onChange={update}
      />
    </div>
  );
}
