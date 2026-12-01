import styles from "./WorkRow.module.css";
import { splitQuatrains } from "@/shared/lib/text";
import type { Work } from "@songci/shared/types/data";

interface Props {
  work: Work;
  /** 卡片里要写的上下文：作者、宋名、今地、编年 */
  context: { author: string; place: string; modern: string; year: string };
  open: boolean;
  onToggle: () => void;
}

/** 一行一首；展开后就地显示正文（按全角空格分阕）、小序、编年、地点与出处 */
export default function WorkRow({ work, context, open, onToggle }: Props) {
  const panelId = `work-${work.id}`;
  return (
    <li className={styles.item}>
      <button type="button" className={styles.row} aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        <span className={styles.rhythmic}>{work.rhythmic}</span>
        <span className={styles.year}>{work.year ?? "约"}</span>
      </button>
      {open && (
        <div id={panelId} className={styles.card}>
          {work.preface && <p className={`${styles.preface} note`}>{work.preface}</p>}
          {splitQuatrains(work.text).map((line, index) => (
            <p key={index} className={styles.line}>
              {line}
            </p>
          ))}
          <p className={`${styles.meta} note`}>
            {context.author} · {context.place}
            {context.modern ? `（今${context.modern}）` : ""} · {context.year}
          </p>
          <ul className={styles.sources}>
            {work.source.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
