# 项目二交接文档（HANDOFF.md）

> 更新时间：2026-12-30  
> 用途：跨会话零损耗交接单。每次新开对话先让 AI 读取本文件，即可直接从最新基线推进下一阶段，避免携带历史截图与旧讨论消耗 Token（词元）。

---

## 一、项目身份与在线基线

| 项 | 内容 |
| --- | --- |
| 项目名称 | 社媒数据复盘与 AI 选题决策看板（v3.0 全站收官版 · 纯前端 MVP） |
| 本地工作区 | `d:\智能系统\social-media-workbench` |
| **绝对隔离红线** | **严禁改动同级项目一 `d:\智能系统\ecommerce-ai-workbench`**（核验最近修改时间：`2026/12/28 15:30:27`） |
| GitHub 仓库 | `linggengsu-prog/social-media-workbench`（分支 `main`） |
| 当前阶段基线 | **阶段 0–7 全部完成并统一推送 GitHub Pages**（由 `fe7f386` 升级至阶段 4–7 合一提交） |
| 在线首页 | https://linggengsu-prog.github.io/social-media-workbench/ |
| 常用直达参数 | `?module=m0` 总览 · `?module=m1` 热点池 · `?module=m2` 导入与数据池 · `?module=m3` 拆解与四层分析 · `?module=m4` 多平台复盘 · `?module=m5` 选题发散与导出 · `?module=m6` 个人知识库 · `?skin=allstar|doraemon|shinchan|maruko` · `?autorun=selftest` 自检 |
| 自动化自检基线 | **`50 / 50 PASSED`**（`T-01 ~ T-50`，4 套皮肤全绿，`#debugErrorLog` 为空） |
| 技术形态 | 零构建纯静态 HTML/CSS/JS（兼容 `file://` 与 GitHub Pages），五层可升级骨架 |
| 配套演进文档 | `d:\智能系统\项目二_社媒工作台_数据池与智能体联动演进方案.docx` |

---

## 二、五层架构与关键契约

### 目录结构
```text
social-media-workbench/
├── index.html                  # 单页四区外壳（含左侧 00~06 导航、顶栏皮肤微章槽位与自检/AI 配置弹窗）
├── config/rules.js             # 规则外置层（平台别名、19 字段、评分阈值、权重、门禁、4 套皮肤元数据）
├── adapters/modelAdapter.js    # 模型无关适配层（含 generateTopicAngles / generateText，Key 仅存内存）
├── data/
│   ├── samples.js              # 脱敏示例数据（36 条作品 / 12 条热点 / 3 条演练脏数据）
│   └── hotspots.json           # M1 快照槽位静态数据（14 条脱敏热点）
├── vendor/miniXlsx.js          # 离线 XLSX 解析库
├── assets/characters/
│   ├── doraemon.png / shinchan.png / maruko.png / maruko-sweat.png
│   ├── hero-banner.png / hero-banner-shinchan.png / hero-banner-maruko.png
│   └── stickers/               # 双主题高清无白边精灵贴纸与顶栏微章（14 张透明 PNG）
├── styles/                     # tokens.css → base.css → components.css（统一 Fredoka + Noto Sans SC）
├── scripts/
│   ├── localDb.js              # 浏览器端 IndexedDB 本地数据池适配层（smw_local_pool_v1）
│   ├── dataStore.js            # 全局单一数据源 SMW_Store（含知识库 CRUD / 数据池水合 / 整库备份恢复）
│   ├── characters.js           # 统一 1.75px 细线 SVG 图标库、矢量线圈笔记本、角色贴纸与手账装饰
│   ├── moduleRegistry.js       # 模块插拔注册表 SMW_Modules
│   ├── importer.js             # M2 19 列自动映射、去重与脏数据隔离引擎
│   ├── strategyEngine.js       # M3 博主五维白盒评分与单条爆款提炼引擎
│   ├── videoAnalyzer.js        # M3 链接/口令解析、双视角拆解与通用全领域 L1→L4 深度分析引擎
│   ├── analyticsEngine.js      # M4 多平台复盘与极端爆款剔除计算引擎
│   ├── topicEngine.js          # M5 权重归一化、5 角度发散与 5 类导出生成器
│   ├── charts.js               # 离线 SVG 图表（双博主雷达叠图、曲线图、四象限散点图）
│   ├── selftest.js             # 自动化回归断言清单（T-01 ~ T-50）
│   └── app.js                  # 外壳主控、皮肤联动（顶栏微章/进度插画）、动态角标、自检与 AI 弹窗
├── modules/
│   ├── m0-overview.js          # 00 工作台总览（四步闭环 + 贴链接测视频 + M6 知识资产动态条）
│   ├── m1-hotspots.js          # 01 热点灵感池（赛道分类 / 精选前 6 / 详案抽屉 / JSON 快照槽位）
│   ├── m2-importer.js          # 02 数据导入体检
│   ├── m3-strategy.js          # 03 拆解与模式决策（L1→L4 深度分析台 + 五维白盒诊断 + M6 快捷入口条）
│   ├── m4-dashboard.js         # 04 多平台复盘看板
│   ├── m5-topics.js            # 05 选题发散与导出
│   └── m6-knowledge.js         # 06 个人知识库（精细化全功能版）
└── docs/
    ├── 01_项目二架构与概念学习手册.md
    ├── 02_阶段一至M6迭代概念与排障复盘手册.md
    ├── 03_阶段三M2与IndexedDB本地数据池学习手册.md
    ├── 04_阶段四M3五维白盒诊断与雷达叠图学习手册.md
    ├── 05_阶段五M4多平台复盘与极端值口径学习手册.md
    ├── 06_阶段六M5权重归一化与人工门禁学习手册.md
    └── 07_阶段七皮肤系统全站收官与简历表达指南.md
```

### 关键全局对象与接口槽位
- `window.SMW_LocalDB`（[localDb.js](scripts/localDb.js)）：浏览器端 IndexedDB 本地数据池适配层（`smw_local_pool_v1`，3 个 Object Store：`works` / `dirtyRows` / `meta`，支持静默降级为内存模式）。
- `window.SMW_Store`（[dataStore.js](scripts/dataStore.js)）：统一读写状态、作品/热点/归因/草稿、个人知识库，以及 `hydrateFromLocalDb` / `exportDataPoolJson` / `importDataPoolJson` / `resetPoolToDemo`。
- `window.SMW_ModelAdapter`（[modelAdapter.js](adapters/modelAdapter.js)）：外接 OpenAI 兼容接口适配层；`apiKey` **仅驻留内存变量**，禁止写入 `localStorage`。
- `window.SMW_HOTSPOT_API_SLOT`（定义于 [m1-hotspots.js](modules/m1-hotspots.js)）：M1 热点快照槽位（`endpoint: "data/hotspots.json"`）。
- `window.SMW_FULLSTACK_API_SLOT`（定义于 [videoAnalyzer.js](scripts/videoAnalyzer.js)）：预留全栈后端接口契约（`enabled: false`，`/api/extract`、`/api/analyze`、`/api/knowledge`）。

### 持久化存储（`IndexedDB` + `localStorage` 分层）
| 存储层 / 键名 | 所属文件 | 用途 |
| --- | --- | --- |
| IndexedDB `smw_local_pool_v1` | `scripts/localDb.js` | 作品底表 `works`（主键 `platform|workId`）、异常队列 `dirtyRows`、批次历史与 `poolMeta` |
| `smw-skin` | `scripts/dataStore.js` | 角色主题皮肤（`allstar` / `doraemon` / `shinchan` / `maruko`） |
| `smw-attributions-v1` | `scripts/dataStore.js` | 单篇作品手动归因标签 |
| `smw-locked-anchor-v1` | `scripts/dataStore.js` | M5 锁定的受众锚点 |
| `smw-knowledge-base-v1` | `scripts/dataStore.js` | M6 个人知识库卡片（首次无键时预置 3 张 `origin: "demo"` 示范卡） |
| `smw-model-meta` | `adapters/modelAdapter.js` | AI 接口模式 / `baseURL` / 模型名（**严禁存储 `apiKey`**） |

---

## 三、工程铁律（每次改动必须遵守）

1. **先骨架与规则，再填页面**：规则与权重外置在 `config/rules.js`，模型调用走 `adapters/modelAdapter.js`，数据统一读写 `SMW_Store`。
2. **修一个真 Bug，必补一条回归断言**：在 `scripts/selftest.js` 持续递增维护（当前 `T-01 ~ T-50`）。
3. **交互四件套防按钮失灵**：全局 `[hidden] { display: none !important; }`、嵌套 `<input type="file">` 防冒泡、选完重置 `value = ""`、异步锁 `buildSeq`；搜索与滑块交互只做局部刷新，禁止整块重绘导致失焦脱手。
4. **实事求是，零虚构数据**：演示数据一律标明「脱敏示例」；无正文或无抓取权限时严禁杜撰事实或指标。
5. **人工确认门禁**：所有对外导出/发布动作保持人工复核放行权（M5 三勾门禁）。
6. **文档同步约定**：每完成大阶段同步更新 `docs/` 手册、本文件与在线预览链接。

---

## 四、本机环境与验证部署约定

- **系统与 Shell**：Windows PowerShell 5.1（勿用 bash 语法 `&&` / `||`）。本机 PATH 中无 Python / Node / .NET SDK。
- **无头 Chrome 验证**：`C:\Program Files\Google\Chrome\Application\chrome.exe` 须用 `Start-Process ... -Wait -NoNewWindow` 调用并配合 URL 编码路径（`[System.Uri]::new(...).AbsoluteUri`）与独立 `--user-data-dir`。
- **GitHub 推送方式**：使用 `gh api` Git Data API 原子提交（`POST /git/blobs` → `POST /git/trees` → `POST /git/commits` → `PATCH /git/refs/heads/main`），JSON 载荷须使用 UTF-8 无 BOM 编码。

---

## 五、全阶段里程碑（阶段 0–7 全部达成）

- **阶段 0**：五层可升级骨架、核心规则引擎、自动化回归基线（`T-01 ~ T-16`）。
- **阶段 1**：v3.0 清透日式卡通手账风外壳、统一简体中文字体（`Fredoka` + `Noto Sans SC`）、`00 工作台总览`。
- **阶段 2（M1 & M3）**：热点灵感池精修、链接/口令解析、双视角拆解与 `L1→L4` 通用深度分析。
- **独立模块 M6**：`06 个人知识库` 全功能闭环。
- **阶段 3（M2）**：IndexedDB 本地数据池、19 列映射增强、UTF-8→GB18030 解码、Upsert 与整库备份恢复（`T-33 ~ T-36`）。
- **阶段 4（M3 下半区）**：防死锁、五维白盒诊断、双博主雷达叠图、导出诊断书 MD 与转存 M6（`T-37 ~ T-40`）。
- **阶段 5（M4）**：`platform|workId` 极端爆款精确剔除前后对照、归因进度条、4 象限筛选与复盘报告 MD（`T-41 ~ T-44`）。
- **阶段 6（M5）**：4 预设滑块局部刷新防脱手、`anglesContextKey` 切页保稿、CTA 编辑与严格三勾人工门禁解锁 5 类导出（`T-45 ~ T-48`）。
- **阶段 7（收官）**：基于用户高清透明原图重制 `maruko` / `shinchan` 双主题 `1260×420` 群像横幅、头像、顶栏微章与 14 张贴纸（BFS 泛洪去底 + 去白边 + SVG 矢量笔记本）、补齐 M0↔M6 知识资产动态条、扩充 `T-49 ~ T-50` 至 **`50 / 50 PASSED`**、终版 `README.md` 与 `docs/07` 简历指南并统一推送上线。

---

## 六、后续全栈演进开场白模板（可选）

```text
请先读取 d:\智能系统\social-media-workbench\HANDOFF.md 了解项目二 v3.0 纯前端收官基线（50/50 PASSED，严禁改动同级 ecommerce-ai-workbench）。

我现在想把项目二往【全栈方向 / 接入外部知识库（如 ima）】演进，请先结合现有的 SMW_FULLSTACK_API_SLOT 与 SMW_HOTSPOT_API_SLOT 给我设计一个最小可落地的后端方案（含服务器选型、成本对比与分步学习路径），有需要决策的点先问我。
```
