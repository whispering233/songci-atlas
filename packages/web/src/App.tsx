import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./App.module.css";
import MapCanvas from "@/features/map/MapCanvas";
import Timeline from "@/features/timeline/Timeline";
import { loadDataset } from "@/shared/lib/load";
import { countWorks, plotStops, stopYearLabel } from "@/shared/lib/timeline";
import { parseState, serializeState, type AtlasState } from "@/shared/lib/url";
import type { Dataset } from "@/shared/types/data";

export default function App() {
  const [state, setState] = useState<AtlasState>(() => parseState(window.location.search));
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className={styles.shell}>
      <header className={styles.masthead}>
        <h1 className={styles.title}>宋词舆图</h1>
        <p className={styles.subtitle}>
          {author ? `${author.name}\u3000${author.bio_short ?? ""}` : "拖动时间轴，看某个年代散落在宋境上的词。"}
        </p>
        <a className={styles.link} href="/about.html">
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
            />
          ) : (
            <p className={styles.notice}>载入中……</p>
          )}
        </div>

        <aside className={styles.panel} aria-label="站点">
          {selected ? (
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
                    <li key={work.id}>
                      <span className={styles.rhythmic}>{work.rhythmic}</span>
                      <span className={styles.workYear}>{work.year ?? "约"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className={styles.panelHint}>点地图上的站点，看此地系年的词。</p>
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
