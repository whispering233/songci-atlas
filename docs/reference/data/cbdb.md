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

## 3. 用到的表与字段

| 表 | 字段 | 用途 |
| :--- | :--- | :--- |
| `BIOG_MAIN` | `c_personid`、`c_name_chn`、`c_birthyear`、`c_deathyear`、`c_index_year` | 生卒年 |
| `BIOG_ADDR_DATA` | `c_personid`、`c_addr_id`、`c_addr_type`、`c_sequence`、`c_source`、`c_pages`、`c_notes` | 人物—地点关联（含**原典出处**） |
| `POSTED_TO_ADDR_DATA` | `c_personid`、`c_posting_id`、`c_office_id`、`c_addr_id` | 仕履地点 |
| 行政单位（新版主表） | `ADDR_CODES`：`c_addr_id`、`c_name`、`c_name_chn`、`c_first_year`、`c_last_year`、`c_admin_type`、`x_coord`、`y_coord` | 地名、行政类型、坐标 |
| 行政单位（参考表） | `ADDRESSES`：展示层级的便捷表；部分版本用它作行政单位表 | 备选 |
| 隶属关系 | `ADDR_BELONGS_DATA` | 行政层级 |

`x_coord` 为经度，`y_coord` 为纬度。

**表名随版本变化——不要照本文硬编码。** 官方《用户指南》称 `ADDR_CODES` 为行政单位表（含坐标）、`ADDRESSES` 为展示层级的参考表、`ADDR_BELONGS_DATA` 存隶属；另有资料把坐标单列在 `ADDR_XY`。→ **T3 的第一步必须先对实际下载的库执行 `.schema` 核对**，以实库为准。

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

## 8. 尚需核实

- CBDB 许可页直连返回 403，本次依据团队演讲材料与镜像转述，未逐字核验原文。
- 词人子集的覆盖率（需本地 SQL 统计）。
