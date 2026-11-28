# 数据编辑台（本地 dev-only）

> 只在本机运行、不进构建产物、不部署。目标是压低"录入一家词人"的成本与错误率，不改变站点运行时形态。
> 决策见 `00-master-design.md` D23–D27；字段口径见 [`../db/schema.md`](../db/schema.md)。

## 1. 定位

| 项 | 内容 |
| :--- | :--- |
| 是什么 | 开发期工具：编辑 `data/compiled/` 四个 JSON，保存前跑两层校验 |
| 不是什么 | 不是运行时服务端（D10「不引服务端」仍成立）、不是 CMS、不是校勘工具 |
| 为什么需要 | 手工改 JSON 已产生两类**未被守住的错误**：① **7 首**作品的 `rhythmic` 用了底本繁体（`南鄉子`/`水調歌頭`/`永遇樂`/`念奴嬌`/`定風波`/`臨江仙`），违反 D20「简体规范名」却通过校验；② 底本把 **8 首**《踏莎行》的词牌脱成「莎行」（姜夔 1、张孝祥 7），登记表因此多出一个伪词牌并已建页（线上 `/rhythmic/suo-xing/` 列 7 首），而《踏莎行》正名页少收这 7 首 |

## 2. v1 范围

| 实体 | 可编辑 | 只读 | 说明 |
| :--- | :--- | :--- | :--- |
| `authors` | `name` `aliases` `birth` `death` `birth_precision` `dynasty_stage` `bio_short` `source` | `id`（由底本映射决定，之后只读） | 新增作者要求底本文件已存在 |
| `stops` | `place` `from` `to` `precision` `kind` `note` `source` | `id`（自动生成） | 地名从库中选，不可新建 |
| `works` | `stop` `year` `evidence` `note` `source[1..]` | `id`、`rhythmic`、`rhythmic_raw`、`mode`、`preface`、`text`、`source[0]`、`reviewed` | 正文、词牌与宫调均来自底本；`precision` 由三态推导，不单独填，见 §3.3 |
| `places` | — | 全部 | 只读；新增地名仍走脚本/PR |

**不做**：校勘、删除、批量导入导出、多用户、手打正文、新建地名、编辑 `textbase`。

## 3. 三个端到端动作

### 3.1 新增作者

- **前置**：`data/textbase/{file}.json` 已存在，且已在 `packages/shared/src/lib/textbase.ts` 的 `TEXTBASE_TO_AUTHOR` 登记 `file → authorId`。构建期 `resolveTextbaseAuthors` 强制 `authors.json` 与底本文件一一对应，无底本的词人不能先建档案；未登记的底本文件会直接报错。
- **步骤**：选一个未被占用的底本文件（向导只列未建档的底本）→ `id` 由 `TEXTBASE_TO_AUTHOR` 决定、只读（如 `baishi` → `jiangkui`；要与文件名不同，先改映射并重启）→ 填常用名、生卒与 `birth_precision`、`dynasty_stage`、`bio_short`（≤120 字）、`source`。
- **闸门**：`id` 不与既有重复；底本文件未被其他作者占用；`source` 只能是原典；`id` 必须有对应底本文件（否则构建期 `resolveTextbaseAuthors` 报错）。

### 3.2 新增站点

- **步骤**：选作者（建后不可改）→ 选地名（按宋名/今名/别名搜索，显示宋名 · 今名 · 层级）→ 填 `from` / `to`（单年时相等）→ 选 `precision` 与 `kind` → 写 `note`（分段依据）与 `source`（原典，必填）。
- **闸门**：同作者同地名的年段不重叠（同地去而复返须另立一站并在 `note` 写明分段依据）；年份在 960–1279；`source` 原典。
- **id**：`{author}-{place}-{from}`，冲突时追加 `-2`；建成后不改名（`id` 是不透明主键）。

### 3.3 晋升作品（作品的唯一入口）

1. 选作者 → 拉该作者底本条目（只读）；
2. 列表标出「已晋升」：由**正文精确匹配**实时判定，不落字段；
3. 选一条 → 生成草稿：`text` / `preface` / `mode`（底本有则带入）/ `source[0]`（含卷次）原样带入；`rhythmic` 取登记表归一结果；`rhythmic_raw` 存底本原字；`source[1]` 先置「编年依据待补」，保存时按 `evidence` 补前缀；
4. **词牌只读**：`rhythmic` 由底本经登记表归一得到。底本词牌脱误（如 8 首《踏莎行》脱成「莎行」）在 `rhythmics-map.ts` 的 `RAW_SPELLINGS` 修正后重跑 `build:rhythmics`，不在晋升时改选——否则「登记表 ↔ 底本」不再一一对应。正文与小序（`text` / `preface`）同样只读；
5. 填 `stop`（该作者的站点）、`year`、`evidence`、`note`；`precision` 由三态推导（未系地 / 只系地 = `uncertain`，已编年 = `year`，`month` 保留）；切到「已编年」时若依据仍是「未编年」，自动改为「编年结论」；
6. 保存 → 两层校验 → 落盘。

- **闸门**：正文必须存在于该作者底本；同一正文不得重复晋升；`year` 必须落在所属站点区间内；`precision = uncertain` 时无 `year`。

## 4. 校验分层

| 层 | 纯函数 | 依赖 | 查什么 |
| :--- | :--- | :--- | :--- |
| L1 数据集 | `validateDataset` | 四个数组 | id 唯一、引用存在、枚举合法、三态与年份自洽、站点区间不重叠、出处非空且非数据库名 |
| L2 来源 | `validateProvenance` | 底本 3,670 条 + 词牌登记表 516 条 | 作品正文 ∈ 该作者底本；`rhythmic ∈ 登记表 key` 且**必须等于底本原字的归一结果**（无 note 豁免）；`rhythmic_raw` 与底本原字一致 |

- 两层都是纯函数，脚本（`validate:data`）与编辑台共用同一份实现，规则不写两遍。
- L2 依赖约 1.4 MB 底本，**不并入 L1**：只校验数据集时不该被迫加载底本。
- 保存前必须两层全绿；错误以 `works[3].year` 这样的路径返回；保存面板展示前三条，校验屏按 `path` 跳到对应实体并高亮该行。
- 底本切分异常（约 0.8%）属于 L2 无法判定的情形：L2 只保证"与底本一致"，不保证"底本本身正确"。

## 5. 写入模型

| 项 | 决定 |
| :--- | :--- |
| 接口 | `GET /api/dataset`、`GET /api/textbase/:authorId`、`GET /api/registry`、`PUT /api/dataset/:entity` |
| 单位 | 整文件替换：服务端读盘上四个数组 → 用请求数组替换目标实体 → 两层校验 → 只写目标文件 |
| 原子性 | 同目录临时文件 + rename；`EPERM` / `EBUSY` 重试带超时 |
| 格式化 | 2 空格缩进、文件末换行；对象键序沿用读入顺序，新记录按字段顺序；新记录追加到数组末尾 |
| 并发 | 单机单人，不做版本号与文件锁 |
| git | **不自动提交**；保存后界面显示 `git diff --stat`，提交由人做 |
| 失败 | 校验不过则不落盘，返回 issue 列表；写盘异常保留原文件 |

## 6. 安全边界

1. 只绑 `127.0.0.1`，启动时打印「仅本机可访问」；
2. `PUT` 校验 `Origin` / `Host` 白名单（`localhost` / `127.0.0.1`），并要求自定义头 `X-Admin-Request: 1`；
3. 写接口**只挂在 `packages/admin` 的 dev server**；`pnpm -F web dev` 永远只读；
4. 写入路径白名单：仅 `data/compiled/{authors,places,stops,works}.json`；
5. 拒绝非 `application/json`，限制请求体大小；
6. 不用 `--host`，不监听 `0.0.0.0`。

## 7. 界面

| 屏 | 内容 |
| :--- | :--- |
| 作品 | 左列表（年份 / 作者 / 词牌 / 站点 / 依据 / 备注 / id；作者筛选，词牌、小序与正文检索；站点列显示「未系地」）+ 右表单；正文、小序、宫调只读并保持底本原字 |
| 站点 | 按作者分组；地名选择器显示「宋名 · 今名 · 层级」；区间重叠就地提示 |
| 作者 | 列表 + 表单 + 新增向导（只列未被占用的底本文件；`id` 由 `TEXTBASE_TO_AUTHOR` 决定，建后只读） |
| 地名 | 只读表：宋名 / 今名 / 坐标 / 层级 / 路 / 出处 / 被引用次数；页头说明「新增地名须过坐标与沿革核对」 |
| 校验 | 两层 issue 总表（级别 / 路径 / 说明）；可定位的行点击跳到对应屏并高亮该行，`registry[...]` 类不可跳 |

- 骨架按 `shadcn-admin` 的布局与组件语义**自建**（Button / Input / Select / Badge / Table），不引 Radix；主题走 Tailwind 4 `@theme`；
- 编辑台有自己的 `@theme`（`src/index.css`），色值与站点 `packages/web/src/shared/styles/tokens.css` **手工同源**：纸底 `#f2ece0`、墨 `#2a2622`、朱砂 `#b2371f`、圆角 0–2px、宋体；色值只从 `@theme` 取，组件里不写字面色；
- 竖排只用于正文预览，表单一律横排；
- **三态联动**：未系地 → 清空 `stop` / `year` 并锁 `precision = uncertain`；只系地待年 → 清空 `year`；已编年 → `year` 必填且落在站点区间内，`month` 保留；已编年时若 `evidence = 未编年` 自动改为「编年结论」，清空编年时「编年结论 / 自证」自动降回「未编年」；
- **干支/年号提示**：年份输入旁给候选（六十甲子 + 年号区间，限定作者生卒年内；卒年无考按 `birth + 90` 截断），只读辅助数据，不进 schema。

## 8. 落位与命令

```text
packages/admin/
├── src/           Vite + React 应用（5 屏）
├── server/        Hono：路由、校验闸门、原子写
└── vite.config.ts configureServer 挂 API
```

| 命令 | 作用 |
| :--- | :--- |
| `pnpm -F admin dev` | 起编辑台（唯一带写权限的入口） |
| `pnpm -F web dev` | 站点开发服务器（只读） |
| `pnpm typecheck` | 根命令，覆盖 admin |
| `pnpm -F admin lint` | admin 独立 ESLint 配置 |

- `packages/admin` 不进站点 `vite build`、不进部署产物、不进 sitemap；
- admin 的 `server/` 通过**相对路径**引用 `packages/shared` 源码（Vite 配置上下文不保证应用 alias）；**不得**引用 `packages/web`；
- 根 `pnpm lint` = `eslint .` + `pnpm -F admin lint`；前者忽略 `packages/admin`，后者用 admin 自己的配置接管（shadcn 源码用 Tailwind 写色值，不适用站点样式铁律）；
- 站点运行时依赖不新增一个。

## 9. 明确不做与后续

| 项 | 去向 |
| :--- | :--- |
| 校勘台（并排影印、改字、`reviewed` 流转） | 单独立项；届时再加 `textbase_ref` 与勘记表 |
| `places` 编辑与新增 | backlog；须先有坐标与沿革核对流程 |
| 批量导入导出（CSV / XLSX） | backlog；18 家录完后再评估 |
| 删除 / 软删 | backlog；先看 git 回滚是否够用 |
| 底本词牌的系统性脱误 | 在 `rhythmics-map.ts` 的 `RAW_SPELLINGS` 修正（如 `莎行 → 踏莎行`）并重跑 `build:rhythmics`，不在录入时改选 |
| 自动提交、多人协作 | 不做（单机单人） |

## 10. 验收

1. `pnpm -F admin dev` 起得来，只有本机可访问；
2. 从底本晋升一首 → 填站点/年份/依据 → 保存 → `pnpm validate:data` 绿，`git diff` 只含该条；
3. 注入非法词牌 → 保存被拒且文件未变；
4. 选已被占用的底本文件新增作者 → 被拒；选未占用的 → 词人页可构建；
5. 站点区间重叠 → 保存被拒并指出冲突的两条；
6. 迁移后 `evidence` 计数：自证 46 / 编年结论 45 / 组词 3 / 未编年 16 / 存疑 0（合计 110；其中 7 首「编年结论」只系地不定年，属合法组合）。
