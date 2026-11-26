import styles from "./about.module.css";

const layers = [
  { layer: "词作正文与小序", source: "四库词集（汉籍リポジトリ Kanripo）", license: "CC BY-SA 4.0" },
  { layer: "词人生卒与仕履", source: "以 CBDB 为索引，逐条回原典核对", license: "原典；CBDB 部分 CC BY-NC-SA 4.0" },
  { layer: "宋代地名与坐标", source: "索引式自建（坐标据现代地名库核对）", license: "CC BY 4.0" },
  { layer: "宋境轮廓与水系", source: "依史籍自绘；水系据 Natural Earth", license: "CC BY 4.0" },
  { layer: "地形晕渲", source: "AWS Terrain Tiles（SRTM / GMTED2010 / ETOPO1）", license: "公有领域（底图）" },
  { layer: "字体", source: "Noto Serif SC", license: "SIL OFL 1.1" },
];

export default function About() {
  return (
    <main className={`${styles.shell} mx-auto`}>
      <h1 className={styles.title}>数据出处与许可</h1>

      <p className={styles.intro}>
        本站是非商业的文化项目。历史疆域为示意性近似，非测绘成果；不绘制现代国界与省界。
      </p>

      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.th}>数据层</th>
            <th className={styles.th}>来源</th>
            <th className={styles.th}>许可</th>
          </tr>
        </thead>
        <tbody>
          {layers.map((row) => (
            <tr key={row.layer}>
              <td className={styles.td}>{row.layer}</td>
              <td className={styles.td}>{row.source}</td>
              <td className={styles.td}>{row.license}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className={styles.note}>
        完整矩阵、禁止项与署名要求见仓库内 <code>docs/reference/data/00-index.md</code>。
      </p>

      <p className={styles.footer}>
        <a className={styles.link} href="/">
          返回舆图
        </a>
      </p>
    </main>
  );
}
