# data · 数据源目录

> 按**来源**分目录，不按功能分目录——目录边界就是许可边界（见 `docs/reference/data/00-index.md`）。

```text
data/
├── compiled/     自建汇编：authors / places / stops / works（CC BY 4.0）
├── textbase/     词集底本文本，逐条带卷次与出处；运行期不入站点（来源 CC BY-SA 4.0）
├── cbdb/         CBDB 导出的中间产物（CC BY-NC-SA 4.0）——只在本机存在，不进产物
└── geometry/     自绘疆域与水系（CC BY 4.0）
```

## 约定

1. `compiled/` 下的四个 JSON 是**唯一进入站点的数据**：
   - `authors.json` / `places.json` / `stops.json` / `works.json`
   - 字段口径见 `docs/db/schema.md`，类型见 `packages/web/src/shared/types/data.ts`
2. `cbdb/` 只放构建期的中间文件，**不得引用其在产物中作出处**；这层可整个删除而不影响站点。
3. `textbase/` 是四库词集的机器切分结果（词牌 / 小序 / 正文），由 `packages/web/scripts/import-kanripo.ts`
   从 Kanripo 克隆目录生成，**未经人工校对**，不得直接进产物；`normalize-map.json` 是检索用异体字归一表，
   词句本身不改写。
4. 任何一次提交前都要跑校验：

```bash
pnpm validate:data        # 校验 data/compiled/
pnpm validate:data path   # 校验指定目录（用于测试夹具）
```

校验会拦截：id 重复、引用不存在的作者/地点/站点、`precision` 取值非法、
`source` 为空或填了数据库名、站点区间自洽、作品年份是否落在站点区间与作者生卒年内。

## 当前状态

`data/compiled/` 尚无数据文件——由 T3（地名库）、T4（词作文本）、T5（苏轼首批站点）逐步产出。
在此之前校验脚本会输出"暂无数据文件，跳过"并返回 0。
