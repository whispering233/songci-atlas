import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { ReactNode } from "react";
import "./styles/global.css";
import styles from "./about.module.css";

interface Layer {
  layer: string;
  source: ReactNode;
  license: string;
}

const layers: Layer[] = [
  {
    layer: "词作正文与小序",
    source: (
      <>
        四库词集（<a className={styles.inline} href="https://www.kanripo.org/">汉籍リポジトリ Kanripo</a>，KR4 系列）；
        本站只做切分（宫调 / 小序 / 校记分离）与分阕，不改字句
      </>
    ),
    license: "CC BY-SA 4.0",
  },
  {
    layer: "作品系年",
    source: "依通行系年排定（邹同庆、王宗堂《苏轼词编年校注》一系），只取年份结论，不复制其正文；年份尚待逐首与原本核对",
    license: "事实性数据",
  },
  {
    layer: "词人生卒与行迹",
    source: "《宋史》卷338 苏轼传（原典）；建库时以 CBDB 作候选索引，产物不含 CBDB 字段与文字",
    license: "原典；CBDB 部分 CC BY-NC-SA 4.0，未随产物分发",
  },
  {
    layer: "宋代地名与沿革",
    source: "《宋史·地理志》卷85–90 各府州条目，索引式自建；同名异地逐条留判决记录",
    license: "CC BY 4.0",
  },
  {
    layer: "地名坐标",
    source: (
      <>
        <a className={styles.inline} href="https://www.geonames.org/">GeoNames</a> CN 地名库，取居民点要素并按「中文名 + 省代码」双约束核对
      </>
    ),
    license: "CC BY 4.0",
  },
  {
    layer: "宋境轮廓",
    source: (
      <>
        依史籍自绘，<strong>示意性近似</strong>；不画路级分区，不画并立政权
      </>
    ),
    license: "CC BY 4.0",
  },
  {
    layer: "水系、湖泊、海岸线",
    source: (
      <>
        <a className={styles.inline} href="https://www.naturalearthdata.com/">Natural Earth</a> 1:10m（构建期裁剪与烘焙）
      </>
    ),
    license: "公有领域",
  },
  {
    layer: "地形晕渲",
    source: (
      <>
        <a className={styles.inline} href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a>（SRTM / GMTED2010 / ETOPO1），构建期渲染为静态图
      </>
    ),
    license: "公有领域",
  },
  {
    layer: "纸纹",
    source: "构建期程序生成的值噪声，无外部素材",
    license: "自建",
  },
  {
    layer: "字体",
    source: "首选 Noto Serif SC / 思源宋体；当前未内嵌字体文件，回退系统宋体",
    license: "SIL OFL 1.1（内嵌时随附许可文本）",
  },
  {
    layer: "本站代码",
    source: "自写",
    license: "GPL-3.0",
  },
];

export default function About() {
  return (
    <main className={`${styles.shell} mx-auto`}>
      <nav className={styles.siteNav} aria-label="站内导航">
        <a className={styles.siteBrand} href="./">
          宋词舆图
        </a>
        <span className={styles.siteNavLinks}>
          <a className={styles.siteNavLink} href="./">
            舆图
          </a>
          <a className={styles.siteNavLink} href="author/">
            词人
          </a>
          <a className={styles.siteNavLink} href="rhythmic/">
            词牌
          </a>
          <a className={styles.siteNavLink} href="about.html" aria-current="page">
            关于
          </a>
        </span>
      </nav>

      <h1 className={styles.title}>数据出处与许可</h1>

      <p className={styles.intro}>
        本站是非商业的文化项目。历史疆域为示意性近似，<strong>非测绘成果</strong>；不绘制现代国界与省界。
        每一层数据的来源与许可见下表，逐层可核。
      </p>

      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.th}>数据层</th>
            <th className={styles.th}>来源与处理</th>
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

      <h2 className={styles.sectionTitle}>再使用</h2>
      <ul className={styles.list}>
        <li>
          本站自建层（地名库、站点、编年判定）以 <strong>CC BY 4.0</strong> 发布，可单独取用；地名库是本项目第一个可对外贡献的数据集。
        </li>
        <li>
          词作正文与小序是四库本的衍生文本，按 <strong>CC BY-SA 4.0</strong> 提供；与自建层同时适用时，取更严格的一条。
        </li>
        <li>上述两份许可都要求署名；引用时请保留本页与对应底本的信息。</li>
      </ul>

      <h2 className={styles.sectionTitle}>署名</h2>
      <ul className={styles.list}>
        <li>四库全书文本：汉籍リポジトリ（Kanripo），CC BY-SA 4.0。</li>
        <li>GeoNames 地名与坐标：GeoNames，CC BY 4.0。</li>
        <li>水系与海岸线：Natural Earth（公有领域）。地形：AWS Terrain Tiles（公有领域）。</li>
        <li>史料：中华书局点校本《宋史》的卷次与条目，引文属公有领域。</li>
      </ul>

      <p className={styles.note}>
        完整许可矩阵、禁止使用项与逐条署名要求见仓库内 <code>docs/reference/data/00-index.md</code>。
      </p>

      <p className={styles.footer}>
        <a className={styles.link} href="./">
          返回舆图
        </a>
      </p>
    </main>
  );
}

// about.html 是独立入口：没有这段挂载，页面会一直空白
const root = document.getElementById("root");
if (!root) throw new Error("缺少 #root 挂载点");

createRoot(root).render(
  <StrictMode>
    <About />
  </StrictMode>,
);
