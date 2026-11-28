# 宋词舆图

拖动时间轴，看某个年代散落在宋境上的词；点开词人，重走他写词时走过的地方。

纯静态站点：无后端、无账号、无数据库，构建产物直接托管。**软性目标**是"一张能读的宋词地图"——不是全宋词数据库，也不是历史地理测绘成果。

线上：<https://whispering233.github.io/songci-atlas/>

## 现在能看到什么

- 宋境底图：DEM 地形晕渲、Natural Earth 河网与湖泊、海岸线、单一外轮廓（不绘现代国界与省界，也不绘并立政权）；
- 站点图层：按年段进出；跨作者视图把同一地名聚合成一个标记（「此地 N 人 · M 首」），作者轨迹只在单人模式下画成行迹；
- 内容页：词人索引（22 家）+ 129 个词牌页 + 词牌索引，构建期烤成静态 HTML、零客户端 JS；词人页按「已编年 / 只系地待年 / 未编年」三栏列作品；顶栏在舆图 / 词人 / 词牌 / 关于之间互跳；
- 时间轴三级粒度：年 / 十年 / 全宋；
- 地名面板：点地图上的标记进入反查，按作者分组列作品；点作品就地展开正文、小序、编年与出处；
- 深链：`?year` `?granularity` `?author` `?place` `?stop` `?span` 写回地址栏，刷新与后退一致。

当前数据规模：词人 4 位 / 50 站 / 110 首（苏轼 16 站 / 25 首、姜夔 13 / 30、李清照 7 / 17、辛弃疾 14 / 38）；词集底本 22 部（3,670 条，其余 18 家尚未编年系地）；地名 78 条；词牌登记表 516 条（604 种原字写法归一）。

## 技术栈

pnpm workspace + TypeScript + Vite + React + Tailwind；地图用 Leaflet，底图在构建期烘焙为静态栅格与矢量，不用瓦片服务。编辑台用同一套 Vite + React + Tailwind，Hono 只挂在 dev server 的 `/api`，不进站点产物。分层铁律：`features/*` 互不引用、`shared/*` 不依赖 `features/*`。详见 [`docs/design/architecture.md`](docs/design/architecture.md)。

## 目录

```text
data/              数据（按来源分目录，与许可边界一致）
docs/              设计文档与参考资料（入口：docs/docs-map.md）
packages/web/      站点应用包（页面、组件、烘焙与校验脚本）
packages/shared/   类型、两层校验、底本映射、干支/年号（web/admin 共用）
packages/admin/    本地数据编辑台（开发期，不进站点产物）
```

## 本地跑起来

```bash
pnpm install
pnpm -F web dev          # 开发服务器（predev 自动同步编译数据）
pnpm -F admin dev        # 本地数据编辑台（只绑 127.0.0.1，保存不自动提交）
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

**未发布**：词牌登记表 517 → 516（8 首「莎行」并入《踏莎行》）、词牌页 130 → 129；作品编年依据结构化；本地数据编辑台（开发期，不进产物）。

**v0.0.3（2026-11-28）**：全站顶栏（舆图 / 词人 / 词牌 / 关于）、词人索引页、单作者视图的「词人 ×」出口；内容页 154 个。

**v0.0.2（2026-11-28）**：跨作者分布与一地聚合、四家编年系地（50 站 / 110 首）、内容页与词牌索引、词牌登记表 517 个词牌。

**v0.0.1（2026-11-27）**：苏轼 13 站 / 20 首的编年系地图上线。

全站检索、专题页、多作者轨迹同图、图片导出留待后续。
