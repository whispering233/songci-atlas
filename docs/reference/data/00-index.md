# 数据来源与许可矩阵

> 本目录记录每一层数据的来源、许可、可否再分发。新增数据前必须先在本文件登记。

## 1. 矩阵

| 层 | 来源 | 许可 | 可否再分发 | 本项目用法 |
| :--- | :--- | :--- | :--- | :--- |
| 词作正文与小序 | 四库词集（汉籍リポジトリ Kanripo） | CC BY-SA 4.0 | 可，须署名 + 同协议 | 底本；自建切分与分阕（暂未补句读） |
| 词作正文（缺口） | 彊村丛书、四部丛刊等影印本 | 公有领域 | 可 | 专题二补本 |
| 词人生卒与仕履 | CBDB 中国历代人物传记资料库 | CC BY-NC-SA 4.0 | 可，须署名 + 非商业 + 同协议 | **只作索引**；产物出处写原典 |
| 宋代地名与坐标 | 索引式自建（CBDB / 宋代地理志作索引，坐标回现代地名库核对） | 自建 | 可 | 以 CC BY 4.0 独立发布 |
| 宋疆域与一级政区 | 自绘（据史籍与地形参照） | 自建 | 可 | 标注"示意性近似，非测绘成果" |
| 地形晕渲 | AWS Terrain Tiles（SRTM / GMTED2010 / ETOPO1） | 公有领域 | 可 | 构建期渲染为静态图 |
| 水系、湖泊、海岸线 | Natural Earth | 公有领域 | 可 | 构建期烘焙 |
| 字体 | 思源宋体 / Noto Serif SC | SIL OFL 1.1 | 可，须随附许可文本 | 当前未内嵌，回退系统宋体 |
| 繁简转换 | OpenCC | Apache-2.0 | 可 | 二期 |
| 代码 | 自写 | GPL-3.0 | 可 | 由文本 CC BY-SA 单向兼容推出 |

## 2. 禁止使用项与判断原则

禁止清单、判断原则（为何"只用不发"做不到、为何改格式不脱钩、事实层与汇编层的区别）统一记在 [`forbidden.md`](forbidden.md)。

本文件只负责两件事：**这张矩阵**（来源 → 许可 → 可否再分发 → 用法），以及 **署名要求**。

## 3. 署名要求

- Kanripo：注明出自汉籍リポジトリ（Kanripo）四库全书文本，并链 CC BY-SA 4.0。
- CBDB：注明 China Biographical Database Project（Harvard / 北京大学 / 中央研究院），链 CC BY-NC-SA 4.0，并说明仅用于索引。
- CHGIS（仅在学术引用时）：*CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies of Fudan University, 2016.*
- 地形与水系：注明 AWS Terrain Tiles（SRTM / GMTED2010 / ETOPO1）与 Natural Earth。

## 4. 尚需核实

- DGSD 的许可在不同页面分别写作 CC BY-NC-SA 与 CC BY-ND，需以官方 EULA 原文为准；未定论前不纳入构建。
- CHGIS 中国境内许可的官方原文未逐字核对。
- 博物馆藏品的翻拍照片在部分法域可能另有权利，二期使用图片前需单独核实。
