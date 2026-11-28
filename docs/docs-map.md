# 设计文档地图

> 本文档只做索引，**只登记实际存在的文件**。文档描述设计，不复制实现，不记录历史实现。

## 设计

| 文档 | 职责 |
| :--- | :--- |
| [`design/00-master-design.md`](design/00-master-design.md) | 定位、需求、数据口径、D1–D27 决策记录、风险 |
| [`design/10-data.md`](design/10-data.md) | 数据分层、实体关系、精度与出处规则、校对流程 |
| [`design/20-map.md`](design/20-map.md) | 底图分层、视觉资产、时空联动、交互与注记、移动端 |
| [`design/30-content-pages.md`](design/30-content-pages.md) | 内容页（词人 / 词牌 / 索引）、零 JS 渲染、全站导航与发现路径、验收 |
| [`design/40-data-admin.md`](design/40-data-admin.md) | 本地数据编辑台：范围、三个录入动作、校验分层、写入模型、安全边界、界面与验收 |
| [`design/architecture.md`](design/architecture.md) | 技术栈、分包方案、包依赖链、三条分层铁律 |
| [`design/backlog.md`](design/backlog.md) | 未排期项（内容 / 功能 / 工程待办）与明确不做项 |
| [`design/build.md`](design/build.md) | 环境、命令、检查链（含测试流程）、构建产物、部署与发布检查单 |
| [`design/tasks.md`](design/tasks.md) | 执行约束、依赖顺序与任务卡队列（进行中 + 待排期，完成后删除） |

## 数据模型

| 文档 | 职责 |
| :--- | :--- |
| [`db/schema.md`](db/schema.md) | `authors` / `places` / `stops` / `works` 字段表、约束、索引、示例 |

## 接口

| 文档 | 职责 |
| :--- | :--- |
| [`api/url-protocol.md`](api/url-protocol.md) | 深链参数、组合规则、默认值、非法参数降级（对外的全部接口是深链；编辑台的本机 `/api` 不是对外协议，见 [`design/40-data-admin.md`](design/40-data-admin.md)） |

## 参考资料

| 文档 | 职责 |
| :--- | :--- |
| [`reference/data/00-index.md`](reference/data/00-index.md) | 许可矩阵总表 + 署名要求 |
| [`reference/data/songci-text.md`](reference/data/songci-text.md) | 22 部四库词集的 KR 编号、抓取方式、小序处理、缺口补本 |
| [`reference/data/cbdb.md`](reference/data/cbdb.md) | 表与字段、索引式用法、隔离规则、局限 |
| [`reference/data/gazetteer.md`](reference/data/gazetteer.md) | 地名与坐标策略、同名异地规则、校验与发布 |
| [`reference/data/forbidden.md`](reference/data/forbidden.md) | 禁止使用项、判断原则、许可后果 |

## 调研

| 文档 | 职责 |
| :--- | :--- |
| [`research/00-research-index.md`](research/00-research-index.md) | 调研索引与三条贯穿性结论 |
| [`research/10-songci-chronology.md`](research/10-songci-chronology.md) | 编年系地数据的可得性（含量化证据） |
| [`research/20-license-audit.md`](research/20-license-audit.md) | CBDB / DGSD / CHGIS / 搜韵 / 点校本 许可核查 |
| [`research/30-text-base-coverage.md`](research/30-text-base-coverage.md) | 34 位词人的四库底本覆盖与缺口 |
| [`research/40-reference-projects.md`](research/40-reference-projects.md) | 对标产品与参考项目的实测结果 |

## 界面

| 文档 | 职责 |
| :--- | :--- |
| [`ui/DESIGN.md`](ui/DESIGN.md) | 色彩、字体、质感、间距、交互态、断点（色值与断点已定稿） |

## 不建的文档及原因

| 未建 | 原因 |
| :--- | :--- |
| `design/config.md` | 部署无 secrets、无环境变量（Pages 用仓库自带 `GITHUB_TOKEN`），已并入 `build.md` |
| `design/test.md` | 测试流程就是检查链的四步，已并入 `build.md` |
| `api/00-api-index.md`、`error-code.md`、`tool-calling.md` | 站点无后端接口，对外接口只有深链协议 |
