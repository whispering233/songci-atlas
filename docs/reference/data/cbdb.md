# CBDB：用法与边界

> CBDB（China Biographical Database，中国历代人物传记资料库）在本项目中**只作索引**，不作数据来源。

## 1. 许可

| 项 | 内容 |
| :--- | :--- |
| 协议 | CC BY-NC-SA 4.0（署名 + 非商业 + 相同方式共享） |
| 商业使用 | 2018 年起中国大陆商业权独家授予中文在线，须另行授权 |
| 数据库 schema | 另有版权，不得随本站分发建表脚本 |
| 后果 | **整站非商业**；若产物含 CBDB 衍生字段，该部分须以同协议共享 |

## 2. 下载形态

SQLite（官方 `cbdb_sqlite`，最新版托管于 HuggingFace）、MS Access（base / user 两版）、CSV / dump、只读 API、Linked Data。

**T3 实测的可达入口（2026-11）**：

| 入口 | 结果 |
| :--- | :--- |
| `huggingface.co/datasets/cbdb/cbdb-sqlite` | ✔ 可用（`latest.zip` 140 MB，内含 `cbdb_20261121.sqlite3`；本机 curl 需 `--ssl-no-revoke`，否则 schannel 吊销检查失败） |
| `dataverse.harvard.edu`（doi:10.7910/DVN/PAGGQS） | ✔ 可列出文件；`CBDB_20240208_sqlite.db` 878 MB 直下，实测约 45 KB/s，未采用 |
| `opendata.pku.edu.cn` | ✘ 根路径 403 / 连接失败 |

## 3. 用到的表与字段（据实库 `cbdb_20261121.sqlite3` 核对）

实库共 78 张表；**没有 `ADDRESSES`、也没有单独的 `ADDR_XY` 表**，坐标就在 `ADDR_CODES` 里。

| 表 | 字段 | 用途 |
| :--- | :--- | :--- |
| `BIOG_MAIN` | `c_personid`、`c_name_chn`、`c_birthyear`、`c_deathyear`、`c_index_year` | 生卒年 |
| `BIOG_ADDR_DATA` | `c_personid`、`c_addr_id`、`c_addr_type`、`c_sequence`、`c_source`、`c_pages`、`c_notes` | 人物—地点关联（含**原典出处**） |
| `POSTED_TO_ADDR_DATA` | `c_personid`、`c_posting_id`、`c_office_id`、`c_addr_id` | 仕履地点 |
| `ADDR_CODES` | `c_addr_id`、`c_name`、`c_name_chn`、`c_firstyear`、`c_lastyear`、`c_admin_type`、`c_admin_cat_code`、`x_coord`、`y_coord`、`CHGIS_PT_ID`、`c_notes`、`c_alt_names` | 行政单位：地名、存续年、类型、坐标、别名（现成列，非独立表） |
| `ADDR_BELONGS_DATA` | `c_addr_id`、`c_belongs_to`、`c_firstyear`、`c_lastyear`、`c_source`、`c_pages` | 隶属关系（`c_belongs_to` 指向上级，可据此取所属路） |
| `ADMIN_CAT_CODES` | `c_admin_cat_code`、`c_admin_cat_py`、`c_admin_cat_hz`、`c_admin_cat_trans` | 类型码→中文（如 215=州、62=府、93=军、112=路） |

口径细节（与旧稿不同，照实库改）：

- 年份列名是 `c_firstyear` / `c_lastyear`（**没有下划线分隔的 `c_first_year`**）；`x_coord` 为经度、`y_coord` 为纬度。
- `c_admin_type` 存的是**拉丁转写**：`Zhou`(1253+) / `Fu` / `Jun` / `Jian` / `Lu` / `Xian` / `Jiedu` / `Dudufu` 等，不是汉字。
- `c_name_chn` 为**繁体**（`開封府`、`臨安府`），入产物前须转简体，且简体名要另据原典确认。
- `c_alt_names` 是逗号分隔的别名字符串；`ALTNAME_DATA` 是**人物**别名表，与地名无关。
- `c_admin_type='Zhou'` 的行里含大量**同名的不同断代条目**（如 `開封府` 另有 1368–1643 一条），取用必须带年份过滤。
## 4. 使用流程（索引式）

```text
1. 取目标词人的 c_personid（按姓名 + 生卒年匹配）
2. 取 BIOG_ADDR_DATA / POSTED_TO_ADDR_DATA 得到地点序列与 c_source、c_pages
3. 按 c_source / c_pages 回原典核对（《宋史》列传、地方志、年谱）
4. 产物中 source 写原典，不写 CBDB
5. CBDB 导出的中间文件只留在构建目录，不进产物
```

## 5. 隔离规则

| 规则 | 原因 |
| :--- | :--- |
| CBDB 导出物单独目录、单独声明许可 | 便于整目录丢弃而不牵动自建层 |
| 产物 `source` 不得出现 "CBDB" | 否则产物成为 CBDB 衍生汇编，被 NC-SA 锁定 |
| 不随本站分发 CBDB schema / 建表脚本 | schema 另有版权 |

**这条规则不是文字游戏**：换字段名、改结构都不构成脱钩；只有"按原典重建"才成立，且必须真的核对过原典。

## 6. 已知局限

- 以官员、士人为主，布衣词人（姜夔、吴文英）覆盖偏薄；
- 坐标是**现代政区治所点**，不是宋代疆界；
- 数据为 factoid，官方称差异 < 1%，但单条仍需回原典；
- 宋代 50,671 人（2017 年数据）中"有词作传世者"的确切人数无官方统计。

## 7. 署名

> China Biographical Database Project (CBDB), Harvard University / 北京大学 / 中央研究院 — CC BY-NC-SA 4.0

## 8. T3 首轮的中间产物与坐标口径

| 文件（均在 `data/cbdb/`，已 gitignore） | 内容 |
| :--- | :--- |
| `candidates.csv` | 候选名录：`c_admin_type ∈ {Zhou, Fu, Jun, Jian}` 且 `c_firstyear ≤ 1279 ≤ c_lastyear`，**1597 行 / 737 个不同地名**（含辽、金、西夏同名条目，按断代分行） |
| `extract-candidates.mjs` | 生成上面那份 CSV 的脚本（`node:sqlite` 读库，无 native 依赖） |
| `build-places.mjs` | 50 条样本的构建脚本：人工判定表 + 《宋史·地理志》条目核对 + GeoNames 坐标 |
| `_dl/` | 下载的 CBDB 库、GeoNames CN dump、《宋史》纯文本 |

坐标初值一律**不复用** CBDB 的 `x_coord/y_coord`：CBDB 是索引，产物坐标取 GeoNames（见 [`gazetteer.md`](gazetteer.md) §5）。

## 9. 尚需核实

- CBDB 许可页直连返回 403，本次依据团队演讲材料与镜像转述，未逐字核验原文。
- 词人子集的覆盖率（需本地 SQL 统计）。
- 1597 行候选中属于**宋**（而非辽/金/西夏/大理）的比例：实库无朝代列，只能靠断代年份与路名人工判定，尚未逐行分派。
