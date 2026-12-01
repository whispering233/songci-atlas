# 架构设计

## 1. 技术栈选型

| 层 | 选型 | 理由 |
| :--- | :--- | :--- |
| 包管理 | pnpm workspace | 单仓多包，为将来的服务端/共享包预留 |
| 语言 | TypeScript（strict） | 数据密集项目，类型是第一道防线 |
| 构建 | Vite | 开发期 HMR、构建期 asset hash，生态成熟 |
| 视图 | React | 面板与卡片是典型的组件化 UI |
| 样式 | Tailwind CSS 4 + CSS Modules | 站点侧 Tailwind 只提供 `@theme` 编译与 preflight，**不写 utility**；组件样式归 CSS Modules |
| 地图 | Leaflet（自托管，不用 CDN） | 数据量小；纸感、墨线、竖排文字恰是 DOM 层强项 |
| 测试 | vitest | 与 Vite 同源，零额外配置摩擦 |
| 校验 | 自写数据校验脚本 + ESLint | 数据错误是本项目主要 bug 来源 |
| 托管 | GitHub Pages（Actions 发布）；Cloudflare 待稳定后评估 | 纯静态、零额外账号；无 CDN 调优与平台侧回滚 |

**不做的事**：不引入**运行时**服务端、不引入数据库、不引入 SSR 框架、不使用地图 CDN；**站点产物**不引组件库（开发期编辑台 `packages/admin` 按 shadcn 语义自建组件，色值走自己的 `@theme`，见 [`40-data-admin.md`](40-data-admin.md)）。

## 2. 分包方案

当前三个包：站点、数据层、开发期编辑台；其余为将来预留（同级并列，不引入 `apps/` 一层）：

```text
packages/
├── web/          现在：静态站点（含数据管线脚本）
├── shared/       现在：数据层（类型、校验、底本映射），web 与 admin 共用
├── admin/        现在：开发期数据编辑台（Vite + Hono，dev-only，不进产物）
├── client/       将来：另一个前端应用（如有需要）
├── server/       将来：服务端（如有需要）
├── db/           将来：数据模型与迁移
└── tools/        将来：从 web/scripts 抽出的烘焙与数据管线
```

**包依赖链（当前）**：`@songci/shared → (无)`；`web → @songci/shared + (leaflet, react, react-dom)`；`admin → @songci/shared + (hono)`（开发期专用，站点构建不依赖它）；开发期 `web → (vite, typescript, vitest, tailwindcss)`。

`@songci/shared` 是**真 workspace 包**，不是目录约定：`exports` 直接指向 `src/**/*.ts`（不产出 dist、无构建步骤），两个消费方在 `package.json` 里声明 `"@songci/shared": "workspace:*"`。因此 `pnpm -r` 的拓扑、`--filter ...^...`、以及静态检查工具都能看见这条边。

**引用写法只有一种**：`@songci/shared/<子路径>`（如 `@songci/shared/lib/validate`）。不再设 `@shared` alias；唯一例外是 `packages/admin/server/app.ts`——它被 `vite.config.ts` 在 Vite 解析器就绪前 import，`resolve.alias` 尚未生效，必须用相对路径。

**包依赖链（约束）**：`shared` 不得依赖任何应用包；`server` 与 `web` 不得互相依赖；`web` 与将来的 `client` 只经 `shared` 共享代码。

## 3. web 包内部结构

```text
packages/web/
├── public/            直接发布的静态资源
│   ├── assets/        烘焙产物（地形、纸纹、图标、字体子集）
│   └── data/          运行时 fetch 的数据（地名、站点、词人）
├── src/
│   ├── features/      按功能切分：地图、时间轴、面板、作品卡
│   ├── shared/        web 内部无副作用层
│   │   ├── components/  跨页面复用的展示组件（如导航条 SiteNav）
│   │   ├── lib/         纯函数（URL 协议、可见性、标签格式）
│   │   └── styles/      tokens.css + base.css + site-head.css（普通类名，跨支线共用）
│   ├── content/       内容页（词人 / 词牌）构建期渲染，零客户端 JS
│   └── styles/        全局样式入口（token 唯一位于 `src/shared/styles/tokens.css`）
├── scripts/           构建期 Node 脚本（烘焙、数据管线、校验），不进产物
└── tests/             vitest
```

## 4. 三条分层铁律

1. **单向依赖**：`features/*` 之间不得互相 import；`shared/*` 不得 import `features/*`。跨功能通信只能通过 `shared` 提供的纯函数与类型。用 ESLint `no-restricted-imports` 强制。
2. **地图层不参与 React 渲染循环**：地图实例是外部可变对象，由单一组件持有并订阅状态变化；不得让地图状态随每次渲染重建。
3. **样式归位**：视觉样式一律写在组件的 `*.module.css`；Tailwind utility **只允许布局类**（flex/grid/gap/order/position），禁止用 utility 写色彩、字体、边框、阴影。

   **跨构建支线的样式例外**：全站顶栏同时出现在 SPA（地图页）、SSR 静态页（153 个内容页）与独立入口（关于页）三条构建支线上。内容页零客户端 JS、**只链一张样式表**（`scripts/build-content.ts` 按 manifest 键取哈希文件名），CSS Modules 的哈希无法跨支线对齐，因此**普通类名样式表只允许两个文件**：`src/shared/styles/site-head.css`（导航与品牌）与 `src/shared/styles/base.css`（`html` 基准 + 原子类），两者由 `global.css` 与 `content.css` 各 `@import` 一次。其余组件一律用 CSS Modules；组件要用原子类时写 `className="note"` 这样的字面类名，这是唯一允许的例外。

   **原子类**：跨组件重复的视觉语义收进 `src/shared/styles/base.css`（普通类名，由 `global.css` 与 `content.css` 各 `@import` 一次）——`.note`（次要文字：`--ink-soft` + `--text-note` + `--leading-ui`）、`.link` / `.link--quiet`（朱砂链接 / 次要链接）、`.rule` / `.rule-soft`（`--ink-faint` / `--paper-deep` 分隔线）。它们是**视觉语义**，不是 utility：不写布局、不带响应式前缀。

   **断点**：media query 不接受 `var()`，所以断点不能 token 化；一律用 MQ4 range 语法 `(width < 1200px)`，改动须同时改 **5 个** `@media`（`App.module.css` ×2、`Timeline.module.css`、`content.css`、`site-head.css`，见 [`../ui/DESIGN.md`](../ui/DESIGN.md) §6）。

   **唯一例外**：开发期编辑台 `packages/admin` 可用 Tailwind utility 写色值（其组件按 shadcn 语义**自建**，不引 Radix），但色值只能取自它自己的 `@theme`（与站点 `tokens.css` 手工同源，见 [`40-data-admin.md`](40-data-admin.md) §7）；该包不进站点产物。

## 5. 数据加载策略

数据量小（全量 < 2 MB），运行时一次并行 fetch 后建内存索引（按年 / 按十年 / 按作者 / 按地点）。首版不分片、不进 Web Worker。若二期数据量翻倍，再按年分片。

数据按**来源**分目录（与许可边界一致），不按功能分目录。两个目录是"构建输入 → 发布位置"的关系：源数据在仓库下方按来源存放，构建后合并发布到静态资源目录的 `data/`。

```text
data/compiled/    自建（可自由许可）
data/cbdb/        CBDB 衍生（NC-SA，可整目录丢弃）
data/geometry/    自绘疆域与水系
```

## 6. 状态与路由

**URL 是可分享状态的唯一事实来源**。状态集合共六项：年份、粒度、作者、地点、站点序号、时间区间；其余 UI 状态（悬停、面板开合、滚动位置）留在组件内。

- 使用查询参数而非路径参数：静态托管的 SPA 无需 `_redirects` 回退规则；
- 序列化与解析是纯函数，可单测；
- 交互变更经节流写入 URL。

## 7. 构建与交付

| 环节 | 位置 | 触发 |
| :--- | :--- | :--- |
| 类型检查 / lint / 单测 / 构建 / 数据校验 | GitHub Actions `ci` | PR 与 push |
| 发布 | GitHub Actions `deploy` | push 主分支 |
| 版本说明 | GitHub Actions `release` | push `v*` 标签 |

约定：pnpm 版本以根 `package.json` 的 `packageManager` 为单一事实源，工作流中不写死版本；Node 版本在仓库内声明；`pnpm install --frozen-lockfile` 为 CI 安装方式。

## 8. 版本管理

发布节奏缓，版本号只在真正对外发布时抬；变更记录按 Keep a Changelog 维护，任务卡语义不进入变更记录。
