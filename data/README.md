# data · 数据源目录

> 按**来源**分目录，不按功能分目录——目录边界就是许可边界（见 `docs/reference/data/00-index.md`）。

```text
data/
├── compiled/     自建汇编：authors / places / stops / works（CC BY 4.0）
├── textbase/     四库词集的机器切分结果（词牌 / 小序 / 正文），带卷次与出处；未校对，不入站点
├── cbdb/         CBDB 导出的中间产物（CC BY-NC-SA 4.0）——只在本机存在，不进产物
└── geometry/     自绘疆域与水系（CC BY 4.0）
```

## 约定

1. `compiled/` 下的四个 JSON 是**唯一进入站点的数据**：
   - `authors.json` / `places.json` / `stops.json` / `works.json`
   - 字段口径见 `docs/db/schema.md`，类型见 `packages/web/src/shared/types/data.ts`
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

`data/compiled/` 尚无数据文件——由 T3（地名库）、T5（苏轼首批站点）逐步产出；
`data/textbase/` 已有 22 部宋人别集、共 **3 670 首**（四库词集机器切分，未经人工校对；淮海詞的调笑令已拆为 10 首）。
在此之前校验脚本会提示"暂无数据文件，跳过"并返回 0。
