# 任务卡清单

> 本文件只放**进行中 / 待排期**的任务卡；卡完成后删除，实现记录只进 `CHANGELOG.md`。
> 不属于任务卡的事项（内容 / 功能 / 工程待办）登记在 [`backlog.md`](backlog.md)。

**当前 10 张卡：T01–T10。** 本轮不含结构性 UX 升级（播放 / 双层时间轴 / 移动端抽屉 / 圆点无障碍），它们已在 `backlog.md`。

**依赖顺序**（按「改动范围有交集即串行」判定）：

```text
T01 ∥ T02 → T04 → (T03 ∥ T05) → T07 → T06 → T08 → T09 → T10
```

T04 改动 `packages/web/src/**` 的 import 说明符，与其余各卡都有文件级交集，因此必须先去。T09 与 T10 都改 `App.tsx` / `App.module.css`，串行。

## 1. 执行约束（每张卡都适用）

1. 交付物必须有**上限**：条数、时间或请求数，写进卡的「上限」。
2. **外部请求预算**：同一外部服务累计 ≤ 10 次；连续失败 2 次即停。批量任务必须分批、可中断、可缓存。
3. 禁止"先把全量管道搭完再说"：卡里写 50 条就只交 50 条。
4. 单条命令必须有自然终止条件；不允许开一个需要人工终止的长命令。
5. 卡外的东西写进 [`backlog.md`](backlog.md)，不要当场做。
6. **大卡必须分段**：一段一次 commit、每段可独立合并；跑不完时**交一个绿的部分并报明缺哪段**，不要留下红的树。
7. 验数不许靠"看起来对"：能用脚本复算的数字（条数、匹配率、覆盖）必须脚本复算，并在汇报里贴真实输出。
8. 在托管 worktree 中若嵌套 `pnpm` 报 `ERR_PNPM_UNSAFE_TASK_RUN_STATE_PATH`（node_modules 为符号链接所致），改用 `pnpm -C packages/web run <script>` 与逐包 `tsc --noEmit -p <tsconfig>` 等价执行，并在汇报里写明用了哪个入口。
9. 每张卡完成前跑一次总闸门：`pnpm typecheck && pnpm lint && pnpm test && pnpm validate:data`；改动样式、内容页或 `packages/shared` 时额外跑 `pnpm -F web build`。
10. **UI 类验收一律交给 `ui-verifier` subagent 实测**，卡内写明操作次数与截图张数上限；不在主会话里堆截图。

## 2. 任务卡

### T01 清理一次性脚本与过期注释

- **目标**：仓库里不再有已完成的一次性迁移脚本；`import-kanripo.ts`、`app.ts`、`era.ts` 的注释与实现一致，且 `era.ts` 不再有 no-op 表项。
- **改动范围**：删除 `packages/web/scripts/migrate-evidence.ts`；`packages/web/scripts/import-kanripo.ts`（仅注释）、`packages/admin/server/app.ts`（仅注释）、`packages/shared/src/lib/era.ts`（删自映射表项）。不改任何数据、校验规则与解析行为。
- **依赖**：无
- **上限**：删 1 个文件、改 3 处注释、删 1 个表项；不新增文件。
- **验收**：
  1. `git grep -n "migrate-evidence" packages/ docs/` 0 命中
  2. `import-kanripo.ts` 第 209 行注释与第 210 行阈值（`> 10`）一致，并写明 10 的来源；`era.ts` 无自映射表项
  3. `pnpm typecheck && pnpm lint && pnpm test` 绿
- **回滚**：`git revert <sha>`；无数据迁移
- **参考**：[`backlog.md`](backlog.md)、`packages/web/scripts/import-kanripo.ts:209-210`、`packages/admin/server/app.ts:200`

### T02 作品三态单一实现

- **目标**：`workState` 只有一份实现，且以 `stop` 为主键（未系地 ⟺ 无 `stop`），web 与编辑台结论不再分叉。
- **改动范围**：新增 `packages/shared/src/lib/work-state.ts`；`packages/web/src/shared/lib/content-pages.ts`、`packages/admin/src/lib/work.ts` 改为引用；新增 `packages/web/tests/work-state.test.ts`。不改三态定义本身。
- **依赖**：无
- **上限**：1 个新文件 + 2 处引用 + ≤6 条用例。
- **验收**：
  1. `git grep -nE "(function|const) workState" packages/` 只有 1 处定义
  2. 用例覆盖：`{year:1100}`（无 stop）→ `undated`；`{stop:"x"}` → `placedUndated`；`{stop:"x",year:1100}` → `dated`
  3. `pnpm typecheck && pnpm test && pnpm validate:data` 绿
- **回滚**：`git revert <sha>`；无数据迁移
- **参考**：[`../db/schema.md`](../db/schema.md) §5、`packages/shared/src/lib/validate.ts:218-236`

### T03 地图与时间轴可读性修复

- **目标**：时间轴刻度满足 `DESIGN.md` 的字号与对比度下限；地图容器对读屏可见；键盘焦点落到地名注记时看得见；地图上的浅色压底不再用纯白。
- **改动范围**：`packages/web/src/features/map/MapCanvas.tsx`、`MapCanvas.module.css`、`packages/web/src/features/timeline/Timeline.module.css`、`packages/web/src/shared/styles/tokens.css`（新增 `--text-label: 12px`）。不删 `styles.scopeName`（随 T07 的顶栏改造一起处理）。
- **依赖**：T04
- **上限**：4 个文件、≤2 处色值字面量、1 组浏览器验证（≤6 次操作、≤2 张截图）。
- **验收**：
  1. `git grep -n "0.68rem" packages/web/src/features/timeline` 0 命中；`git grep -nE "^\s*color: var\(--color-ink-faint\)" packages/web/src/features/timeline` 0 命中（只收紧文字色，`border-color` 不动）
  2. 地图容器有 `role="region"` 且 `aria-label` 非空；Tab 到地名注记时出现 2px 朱砂外框（`ui-verifier` 实测，1 张截图）
  3. `git grep -nE "#fff|#ffffff|#332|#9d2b1f" packages/web/src/features/map` 0 命中；外层描边用 `var(--color-paper)`
  4. `pnpm -F web build` 绿
- **回滚**：`git revert <sha>`；无数据迁移
- **参考**：[`../ui/DESIGN.md`](../ui/DESIGN.md) §1 §2 §5、[`20-map.md`](20-map.md) §8

### T04 packages/shared 真包化

- **目标**：`@songci/shared` 是真实 workspace 依赖（`exports` + `workspace:*`），全仓引用写法只有一种；`admin/server/app.ts` 是唯一保留相对路径的例外并写明原因。
- **改动范围**：`packages/shared/package.json`、`packages/web/package.json`、`packages/admin/package.json`、`packages/web/{vite.config.ts,vite.content.config.ts,tsconfig.json}`、`packages/web/src/**`、`packages/web/scripts/**`、`packages/web/tests/**`、`packages/admin/src/**`、`packages/admin/server/app.ts`（仅注释）、`pnpm-lock.yaml`。**只改 import 说明符与包元数据**，不改任何运行逻辑。
- **依赖**：T02（同改 `content-pages.ts` 与 `admin/lib/work.ts`）
- **上限**：import 改写 ≤60 处；`pnpm install` 1 次；admin API 探针 1 次。
- **验收**：
  1. `git grep -n "@shared/" packages/` 0 命中；`git grep -n "shared/src" packages/admin/server/app.ts` 恰 4 处且文件头写明「Vite 解析器就绪前 import，alias 不生效」
  2. `pnpm install --frozen-lockfile` 绿；`pnpm typecheck && pnpm lint && pnpm test && pnpm validate:data` 绿
  3. `pnpm -F admin dev` 起得来；带 `X-Admin-Request: 1` 的 `GET /api/dataset` 返回 200（**上限 1 次请求**）
  4. `pnpm -F web build` 绿；`dist/author/sushi/index.html` 仍只链 1 张样式表、`<script` 计数 0
- **回滚**：`git revert <sha>`（含 lockfile）；无数据迁移
- **参考**：[`architecture.md`](architecture.md) §2、[`40-data-admin.md`](40-data-admin.md) §8

### T05 常量、门槛、形状、IO 单一源

- **目标**：年份边界、词牌建页门槛、四类数据形状、脚本 IO、底本映射、年份区间格式化、端口/请求头/站点基址各只有一处定义。
- **改动范围**：`packages/shared/src/{types/*,lib/*}`、`packages/web/scripts/{_io.ts(新增),build-content.ts,build-rhythmics.ts,validate-data.ts,sync-data.ts}`、`packages/web/site.config.ts`（新增）、`packages/web/src/shared/lib/{url.ts,rhythmics.ts,content-pages.ts,timeline.ts}`、`packages/web/src/content/pages.tsx`、`packages/web/src/features/timeline/Timeline.tsx`、`packages/admin/src/{components/*,lib/*}`、`packages/admin/server/app.ts`。不改任何校验规则或数据。
- **依赖**：T04
- **上限**：9 项单一化，每项定义点收敛到 1 处；不改断点、不改样式、不改校验规则。
- **验收**：
  1. `git grep -nE "export const YEAR_(MIN|MAX)" packages/` 恰 1 处；`git grep -nE "\b(960|1279)\b" packages/web/src packages/admin/src packages/web/scripts` 只余时间轴中间锚点（1060/1127/1180）与测试
  2. `git grep -n "count < 5\|count >= 5" packages/` 0 命中；`RHYTHMIC_PAGE_MIN_COUNT` 被 3 处引用
  3. `readJson` 与 `repoRoot` 的定义只出现在 `packages/web/scripts/_io.ts`
  4. `pnpm validate:data` 的计数输出与改动前逐字一致；`pnpm typecheck && pnpm lint && pnpm test` 绿
- **回滚**：`git revert <sha>`；无数据迁移
- **参考**：[`architecture.md`](architecture.md) §2、[`30-content-pages.md`](30-content-pages.md) §2

### T07 共享导航组件与样式原子化

> 编号顺序保留（T06 依赖本卡），执行顺序见文首依赖图。

- **目标**：导航的 DOM、CSS 与链接表各只有一份（三条构建支线共用）；注记文字、链接、分隔线三类视觉语义各只有一处定义；导航在小屏折行。
- **改动范围**：新增 `packages/web/src/shared/components/SiteNav.tsx`、`packages/web/src/shared/lib/site-nav.ts`（`SiteNavHrefs` + `SITE_NAV` + `navHrefsFrom(PagePaths)`）、`packages/web/src/shared/styles/{site-head.css,base.css}`；`packages/web/src/App.tsx`（含删 `styles.scopeName`）、`about.tsx`、`content/pages.tsx`、`App.module.css`、`about.module.css`、`content/content.css`、`shared/styles/tokens.css`（新增 `--radius-1`/`--shadow-panel`/`--rule`/`--rule-soft`）、`styles/global.css`。
  边界：组件**只管导航条**，不管各页的顶栏容器与宽度（三处栅格不同：地图页 `grid` 三列且无 `max-width`、内容页 `flex` + `44rem`、关于页 `flex` + 外壳 `52rem`）。容器与副标题留在各页，品牌位也不进组件（地图页是 `<h1>` + 作用域按钮，内容页/关于页是 `<a class="site__brand">`，只共享类名）。
  签名：`SiteNav({ hrefs, current, self? })`，`current ∈ map|poets|rhythmics|about`。`self` 表示「当前页即该栏目自身」：是则渲染 `<span aria-current="page">`（不导航，避免点「舆图」丢掉查询串），否则渲染 `<a aria-current="true">` 指回栏目索引。
- **依赖**：T03（同改 `tokens.css`）、T04（包名引用）
- **上限**：3 个新文件 + 8 个既有文件；≤4 组浏览器验证（每组 ≤4 次操作、共 ≤5 张截图）。
- **验收**：
  1. `git grep -nE "siteNav|navLink|site__head|site__brand|site__nav" packages/web/src` 中，除 `shared/components/SiteNav.tsx` 与 `shared/styles/site-head.css` 外 0 命中
  2. `pnpm -F web build` 后 `dist/index.html`、`dist/about.html`、`dist/author/sushi/index.html` 三处的**导航条**结构与类名一致，且**各页顶栏容器的栅格与宽度不变**（与改前截图对比，只允许导航链接自身 ≤1px 位移）；内容页仍只链 1 张样式表
  3. 四个位置的 `aria-current` 各验一次（地图页「舆图」为 `page` 且是 `span`；词人页「词人」为 `true` 且是 `a`；词牌页「词牌」同；关于页「关于」为 `page`）；375px 宽下导航折行不溢出（`ui-verifier` 实测，共 5 张截图）
  4. `git grep -cE "var\(--rule\)|var\(--rule-soft\)" packages/web/src` ≥ 8（分隔线确实走了 token）；`git grep -cE "^\s*color: var\(--color-ink-soft\)" packages/web/src -- "*.css"` 比改动前下降（重复的次要文字色被 `.note` 收掉）
- **回滚**：`git revert <sha>`；无数据迁移
- **参考**：[`architecture.md`](architecture.md) §4、[`../ui/DESIGN.md`](../ui/DESIGN.md) §4 §6

### T06 断点对齐与 Tailwind 显式化

- **目标**：断点只有两个阈值且写法统一（`(width < 1200px)` / `(width < 640px)`）；Tailwind 的依赖从一句 `@import "tailwindcss"` 变成两个具名 import。
- **改动范围**：`packages/web/src/App.module.css`、`packages/web/src/features/timeline/Timeline.module.css`、`packages/web/src/content/content.css`、`packages/web/src/styles/global.css`、`packages/web/src/shared/styles/site-head.css`（只改它的 `@media` 写法，由 T07 新建）。不改任何布局规则本身。
- **依赖**：T07（`about.tsx` 的 `mx-auto` 必须先由 T07 收进 CSS，否则去掉 utilities 层会破版）、T03
- **上限**：4 个文件、4 处 `@media`、2 处 import 改写。
- **验收**：
  1. `git grep -n "@media" packages/web/src` 5 处（含 T07 新建的 `site-head.css`），阈值为 `(width < 1200px)` 与 `(width < 640px)`，无 `1199px` / `40rem` / `768`
  2. `git grep -n '@import "tailwindcss"' packages/web/src` 0 命中；`theme.css` 与 `preflight.css` 各 2 处
  3. `pnpm -F web build` 绿；`dist/assets/content-*.css` 体积变化 ≤ ±5%；关于页布局无变化（`ui-verifier` 1 张截图）
- **回滚**：`git revert <sha>`；无数据迁移
- **参考**：[`../ui/DESIGN.md`](../ui/DESIGN.md) §6、[`architecture.md`](architecture.md) §4

### T08 间距归一、字族去重与编辑台字阶

- **目标**：站点侧结构性间距全部走 `--spacing-*`，行内微调按规则保留；冗余 `font-family` 去掉；编辑台不再出现 `text-[Npx]` 任意值。
- **改动范围**：`packages/web/src/App.module.css`、`Timeline.module.css`、`features/work/WorkRow.module.css`、`about.module.css`、`packages/admin/src/index.css`、`packages/admin/src/components/*.tsx`、`packages/admin/src/screens/*.tsx`。**不动** `MapCanvas.module.css`（其 `font-family` 是竖排图面元素的例外）、不改布局结构、断点与内容页样式。
- **依赖**：T06（同改 `App.module.css` / `Timeline.module.css`）、T07（同改 `about.module.css`）
- **上限**：站点 4 个文件、admin 全量 ≤60 处 arbitrary 值；≤4 组浏览器验证（共 ≤4 张截图）。
- **验收**：
  1. `git grep -nE "(padding|margin|gap)[^:]*:\s*[0-9.]+rem" packages/web/src` 只剩行内微调，且每个文件取值 ≤2 种（清单贴进汇报）
  2. `git grep -cE "text-\[1[0-9]px\]" packages/admin/src` 0 命中
  3. `git grep -c "font-family: var(--font-serif)" packages/web/src` 只剩 `content.css` 的 `html` 基准与 `MapCanvas.module.css` ×2（`:28` 竖排地名、`:45` 年份小字，图面元素例外）
  4. 1920 / 1440 / 768 / 375 四档与改前逐屏对比，位移 ≤4px（4 张截图）；`pnpm -F admin lint` 绿
- **回滚**：`git revert <sha>`；无数据迁移
- **参考**：[`../ui/DESIGN.md`](../ui/DESIGN.md) §2 §4、[`40-data-admin.md`](40-data-admin.md) §7

### T09 UX 补完：导航、空态、加载态

- **目标**：作者模式时间轴收窄到其创作区间；单作者视图可上一站/下一站；侧栏作者名可进词人页；首屏右栏不再空着；载入与失败都有可操作反馈。
- **改动范围**：`packages/web/src/App.tsx`、`App.module.css`、`packages/web/src/shared/lib/url.ts`（只新增派生函数，**不改** `parseState` 签名）。不改地图图层与内容页。
- **依赖**：T05（年份常量）、T08（同改 `App.module.css`）
- **上限**：3 个文件、≤8 条验收项；≤2 组浏览器验证（共 ≤3 张截图、≤12 次操作）。
- **验收**：
  1. **区间回退规则**：`span = birth ?? 首站 from` 到 `death ?? 末站 to`。`/?author=sushi` 得 1037–1101；`/?author=liqingzhao`（无 `death`）得 1084–末站 `to`。URL 带显式 `span` 时以 `span` 为准
  2. 侧栏出现「上一站/下一站」；连点两次后 `stop` 从 1 变 3，`year` 等于该站起始年；跨作者视图无此按钮；**不绑定全局 ←/→**
  3. 首屏（无参数）右栏显示站点 / 作品 / 作者三个数与两个入口（1 张截图）
  4. 让 `data/works.json` 失败 1 次（`ui-verifier` 拦截该请求）：显示「重试」，点击后恢复
  5. 侧栏作者名是 `<a href="author/{id}/">`，不是纯文本
- **回滚**：`git revert <sha>`；无数据迁移
- **参考**：[`20-map.md`](20-map.md) §5、[`../api/url-protocol.md`](../api/url-protocol.md) §2

### T10 URL 降级提示与地图语义修正

- **目标**：非法深链不再静默降级（`year` 越界、`stop` 越界、生卒年外、`author`+`place` 互斥）；空心标记同时表达「当前年段无作品」与「年不确定」。
- **改动范围**：`packages/web/src/shared/lib/url.ts`（新增 `readState`，`parseState` 保留）、`App.tsx`、`App.module.css`、`features/map/MapCanvas.tsx`、`packages/web/tests/url.test.ts`（**只新增用例，既有用例不改**）。
- **依赖**：T03（同改 `MapCanvas.tsx`）、T09（同改 `App.tsx` / `App.module.css`）
- **上限**：5 个文件、新增 ≥4 条用例；≤4 次浏览器验证（共 ≤4 张截图）。
- **验收**：
  1. `?year=9999` → 页头一行提示，地址栏被规范为 `?year=1279`（`serializeState` 会省略 implied 的 `granularity=year`，见 `url.ts:71-78`）；`?year=abc` → 视为未写 year（**不提升粒度**），规范形式回到 `?`，同样给提示
  2. `?author=sushi&stop=99` → 回落到第 1 站并提示；`?author=sushi&place=huangzhou` → 提示「地名筛选未生效」
  3. `?author=sushi&year=1200`（超出卒年 1101）→ 提示「该年不在其生卒年内」
  4. `pnpm test` 绿，新增 ≥4 条用例；`pnpm -F web build` 绿
- **回滚**：`git revert <sha>`；无数据迁移
- **参考**：[`../api/url-protocol.md`](../api/url-protocol.md) §3、[`20-map.md`](20-map.md) §4

## 3. 取卡方式

1. 从 [`backlog.md`](backlog.md) 选一项，按「垂直切片、可独立提交 / 验证 / 回滚」拆成卡，写进 §2；
2. 卡里写清**范围 / 验收 / 上限**三件，验收要能一条命令或一次点击验证；
3. 做完删卡、补 `CHANGELOG.md`，并在相关设计文档里留结论（不留实现过程）。
