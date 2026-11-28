# 运行、构建与部署

## 1. 环境

| 项 | 要求 |
| :--- | :--- |
| Node | 22 以上（版本在仓库内声明，不在工作流里写死） |
| pnpm | 以根 `package.json` 的 `packageManager` 为单一事实源；工作流中不写版本 |
| 浏览器 | 支持 ES2022 的现代浏览器；不做 IE 与旧版 Edge 兼容 |

## 2. 本地命令

```bash
pnpm install
pnpm -F web dev        # 开发服务器（predev 自动同步编译数据）
pnpm -F web build      # 产物（prebuild 自动同步编译数据）
pnpm -F web preview    # 预览产物
pnpm -F web validate:data   # 数据门禁
pnpm -F web bake:map        # 重新烘焙底图资产（联网，非日常命令）
pnpm -F admin dev           # 本地数据编辑台（仅本机，带写权限）
```

数据与烘焙管线由独立的 Node 脚本执行（构建期），产物写入静态资源目录后不再变动：

| 管线 | 输入 | 输出 | 何时跑 |
| :--- | :--- | :--- | :--- |
| 数据同步 | 编译产物目录 | 可发布目录的 `data/` | 每次 `dev` / `build` 前自动，产物不入库 |
| 底图烘焙 | 公有领域地形与矢量源 | 可发布目录的 `assets/` | 资产变更时手动跑，产物入库 |

## 3. 检查与测试

顺序固定，任何一步失败即中止：

```text
typecheck → lint → unit test → validate-data → build
```

| 环节 | 覆盖内容 |
| :--- | :--- |
| typecheck | 全量类型检查（strict） |
| lint | 含分层依赖规则（禁止目录间越级 import） |
| unit test | 纯函数：URL 解析与序列化、小序切分、注记避让、干支/年号换算、两层数据校验（L1 数据集 / L2 来源）、词牌归一与底本映射 |
| validate-data | 必填字段、`precision` / `evidence` 取值、三态与年份自洽、出处非空、引用完整；来源层还查正文与词牌是否见于底本与登记表 |
| build | 产物可生成且体积符合预算 |

**数据校验是本项目的关键门禁**：数据错误比代码错误更常见，且更难在运行时发现，因此校验必须在发布前执行。

`packages/admin` 参与 `typecheck` 与独立 lint（根 `pnpm lint` 会调用 `pnpm -F admin lint`），**不参与 `build` 与部署**。

## 4. 构建产物

| 项 | 说明 |
| :--- | :--- |
| 入口 | 地图页（单页 SPA）+ 关于/数据出处页 + 内容页（构建期烤成静态 HTML，零客户端 JS） |
| 静态数据 | 运行时并行 fetch；仓库内按来源分目录存放，构建时同步到可发布目录的 `data/`（不入库） |
| 资产 | 预烘焙的地形、纸纹、图标、字体子集 |
| 缓存 | 依赖托管平台的默认策略，不自建 Service Worker |

## 5. 部署

| 项 | 配置 |
| :--- | :--- |
| 平台 | **GitHub Pages**（项目站点，挂在 `/<repo>/` 下；Cloudflare Pages 待稳定后再评估） |
| 线上地址 | <https://whispering233.github.io/songci-atlas/> |
| 模式 | Actions 构建 → `upload-pages-artifact` → `deploy-pages`；仓库 Settings → Pages 的 Source 选 **GitHub Actions** |
| secrets | 无。`deploy` 用仓库自带 `GITHUB_TOKEN` 与 `pages` / `id-token` 权限；不需要任何仓库变量 |
| 路径 | 构建用相对 base（`base: "./"`），资源与数据一律相对路径，换挂载路径不用改配置 |
| 发布触发 | 主分支 push 或手动 `workflow_dispatch` |
| 回滚 | 对上一个 commit 重跑 `deploy` 工作流 |

## 6. 工作流

| 工作流 | 触发 | 内容 |
| :--- | :--- | :--- |
| `ci` | PR 与 push | §3 的五步 |
| `deploy` | 主分支 push | 复用构建产物，上传到 Pages |
| `release` | `v*` 标签 | 按变更记录生成 Release |

## 7. 发布检查单

1. 本地 `pnpm -F web build` 通过，产物体积未超预算；
2. 数据校验零告警；
3. 四条深链在本地预览中各测一次（冷启动、刷新、后退）；
4. 移动端：首屏资产 ≤ 400 KB（含最低级地形图、水系、疆域与数据 JSON），Lighthouse 移动端性能分 ≥ 85，首屏可交互 ≤ 2.5 s（模拟 4G）；
5. 关于页的许可与署名信息与实际使用的数据一致。

## 8. 常见故障

| 现象 | 原因 |
| :--- | :--- |
| 线上空白页 | 构建失败或产物路径配错；先看 Actions 日志 |
| 数据 404 | 数据未随产物发布，或路径大小写不一致 |
| 某个字显示为方框 | 当前未内嵌字体、回退系统宋体；缺字需换系统字体，或后续内嵌子集（随附 OFL 许可） |
| 地图空白 | 地图容器宽或高为 0（布局问题），非数据问题 |
| 只有水系没有疆域 | 某个资产文件解析失败把后续绘制中断；先看浏览器控制台，不要靠肉眼判"少画了一层" |
| 资产 404 | 页面用相对路径在别的根目录下起了静态服务；资产路径一律以部署根为基准 |
