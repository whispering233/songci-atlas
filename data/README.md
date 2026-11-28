# data · 数据源目录

> 按**来源**分目录，不按功能分目录——目录边界就是许可边界（见 `docs/reference/data/00-index.md`）。

```text
data/
├── compiled/     自建汇编：四类实体 JSON、词牌登记表与校验基线（CC BY 4.0）
├── textbase/     四库词集的机器切分结果（词牌 / 小序 / 正文），带卷次与出处；未校对，不入站点
├── cbdb/         CBDB 导出的中间产物（CC BY-NC-SA 4.0）——只在本机存在，不进产物
└── geometry/     自绘疆域与水系（CC BY 4.0）
```

## 约定

1. `compiled/` 下的数据文件：
   - `authors.json` / `places.json` / `stops.json` / `works.json`：四类实体，**唯一进入站点的编年系地数据**；
   - `rhythmics.json`：词牌登记表（规范名、slug、底本原字、计数），内容页按它建词牌页；
   - `known-gaps.json`：已知缺项基线，只供校验，不进站点；
   - 字段口径见 `docs/db/schema.md`，类型见 `packages/shared/src/types/data.ts`。
2. `textbase/` 由 `packages/web/scripts/import-kanripo.ts` 从 Kanripo 克隆目录生成，未经人工逐字校勘；组装进 `compiled/works.json` 后可发布，但**必须三件齐备**：逐首带底本卷次、作品 `reviewed` 为 `false`、内容页常驻“未经校勘”声明。校勘完成后逐条回填 `reviewed: true`，不设“全校勘才能发布”的闸门（口径见 `docs/design/10-data.md` §3）。其中 `normalize-map.json` 是检索用异体字归一表——**词句本身不改写**。
3. `cbdb/` 只放构建期的中间文件，**不得引用其在产物中作出处**；这层可整个删除而不影响站点。
4. 任何一次提交前都要跑校验：

```bash
pnpm validate:data        # 校验 data/compiled/
pnpm validate:data path   # 校验指定目录（用于测试夹具）
```

自定义目录只跑数据集校验（L1）；来源校验（L2，作品正文与词牌对底本）只在默认目录 `data/compiled` 执行。

校验会拦截：id 重复、引用不存在的作者/地点/站点、`precision` 取值非法、
`source` 为空或填了数据库名、站点区间自洽、作品年份是否落在站点区间与作者生卒年内。

## 当前状态

`data/compiled/`：4 位作者（苏轼 / 姜夔 / 李清照 / 辛弃疾）、78 条地名、50 个站点、110 首作品；词牌登记表 516 条。
`data/textbase/`：22 部宋人别集、共 **3 670 首**（四库词集机器切分，未经人工校对；淮海詞的调笑令已拆为 10 首）。
`pnpm validate:data` 当前 0 错 0 警；来源校验（L2）只在默认目录执行。
