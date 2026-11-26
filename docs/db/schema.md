# 数据模型

> 四类实体：作者、地点、站点、作品。站点是时空锚点，作品挂在站点上，地点被站点引用。

## 1. `authors`（作者）

| 字段 | 是否必选 | 数据类型 | 取值范围 | 备注 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | 是 | string | 小写拼音或约定短名 | 稳定标识，入 URL |
| `name` | 是 | string | — | 常用名，如"苏轼" |
| `aliases` | 否 | string[] | — | 字、号、别名，用于检索 |
| `birth` | 否 | int | 900–1280 | 生年不可考时留空 |
| `death` | 否 | int | 900–1280 | 卒年不可考时留空 |
| `birth_precision` | 否 | string | `year` / `uncertain` | 与生卒年配套 |
| `dynasty_stage` | 否 | string | 北宋前期 / 北宋中后期 / 南北宋之交 / 南宋前期 / 南宋中后期 / 宋末 | 用于分组与导航 |
| `bio_short` | 否 | string | ≤ 120 字 | 自撰，不抄现代出版物 |
| `source` | 是 | string[] | — | 生卒与行迹据何书 |

## 2. `places`（地点）

| 字段 | 是否必选 | 数据类型 | 取值范围 | 备注 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | 是 | string | — | 稳定标识 |
| `song` | 是 | string | — | 宋代地名，如"黄州" |
| `aliases` | 否 | string[] | — | 古今异名、别称 |
| `modern` | 是 | string | — | 今地名，如"湖北黄冈" |
| `lon` | 是 | number | 70–140 | 经度，小数 2 位足够 |
| `lat` | 是 | number | 15–55 | 纬度 |
| `admin` | 否 | string | 路 / 州 / 县 / 名胜 | 层级，用于注记优先级；军、监按州级归入 |
| `road` | 否 | string | — | 所属路 |
| `coord_source` | 是 | string[] | — | 坐标据何核对（现代地名库） |
| `source` | 是 | string[] | — | 建置与沿革据何原典 |

## 3. `stops`（站点）

| 字段 | 是否必选 | 数据类型 | 取值范围 | 备注 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | 是 | string | `{author}-{place}-{from}` | 入 URL 时用序号，不用 id |
| `author` | 是 | string | 引用 `authors.id` | |
| `place` | 是 | string | 引用 `places.id` | |
| `from` | 是 | int | 960–1279 | 起始年 |
| `to` | 是 | int | ≥ `from` | 结束年；单年时等于 `from` |
| `precision` | 是 | string | `year` / `uncertain` | 站点是年段，不精确到月；`uncertain` 表示只能定站不定年 |
| `kind` | 是 | string | 任所 / 贬所 / 游历 / 居所 / 途经 | 影响图标与文案 |
| `note` | 否 | string | — | 划分依据与存疑说明 |
| `source` | 是 | string[] | — | 行迹据何原典（年谱、史传） |

## 4. `works`（作品）

| 字段 | 是否必选 | 数据类型 | 取值范围 | 备注 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | 是 | string | — | 稳定标识 |
| `author` | 是 | string | 引用 `authors.id` | 冗余存储，便于独立检索 |
| `stop` | 是 | string | 引用 `stops.id` | 一首作品只属一个站点 |
| `rhythmic` | 是 | string | — | 词牌名 |
| `mode` | 否 | string | 已知宫调（如中吕宫 / 越调 / 大石） | 宫调；四库本常写在词牌后，**不得混入 `preface`** |
| `preface` | 否 | string | — | 小序；四库本需人工切分，**不得含校记与宫调** |
| `text` | 是 | string | — | 正文，分片存于 `paragraphs` |
| `year` | 否 | int | 960–1279 | 可比站点的 `from` 更精确 |
| `precision` | 是 | string | `year` / `month` / `uncertain` | 仅作品可到月；`uncertain` 时 `year` 须留空 |
| `source` | 是 | string[] | — | 底本（书 + 卷）与编年依据 |
| `note` | 否 | string | — | 编年争议说明 |

## 5. 约束

- `stops.place` 必须存在于 `places`；`works.stop` 必须存在于 `stops`；
- `works.year` 若存在，必须落在所属站点的 `[from, to]` 区间内；
- `precision = uncertain` 的站点与作品不得出现在"年"粒度视图中；
- `works.year` 若存在，`works.precision` 不得为 `uncertain`；`precision` 为 `year` 或 `month` 时 `year` 必填；
- 站点 `precision` 只取 `year` / `uncertain`（月粒度只对作品有意义）；
- **语义**：站点的 `precision` 指"年段边界可考"，作品的 `precision` 指"创作时间可考"——同名不同义，实现时不得混用。
- 任何实体的 `source` 不得为空，且不得填为"CBDB"或任何数据库名（只填原典）。

## 6. 索引需求

| 索引 | 用途 |
| :--- | :--- |
| 按年 → 站点 | 时间轴"年"粒度 |
| 按十年 → 站点 | 时间轴"十年"粒度 |
| 作者 → 站点序列（按 `from` 排序） | 轨迹与步进 |
| 地点 → 站点 → 作品 | 地名反查 |
| 作者 → 作品 | 作者页作品列表 |

## 7. 示例

```json
{
  "id": "sushi-huangzhou-1080",
  "author": "sushi",
  "place": "huangzhou",
  "from": 1080,
  "to": 1084,
  "precision": "year",
  "kind": "贬所",
  "note": "元丰三年至七年谪居黄州，以到任与离任为界，一地一站",
  "source": ["《宋史》卷338 苏轼传"]
}
```
