import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./App.module.css";
import MapCanvas from "@/features/map/MapCanvas";
import Timeline from "@/features/timeline/Timeline";
import WorkRow from "@/features/work/WorkRow";
import SiteNav from "@/shared/components/SiteNav";
import { ROOT_NAV_HREFS } from "@/shared/lib/site-nav";
import { loadDataset } from "@/shared/lib/load";
import {
  authorSpan,
  buildMapView,
  placeWorkGroups,
  plotStops,
  stopYearLabel,
  type MapView,
  type PlaceCluster,
} from "@/shared/lib/timeline";
import { readState, serializeState, type AtlasState } from "@/shared/lib/url";
import type { Dataset } from "@songci/shared/types/data";

/** 数据未到时地图层的空输入 */
const NO_VIEW: MapView = { stops: [], clusters: [], trajectory: [], stopCount: 0, workCount: 0 };

export default function App() {
  const initial = readState(window.location.search);
  const [state, setState] = useState<AtlasState>(initial.state);
  // 语法层降级提示（越界 / 非数字 / author 与 place 互斥）：交互后清空
  const [syntaxNotices, setSyntaxNotices] = useState<string[]>(initial.notices);
  // 站点序号越界的一次性提示：规范化 URL 后仍保留，直到下一次交互
  const [stopNotice, setStopNotice] = useState<string | null>(null);
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 侧栏打开的作品卡（同一时刻只开一首）
  const [openWork, setOpenWork] = useState<string | null>(null);

  /** 取数；骨架屏的显示条件是「没数据且没报错」，所以不需要额外的 loading 状态 */
  const load = useCallback(() => {
    setError(null);
    loadDataset().then(setDataset, (reason: unknown) => setError(String(reason)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // URL 是唯一事实来源（docs/api/url-protocol.md）：每次状态变更替换历史条目，不新增
  useEffect(() => {
    const query = serializeState(state);
    window.history.replaceState(null, "", `${window.location.pathname}${query}`);
  }, [state]);

  useEffect(() => {
    const onPop = () => {
      const next = readState(window.location.search);
      setState(next.state);
      setSyntaxNotices(next.notices);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const update = useCallback((patch: Partial<AtlasState>) => {
    setSyntaxNotices([]);
    setStopNotice(null);
    setState((prev) => {
      // 在「全宋」下拖动时间轴 = 表示要看时段，自动落到十年粒度（再点「全宋」可退回）
      const next = { ...prev, ...patch };
      if (patch.year !== undefined && prev.granularity === "all") next.granularity = "decade";
      // 点地名注记 = 进地名反查模式，与作者模式互斥（url-protocol.md §2）
      if (patch.place !== undefined) {
        delete next.author;
        delete next.stop;
      }
      // 时间粒度或年份变化后，原选中站点可能已不可见，直接丢弃选中
      // 显式给了 stop 就保留：上一站/下一站要同时写 stop 与 year
      if (
        patch.stop === undefined &&
        (patch.year !== undefined || patch.granularity !== undefined || patch.author !== undefined)
      ) {
        delete next.stop;
      }
      return next;
    });
  }, []);

  // 无参 = 跨作者分布（D14）：author 缺席时不回退到首位作者；?author= 才收窄到单人
  const author = state.author ? dataset?.authors.find((item) => item.id === state.author) : undefined;
  const authorId = author?.id;
  // 站点、聚合标记、轨迹、时间轴计数同源算一次；跨作者视图 trajectory 为空
  const view = useMemo(
    () => (dataset ? buildMapView(dataset, authorId, state) : NO_VIEW),
    [dataset, authorId, state],
  );
  // 站序按该作者全部站点（按年排序）编号，与当前粒度无关，链接才不会指向别的站
  const allStops = useMemo(
    () => (dataset && authorId ? plotStops(dataset, authorId, { ...state, granularity: "all" }) : []),
    [dataset, authorId, state],
  );
  const ordinalRaw = state.stop ?? 0;
  // stop 越界回落到第一站（url-protocol.md §3）。这里同步夹取，避免首帧用越界序号渲染按钮
  const ordinal = ordinalRaw > 0 && allStops.length > 0 ? (ordinalRaw > allStops.length ? 1 : ordinalRaw) : 0;
  const selected = ordinal > 0 ? allStops[ordinal - 1] : undefined;
  // 滑杆区间：显式 ?span= 优先，其次作者的创作区间（李清照、姜夔无卒年时取末站）
  const span = state.span ?? (author ? authorSpan(author, allStops) : undefined);
  // 越界序号规范化：写回 ?stop=1，提示留在页头
  useEffect(() => {
    if (state.stop !== undefined && allStops.length > 0 && state.stop > allStops.length) {
      setStopNotice(`第 ${state.stop} 站不存在，已回到第 1 站`);
      setState((prev) => ({ ...prev, stop: 1 }));
    }
  }, [state.stop, allStops.length, setState, setStopNotice]);
  // 语义层降级提示：需要数据集（站点总数、作者生卒年）
  const yearOutsideLife =
    author !== undefined &&
    state.granularity !== "all" &&
    ((author.birth !== undefined && state.year < author.birth) || (author.death !== undefined && state.year > author.death));
  const notices = [
    ...syntaxNotices,
    ...(stopNotice === null ? [] : [stopNotice]),
    ...(yearOutsideLife ? ["该年不在其生卒年内"] : []),
  ];
  /** 点聚合标记：作者模式点自己的站写 ?stop，跨作者视图写 ?place（url-protocol.md §2） */
  const selectCluster = (cluster: PlaceCluster) => {
    const stop = authorId ? cluster.stops.find((item) => item.author === authorId) : undefined;
    const ordinal = stop ? allStops.findIndex((item) => item.id === stop.id) + 1 : 0;
    // 不往 patch 里带 author：update 见到 author 会丢弃刚写下的 stop
    if (ordinal > 0) update({ stop: ordinal });
    else update({ place: cluster.place });
  };
  // 地名反查：author 与 place 同时出现时 author 优先，place 不生效（url-protocol.md §2）
  const place = useMemo(
    () => (dataset && state.place ? dataset.places.find((item) => item.id === state.place) : undefined),
    [dataset, state.place],
  );
  const placeMode = Boolean(place) && !author;
  // 年粒度且没选站点/地名：右栏改为当年作品列表
  const yearMode = state.granularity === "year" && !placeMode && !selected;
  /** 地名反查面板：按作者分组列作品（D15）；年 / 十年粒度只看该年段 */
  const placeGroups = useMemo(
    () => (dataset && place && placeMode ? placeWorkGroups(dataset, place.id, state) : []),
    [dataset, place, placeMode, state],
  );
  const placeWorks = placeGroups.reduce((sum, group) => sum + group.works.length, 0);
  // 空态用「当前共 N 站 / M 首」：N 是该地当前视图可见的站点数
  const placeStops = view.clusters.find((cluster) => cluster.place === state.place)?.stops.length ?? 0;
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
        <div className={styles.brand}>
          <h1 className={styles.title}>宋词舆图</h1>
          {author && (
            <button
              type="button"
              className={styles.scope}
              onClick={() => update({ author: undefined })}
              aria-label={`取消只看${author.name}，回到全部词人`}
              title="回到全部词人"
            >
              <span>{author.name}</span>
              <span className={styles.scopeCross} aria-hidden="true">
                ×
              </span>
            </button>
          )}
        </div>
        <div className={styles.subtitleWrap}>
          <p className={styles.subtitle}>
            {author
              ? (author.bio_short ?? "")
              : state.author
                ? `未收录该词人：${state.author}`
                : "拖动时间轴，看某个年代散落在宋境上的词。"}
          </p>
          {notices.length > 0 && (
            <p className={styles.notices} role="status">
              {notices.join("；")}
            </p>
          )}
        </div>
        <SiteNav hrefs={ROOT_NAV_HREFS} current="map" self="map" />
      </header>

      <main className={styles.stage}>
        <div className={styles.mapWrap}>
          {error ? (
            <div className={styles.notice} role="alert">
              <p>数据读取失败：{error}</p>
              <button type="button" className={styles.retry} onClick={load}>
                重试
              </button>
            </div>
          ) : dataset ? (
            <MapCanvas
              clusters={view.clusters}
              trajectory={view.trajectory}
              state={state}
              authorName={author?.name}
              selectedStopId={author ? selected?.id : undefined}
              selectedPlaceId={placeMode ? state.place : undefined}
              onSelectCluster={selectCluster}
              onSelectPlace={(placeId) => update({ place: placeId })}
            />
          ) : (
            <div className={styles.skeleton} role="status" aria-label="载入中">
              <span />
              <span />
              <span />
            </div>
          )}
        </div>

        <aside className={styles.panel} aria-label={placeMode ? "地名" : yearMode ? "年份" : "站点"}>
          {placeMode && place ? (
            <>
              <h2 className={styles.panelTitle}>
                {place.song}
                <span className={styles.panelYear}>{place.modern}</span>
              </h2>
              {placeWorks === 0 ? (
                // 该年段此地无作品：仍报出可见站点数与作品数（20-map.md §5）
                <p className={styles.panelNote}>
                  当前共 {placeStops} 站 / {placeWorks} 首
                </p>
              ) : (
                placeGroups.map((group) => (
                  <section key={group.author} className={styles.group}>
                    <h3 className={styles.groupTitle}>
                      <a className="link" href={`author/${group.author}/`}>
                        {authorName(group.author)}
                      </a>
                      <span className={styles.panelYear}>{group.works.length} 首</span>
                    </h3>
                    <ul className={styles.workList}>
                      {group.works.length === 0 ? (
                        <li className={styles.panelNote}>其作品未系于此地。</li>
                      ) : (
                        group.works.map((work) => (
                          <WorkRow
                            key={work.id}
                            work={work}
                            context={workContext(work)}
                            open={openWork === work.id}
                            onToggle={() => toggleWork(work.id)}
                          />
                        ))
                      )}
                    </ul>
                  </section>
                ))
              )}
            </>
          ) : selected ? (
            <>
              {author && ordinal > 0 && (
                <nav className={styles.stopNav} aria-label="站点导航">
                  <button
                    type="button"
                    className={styles.stopNavButton}
                    disabled={ordinal <= 1}
                    onClick={() => update({ stop: ordinal - 1, year: allStops[ordinal - 2].from })}
                  >
                    上一站
                  </button>
                  <span className={styles.stopNavCount}>
                    第 {ordinal} / {allStops.length} 站
                  </span>
                  <button
                    type="button"
                    className={styles.stopNavButton}
                    disabled={ordinal >= allStops.length}
                    onClick={() => update({ stop: ordinal + 1, year: allStops[ordinal].from })}
                  >
                    下一站
                  </button>
                </nav>
              )}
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
            <div className={styles.overview}>
              <p className={styles.panelHint}>点地图上的站点或地名，看此地的词。</p>
              <dl className={styles.overviewStats}>
                <div>
                  <dt>站点</dt>
                  <dd>{view.stopCount}</dd>
                </div>
                <div>
                  <dt>作品</dt>
                  <dd>{view.workCount}</dd>
                </div>
                <div>
                  <dt>词人</dt>
                  <dd>{dataset?.authors.length ?? 0}</dd>
                </div>
              </dl>
              <ul className={styles.overviewLinks}>
                <li>
                  <a className="link" href="?author=sushi">
                    从苏轼黄州开始
                  </a>
                </li>
                <li>
                  <a className="link" href="author/">
                    词人索引
                  </a>
                </li>
              </ul>
            </div>
          )}
        </aside>
      </main>

      <Timeline state={state} stopCount={view.stopCount} workCount={view.workCount} span={span} onChange={update} />
    </div>
  );
}
