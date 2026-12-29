# 项目二：社媒数据复盘与 AI 选题决策看板（v3.0 阶段一：卡通动漫手账视觉定版）

> **当前阶段说明**：按分阶段节奏推进，**本阶段（阶段一）聚焦全局视觉美化与 `00 工作台总览` 1:1 卡通手账风定版**；M1~M5 各模块的实际业务功能与交互将在后续阶段逐个精修落地。
> **实事求是声明**：所有内置账号、作品与热点均为**脱敏示例数据**，不包含任何未经实测验证的效率或转化提升百分比。

## 一、在线预览与本地打开

- **GitHub Pages 在线预览**：https://linggengsu-prog.github.io/social-media-workbench/
- **本地双击打开**：直接用 Chrome / Edge 打开 [index.html](index.html)（零构建纯静态，兼容 `file://` 协议）。
- **URL 快捷参数**：
  - `?module=m0|m1|m2|m3|m4|m5`：指定初始视图（默认 `m0` 工作台总览）；
  - `?skin=allstar|doraemon|shinchan|maruko`：指定主题皮肤；
  - `?stickers=svg`：强制回退内联 SVG 图标；
  - `?autorun=selftest`：打开即运行 `T-01 ~ T-18` 回归自检清单。

## 二、v3.0 阶段一核心视觉升级

1. **1:1 卡通动漫手账风（去粗黑硬阴影）**：柔和晴空蓝渐变侧栏 + 暖奶油画布 `#FFFDF4` + `1.5px` 柔和蓝灰细描边 + 轻弥散阴影 + 手账斜胶带 + 破框金色小皇冠 + 飘尾丝带勋章。
2. **高还原角色素材（`assets/characters/`）**：
   - `hero-banner.png`：蓝天白云三人欢呼横幅插画（左侧平滑羽化融底）；
   - `doraemon.png` / `shinchan.png` / `maruko.png` / `maruko-sweat.png`：透明底高清角色贴纸（找不到时自动回退内置 SVG）。
3. **圆润手账字体方案（方案 A）**：引入在线开源圆体 WebFont（`M PLUS Rounded 1c` + `Fredoka` + `Noto Sans SC`），断网自动回退系统圆体栈。
4. **新增 `00 工作台总览` 默认首屏**：Hero 欢迎横幅 + 四步闭环彩色工作流卡片 + 高完播样本 Top 3 + 今日高潜热点丝带榜，一眼看清工作台定位与使用路径。

## 三、回归自检基线（`T-01 ~ T-18`）

保留全部原有五层可升级骨架（`config/rules.js`、`adapters/modelAdapter.js`、`vendor/miniXlsx.js`、`scripts/*Engine.js`、`modules/m0~m5`），并在 `scripts/selftest.js` 中将断言从 `16` 项扩充至 **`18 / 18 PASSED`**（新增 `T-17` 锁死 00 总览与金皇冠/丝带勋章、`T-18` 锁死无粗黑硬阴影与高清贴纸路径）。
