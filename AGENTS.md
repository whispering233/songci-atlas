# 项目规则（宋词舆图）

> 本文件只写**这个仓库**特有的约定；通用协作规则见 agent 配置。
> 文档索引在 [`docs/docs-map.md`](docs/docs-map.md)，不在此重复。

## 1. 项目与线上

- 纯静态站点：拖动时间轴看某个年代的词，点词人重走其行迹；**不是**全宋词数据库，也**不是**测绘成果。
- 线上：<https://whispering233.github.io/songci-atlas/>（GitHub Pages，Actions 发布）。
- 当前数据：4 家 / 50 站 / 110 首（苏轼、姜夔、李清照、辛弃疾）；地名 78 条；词牌登记表 516 条；四库词集底本 22 部（3,670 条，其余 18 家尚未编年系地）；内容页 153 个（22 词人 + 129 词牌 + 2 索引，零客户端 JS）。

## 2. 命令

```bash
pnpm install
pnpm -F web dev        # 开发（predev 自动同步编译数据）
pnpm -F admin dev      # 本地数据编辑台（仅本机）
pnpm -F web build      # tsc + vite
pnpm -F web preview    # 预览产物
pnpm -F web validate:data
pnpm -F web bake:map   # 重新烘焙底图（联网，非日常命令）
pnpm typecheck && pnpm lint && pnpm test && pnpm validate:data
```

## 3. 分层铁律

`features/*` 互不引用（经 `shared/*` 或 props 通信）；`shared/*` 不依赖 `features/*`；ESLint 会拦。

- 样式：组件样式进各自 CSS Modules；tokens 只在 `src/shared/styles/tokens.css`。站点侧**不写 Tailwind utility**（只保留 `theme` 与 `preflight` 两个具名入口）；编辑台可用 utility。
- 跨构建支线的普通类名样式只允许两个文件：`shared/styles/base.css`（`.note`/`.link`/`.rule`）与 `site-head.css`（品牌与导航）；其余一律 CSS Modules——内容页零 JS 只链一张样式表，哈希无法跨支线对齐。
- 函数入参 ≤ 5 个；纯逻辑进 `shared/lib` 并配单测。
- 底图投影常量（`features/map/projection.ts`）与烘焙网格（`scripts/bake/grid.ts`）必须逐字一致，由 `tests/projection.test.ts` 守着；改一边必须同时改另一边。
- 作者 id 与底本文件名是两套命名，映射只在 `packages/shared/src/lib/textbase.ts` 的 `TEXTBASE_TO_AUTHOR`，由 `tests/textbase-authors.test.ts` 守着。
- `packages/shared` 是**真 workspace 包**（`exports` 指向源码 + `workspace:*`），引用写法统一为 `@songci/shared/*`；唯一例外是 `admin/server/app.ts`（Vite 解析器就绪前被 import，只能相对路径，见 `architecture.md` §2）。`packages/admin` 不引用 `packages/web`，不进站点 build / 部署 / sitemap；编辑台只绑 `127.0.0.1`，保存不自动 commit。

## 4. 数据红线

1. 站点与作品**必填 `source`**，写原典（书名 + 卷/篇）；**不得**把数据库名写进产物（CBDB / CHGIS / DGSD / Kanripo 等）。
2. 地名**索引式自建**：建置沿革回《宋史·地理志》，坐标取 GeoNames CN；不引入 ODbL / NC 许可的数据（地名库要能以 CC BY 4.0 独立发布）。
3. **不画**现代国界、省界与并立政权；疆域页须常驻"示意性近似，非测绘成果"。
4. 词作文本承四库本 CC BY-SA 4.0；自建层（地名、站点、编年判定）CC BY 4.0。改动任何一层都要同步 `docs/reference/data/00-index.md` 与关于页。
5. 词牌 `rhythmic` 用**简体规范名**，底本原字只进 `rhythmic_raw`；底本脱误（如「莎行」）改 `packages/web/scripts/rhythmics-map.ts` 的 `RAW_SPELLINGS` 后重跑 `pnpm -F web build:rhythmics`，不在录入时改选。

## 5. 发布流程

1. 两个 `package.json`（根与 `packages/web`）的 `version` 一起改；`packages/shared` 与 `packages/admin` 为私有包，版本固定 `0.0.0`，不参与发布；
2. `CHANGELOG.md`：把 `[Unreleased]` 落成 `## [vX.Y.Z] - YYYY-MM-DD`，顶部留新的空 `[Unreleased]`；正文只写变化，不写任务卡编号；
3. 检查链五项全绿（typecheck / lint / test / validate:data / build）；
4. `git commit` → `git tag vX.Y.Z` → `git push && git push origin vX.Y.Z`；
5. 发布检查单（体积、深链、Lighthouse）见 [`docs/design/build.md`](docs/design/build.md) §7；Pages 由 `deploy` 工作流在推 `main` 后发布。

## 6. 任务与文档

- 任务卡放 [`docs/design/tasks.md`](docs/design/tasks.md)：写范围 / 验收 / 上限，完成后删卡；未排期事项进 [`docs/design/backlog.md`](docs/design/backlog.md)。
- 设计文档写**结论**，不留实现过程；`docs/` 下禁止保留历史实现记录或摘要。
- 改视觉先改 [`docs/ui/DESIGN.md`](docs/ui/DESIGN.md) 与 tokens，再改组件。
