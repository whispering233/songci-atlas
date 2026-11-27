# 宋词舆图

拖动时间轴，看某个年代散落在宋境上的词；点开词人，重走他写词时走过的地方。

纯静态站点：无后端、无账号、无数据库，构建产物直接托管。**软性目标**是"一张能读的宋词地图"——不是全宋词数据库，也不是历史地理测绘成果。

线上：<https://whispering233.github.io/songci-atlas/>

## 现在能看到什么

- 宋境底图：DEM 地形晕渲、Natural Earth 河网与湖泊、海岸线、单一外轮廓（不绘现代国界与省界，也不绘并立政权）；
- 站点图层：按年段进出，作者轨迹按起始年连成行迹；
- 时间轴三级粒度：年 / 十年 / 全宋；
- 站点侧栏：地名、年份、备注与该站系地作品，点作品就地展开正文、小序、编年与出处；
- 地名反查：点地图上的地名，列出该地全部系地作品（跨作者）；
- 深链：`?year` `?granularity` `?author` `?place` `?stop` `?span` 写回地址栏，刷新与后退一致。

当前数据规模：词人 1 位（苏轼）13 站 / 20 首；词集底本 22 部（3,670 条，尚未全部编年系地）；地名 54 条。

## 技术栈

pnpm workspace + TypeScript + Vite + React + Tailwind；地图用 Leaflet，底图在构建期烘焙为静态栅格与矢量，不用瓦片服务。分层铁律：`features/*` 互不引用、`shared/*` 不依赖 `features/*`。详见 [`docs/design/architecture.md`](docs/design/architecture.md)。

## 目录

```text
data/            数据（按来源分目录，与许可边界一致）
docs/            设计文档与参考资料（入口：docs/docs-map.md）
packages/web/    唯一应用包（页面、组件、烘焙与校验脚本）
```

## 本地跑起来

```bash
pnpm install
pnpm -F web dev          # 开发服务器（predev 自动同步编译数据）
pnpm -F web build        # 产物（tsc + vite）
pnpm -F web preview      # 本地预览产物
pnpm typecheck && pnpm lint && pnpm test && pnpm validate:data   # 检查链
```

底图资产已入库；需要重新烘焙时执行 `pnpm -F web bake:map`（会联网取地形瓦片与 Natural Earth 数据）。

## 数据来源与许可

- 词作底本：四库全书本词集（Kanripo 数字化，CC BY-SA 4.0），正文不改字；
- 地形：Terrarium DEM；水系与海岸线：Natural Earth 1:10m（公有领域）；
- 地名坐标：GeoNames CN 地名库（CC BY 4.0），逐条写进 `coord_source`；建置沿革一律回《宋史·地理志》；
- 每条记录自带 `source`，写原典而不写数据库名。

逐层来源、许可与禁止项见 [`docs/reference/data/00-index.md`](docs/reference/data/00-index.md) 与 [`docs/reference/data/forbidden.md`](docs/reference/data/forbidden.md)。

## 文档与状态

- 文档入口：[`docs/docs-map.md`](docs/docs-map.md)（设计、API、数据模型、参考资料、调研、UI 六类）
- 版本变更：[`CHANGELOG.md`](CHANGELOG.md)；未排期事项：[`docs/design/backlog.md`](docs/design/backlog.md)

**v0.0.1（2026-11-27）**：苏轼 13 站 / 20 首的编年系地图已上线；全站检索、专题页、多作者同看、图片导出留待后续。
