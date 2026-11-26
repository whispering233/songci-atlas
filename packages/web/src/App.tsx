import styles from "./App.module.css";

export default function App() {
  return (
    <main className={`${styles.shell} mx-auto`}>
      <header className={styles.masthead}>
        <h1 className={styles.title}>宋词舆图</h1>
        <p className={styles.subtitle}>拖动时间轴，看某个年代散落在宋境上的词。</p>
      </header>

      <p className={styles.status}>
        工程骨架已就绪，地图与词作数据尚未接入（见 docs/design/tasks.md 的 T5–T8）。
      </p>

      <p className={styles.footer}>
        <a className={styles.link} href="/about.html">
          数据出处与许可
        </a>
      </p>
    </main>
  );
}
