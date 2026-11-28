# 任务卡清单

> 本文件只放**进行中 / 待排期**的任务卡；卡完成后删除，实现记录只进 `CHANGELOG.md`。
> 不属于任务卡的事项（内容 / 功能 / 工程待办）登记在 [`backlog.md`](backlog.md)。

**当前 9 张卡（T1–T9），全部未开工。** v0.0.3 已发布（2026-11-28）。

## 1. 执行约束（每张卡都适用）

1. 交付物必须有**上限**：条数、时间或请求数，写进卡的验收。
2. **外部请求预算**：同一外部服务累计 ≤ 10 次；连续失败 2 次即停。批量任务必须分批、可中断、可缓存。
3. 禁止"先把全量管道搭完再说"：卡里写 50 条就只交 50 条。
4. 单条命令必须有自然终止条件；不允许开一个需要人工终止的长命令。
5. 卡外的东西写进 [`backlog.md`](backlog.md)，不要当场做。
6. **大卡必须分段**：一段一次 commit、每段可独立合并；跑不完时**交一个绿的部分并报明缺哪段**，不要留下红的树。
7. 验数不许靠"看起来对"：能用脚本复算的数字（条数、匹配率、覆盖）必须脚本复算，并在汇报里贴真实输出。

## 2. 唯一的阻塞项

**名胜点位源（9 条）**：赤壁、快哉亭、醉翁亭、超然台、岳阳楼、滕王阁、金山、采石矶、庐山。
GeoNames 对这 9 条无独立点位；Wikimedia 与 Overpass 在本项目网络不可达；OSM 的 ODbL 与地名库 CC BY 4.0 独立发布冲突（详见 [`../reference/data/gazetteer.md`](../reference/data/gazetteer.md) §3.1）。
拿到许可兼容且可达的源之前，这 9 条**不入库**；不得用邻近州府坐标代替。

## 3. 任务卡

### 依赖与并行

```text
串行：T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9
可并行：T6 / T7 / T8 在 T5 交付表单原语后，若各自只新增自己目录，可并行；
        首轮建议串行，先验证一套表单原语，再放开。
```

每张卡完成后跑一次总闸门：`pnpm typecheck && pnpm lint && pnpm test && pnpm validate:data`。
改动数据或类型时额外跑 `pnpm -F web build`。

---

### T1 · 抽取 `packages/shared`（纯重构，零行为变化）

- **范围**：新建 `packages/shared/{package.json,tsconfig.json}`；把 `packages/web/src/shared/types/data.ts` 与 `shared/lib/validate.ts` 原样迁入 `packages/shared/src/{types,lib}/`（包内改相对 import）；web 侧 17 处 `@/shared/{types/data,lib/validate}` 改 `@shared/*`；`packages/web/tsconfig.json`、`vite.config.ts`、`vite.content.config.ts` 加 `@shared/*` 别名；`pnpm install` 更新锁文件。
- **验收**：`pnpm typecheck && pnpm lint && pnpm test && pnpm validate:data` 全绿；`grep -r "@/shared/types/data\|@/shared/lib/validate" packages/web` 为空；`pnpm -F web build` 成功。
- **上限**：只搬这两个文件；不搬 `rhythmics` / `content-pages` / `timeline` / `url` / `load`；不改任何校验逻辑。
- **依赖**：无。

### T2 · `evidence` 字段落地

- **范围**：`types` 加 `WorkEvidence` 五值与 `Work.evidence`；`validateDataset` 加取值、`未编年 ⇒ 无 year`、`存疑|组词 ⇒ note` 三条；一次性迁移脚本按 `source[1]` **前缀**分类回填 110 条（自证 46 / 编年结论 45 / 组词 3 / 未编年 16 / 存疑 0）；`works` 测试夹具补字段。
- **验收**：迁移后 `pnpm validate:data` 0 错误；脚本复算计数与 `40-data-admin.md` §10.6 一致；`pnpm test` 绿；删掉任一条 `evidence` 会报错。
- **上限**：只做 `evidence`；不动词牌、不动正文、不改内容页。
- **依赖**：T1。
- **陷阱**：分类必须锚定前缀——`/自证/` 子串会命中 15 条「…无自证年份」，误得自证 61。

### T3 · 来源校验 `validateProvenance` + 修 15 条词牌不一致

- **范围**：新纯函数 `validateProvenance`（作品正文 ∈ 该作者底本；`rhythmic ∈ 登记表 key`；`rhythmic_raw` 与底本一致）；`validate-data.ts` 加载底本与登记表后调用；`rhythmics-map.ts` 加 `莎行 → 踏莎行` 归一；7 首繁体 `rhythmic` 改简体并补 `rhythmic_raw`。
- **验收**：`pnpm validate:data` 0 错误；登记表不再有 `莎行` 条目、`踏莎行` count 由 30 变 38；`南鄉子` 等 7 条归位；注入一条未登记词牌（如 `莎行`）与一条孤儿正文各报 1 条。
- **上限**：只处理这 15 条（7 + 8）；不做全量对校，不改底本原文。
- **依赖**：T2。

### T4 · `packages/admin` 骨架 + 只读 API + 安全

- **范围**：新包（`package.json` / `tsconfig.json` / `vite.config.ts` / `server/`）；Hono 挂 `configureServer`；`GET /api/dataset`、`GET /api/textbase/:authorId`、`GET /api/registry`；`server.host = 127.0.0.1`；根 `eslint.config.js` 忽略 admin；锁文件更新。
- **验收**：`pnpm -F admin dev` 起得来且只绑本机；三条 GET 返回正确条数（4/22/517）；`curl` 从非白名单 Origin 访问被拒；总闸门全绿。
- **上限**：只做 GET 与安全；不做 PUT、不做界面。
- **依赖**：T3。

### T5 · 编辑台界面壳（主题 + 5 屏导航 + 只读表）

- **范围**：复制 `shadcn-admin` 的布局与必要组件（侧栏 / 表格 / 输入 / 弹出层），剥掉 Clerk / axios / recharts / zustand；shadcn 语义色映射 `tokens.css`；5 屏路由与只读列表；加载/空/错误态。
- **验收**：5 屏可达并显示真实数据；主题为纸底墨字、圆角 0–2px；`pnpm -F admin typecheck` 与 `pnpm -F admin lint` 绿。
- **上限**：不做任何写入与表单提交。
- **依赖**：T4。

### T6 · 作品屏（晋升 + 表单 + 三态）

- **范围**：列表（作者/证据/是否系地/年份/正文检索）；晋升面板（已晋升按正文匹配置灰）；三态联动表单；`evidence` 必选；干支/年号提示；`PUT /api/dataset/works` 与两层校验闸门。
- **验收**：从底本晋升 1 首 → 填站点/年份/依据 → 保存 → `validate:data` 绿且 `git diff` 只含该条；重复晋升被拒；非法词牌被拒且文件未变。
- **上限**：只验收 1 首；不做批量。
- **依赖**：T5。

### T7 · 站点屏

- **范围**：按作者分组的列表 + 表单（地名选择器、区间、kind、note、source）；区间重叠就地提示；`PUT /api/dataset/stops`。
- **验收**：新增 1 站 → 挂 1 首作品 → 重叠区间被拒并指出冲突两条。
- **上限**：只验收 1 站。
- **依赖**：T6。

### T8 · 作者屏（含新增向导）

- **范围**：列表 + 表单；新增向导只列未被占用的底本文件，并提示同步 `TEXTBASE_TO_AUTHOR`；`PUT /api/dataset/authors`。
- **验收**：选已占用底本文件被拒；选未占用文件新增 1 位 → `pnpm -F web build` 成功且词人页生成。
- **上限**：只验收 1 位。
- **依赖**：T7。

### T9 · 校验屏 + 地名只读屏

- **范围**：两层 issue 总表（按实体/严重度分组、点击定位）；`places` 只读表（含被引用次数与「新增须核对」说明）。
- **验收**：注入 1 条错误 → 面板出现并可跳到对应记录；地名表条数与 `validate:data` 一致。
- **上限**：不做地名写入。
- **依赖**：T8。

## 4. 取卡方式

1. 从 [`backlog.md`](backlog.md) 选一项，按「垂直切片、可独立提交/验证/回滚」拆成卡，写进本节上方；
2. 卡里写清**范围 / 验收 / 上限**三件，验收要能一条命令或一次点击验证；
3. 做完删卡、补 `CHANGELOG.md`，并在相关设计文档里留结论（不留实现过程）。
