import styles from "./Timeline.module.css";
import { YEAR_MAX, YEAR_MIN, type AtlasState, type Granularity } from "@/shared/lib/url";

const GRAIN_LABELS: { value: Granularity; label: string; hint: string }[] = [
  { value: "year", label: "年", hint: "只看这一年所在的站点" },
  { value: "decade", label: "十年", hint: "按十年为单位聚合" },
  { value: "all", label: "全宋", hint: "摊开当前视图的全部站点" },
];

interface Props {
  state: AtlasState;
  /** 当前视图的站点数：跨作者时是全局可见站点数，作者模式下是该作者的站点数 */
  stopCount: number;
  /** 当前视图的作品数，口径与 stopCount 一致 */
  workCount: number;
  /** 滑杆可见区间：显式 ?span= 优先，其次作者创作区间；都无则全宋（不写进 URL） */
  span?: { from: number; to: number };
  onChange: (patch: Partial<AtlasState>) => void;
}

export default function Timeline({ state, stopCount, workCount, span, onChange }: Props) {
  // span 只收窄滑杆范围，不改当前年份（docs/api/url-protocol.md §2）
  const min = span?.from ?? YEAR_MIN;
  const max = span?.to ?? YEAR_MAX;
  const value = Math.min(Math.max(state.year, min), max);
  return (
    <section className={styles.bar} aria-label="时间轴">
      <div className={styles.grain} role="group" aria-label="时间粒度">
        {GRAIN_LABELS.map((item) => (
          <button
            key={item.value}
            type="button"
            title={item.hint}
            aria-pressed={state.granularity === item.value}
            className={styles.grainButton}
            onClick={() => onChange({ granularity: item.value })}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className={styles.slider}>
        <input
          className={styles.range}
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          aria-label="年代"
          onChange={(event) => onChange({ year: Number(event.target.value) })}
        />
        {/* 中间三点是叙事锚点（变法之后 / 靖康 / 稼轩盛年），首尾取数据边界常量 */}
        <div className={styles.ticks} aria-hidden="true">
          {span ? (
            <>
              <span>{span.from}</span>
              <span>{span.to}</span>
            </>
          ) : (
            <>
              <span>{YEAR_MIN}</span>
              <span>1060</span>
              <span>1127</span>
              <span>1180</span>
              <span>{YEAR_MAX}</span>
            </>
          )}
        </div>
      </div>

      <div className={styles.readout}>
        <span className={styles.year}>{state.granularity === "all" ? "全宋" : `${state.year} 年`}</span>
        <span className={styles.count}>
          {stopCount} 站 · {workCount} 首
        </span>
      </div>
    </section>
  );
}
