# Changelog
格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### Added
- 地图主干：宋境底图（地形晕渲、真实水系、海岸线与疆域轮廓）、站点图层、作者轨迹、时间轴三级粒度、注记避让与站点侧栏。
- 深链状态：`year` / `granularity` / `author` / `stop` 写回地址栏，刷新与后退保持一致。
- 底图烘焙资产与数据发布脚本，构建前自动同步编译产物。
