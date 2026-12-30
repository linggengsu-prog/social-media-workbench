# 项目二交接文档（HANDOFF.md）

> 更新时间：2026-12-30  
> 用途：跨会话零损耗交接单。每次新开对话先让 AI 读取本文件，即可直接从最新基线推进下一阶段，避免携带历史截图与旧讨论消耗 Token（词元）。

---

## 一、项目身份与在线基线

| 项 | 内容 |
| --- | --- |
| 项目名称 | 社媒数据复盘与 AI 选题决策看板（纯前端 MVP 版） |
| 本地工作区 | `d:\智能系统\social-media-workbench` |
| **绝对隔离红线** | **严禁改动同级项目一 `d:\智能系统\ecommerce-ai-workbench`**（核验最近修改时间：`2026/12/28 15:30:27`） |
| GitHub 仓库 | `linggengsu-prog/social-media-workbench`（分支 `main`） |
| 当前基线提交 | 基于 `1fff569`（阶段 3 已原子推送到 `main`，详见 Git 提交记录） |
| 在线首页 | https://linggengsu-prog.github.io/social-media-workbench/ |
| 常用直达参数 | `?module=m0` 总览 · `?module=m1` 热点池 · `?module=m2` 导入与数据池 · `?module=m3` 拆解与四层分析 · `?module=m6` 个人知识库 · `?autorun=selftest` 自检 |
| 自动化自检基线 | **`36 / 36 PASSED`**（`T-01 ~ T-36`，`#debugErrorLog` 为空） |
| 技术形态 | 零构建纯静态 HTML/CSS/JS（兼容 `file://` 与 GitHub Pages），五层可升级骨架 |
| 配套演进文档 | `d:\智能系统\项目二_社媒工作台_数据池与智能体联动演进方案.docx` |

---

## 二、五层架构与关键契约

### 目录结构
```text
social-media-workbench/
├── index.html                  # 单页四区外壳（含左侧 00~06 导航与自检/AI 配置弹窗）
├── config/rules.js             # 规则外置层（平台别名、19 字段、评分阈值、权重、门禁、皮肤）
├── adapters/modelAdapter.js    # 模型无关适配层（含 generateTopicAngles / generateText，Key 仅存内存）
├── data/
│   ├── samples.js              # 脱敏示例数据（36 条作品 / 12 条热点 / 3 条演练脏数据）
│   └── hotspots.json           # M1 快照槽位静态数据（14 条脱敏热点）
├── vendor/miniXlsx.js          # 离线 XLSX 解析库
├── assets/characters/          # 高清透明角色贴纸与嵌入背景（doraemon / shinchan / maruko / hero-banner.png）
├── styles/                     # tokens.css → base.css → components.css（统一 Fredoka + Noto Sans SC）
├── scripts/
│   ├── localDb.js              # 浏览器端 IndexedDB 本地数据池适配层（smw_local_pool_v1）
│   ├── dataStore.js            # 全局单一数据源 SMW_Store（含知识库 CRUD / 数据池水合 / 整库备份恢复）
│   ├── characters.js           # 统一 1.75px 细线 SVG 图标库、角色贴纸与手账装饰
│   ├── moduleRegistry.js       # 模块插拔注册表 SMW_Modules
│   ├── importer.js             # M2 19 列自动映射、去重与脏数据隔离引擎
│   ├── strategyEngine.js       # M3 博主五维白盒评分与单条爆款提炼引擎
│   ├── videoAnalyzer.js        # M3 链接/口令解析、双视角拆解与通用全领域 L1→L4 深度分析引擎
│   ├── analyticsEngine.js      # M4 多平台复盘与极端爆款剔除计算引擎
│   ├── topicEngine.js          # M5 权重归一化、5 角度发散与四类导出生成器
│   ├── charts.js               # 离线 SVG 图表（雷达图、曲线图、四象限散点图）
│   ├── selftest.js             # 自动化回归断言清单（T-01 ~ T-36）
│   └── app.js                  # 外壳主控、皮肤切换、动态角标、自检弹窗与 AI 弹窗
├── modules/
│   ├── m0-overview.js          # 00 工作台总览（四步闭环 + 贴链接测视频入口）
│   ├── m1-hotspots.js          # 01 热点灵感池（赛道分类 / 精选前 6 / 详案抽屉 / JSON 快照槽位）
│   ├── m2-importer.js          # 02 数据导入体检
│   ├── m3-strategy.js          # 03 拆解与模式决策（L1→L4 深度分析台 + M6 快捷入口条）
│   ├── m4-dashboard.js         # 04 多平台复盘看板
│   ├── m5-topics.js            # 05 选题发散与导出
│   └── m6-knowledge.js         # 06 个人知识库（精细化全功能版）
└── docs/
    ├── 01_项目二架构与概念学习手册.md          # 阶段 0 基础概念与 T-01~T-16
    ├── 02_阶段一至M6迭代概念与排障复盘手册.md  # 阶段 1~M6 概念、排障与 T-17~T-32
    └── 03_阶段三M2与IndexedDB本地数据池学习手册.md # 阶段 3 IndexedDB、Upsert、编码兜底与 T-33~T-36
```

### 关键全局对象与接口槽位
- `window.SMW_LocalDB`（[localDb.js](scripts/localDb.js)）：浏览器端 IndexedDB 本地数据池适配层（`smw_local_pool_v1`，3 个 Object Store：`works` / `dirtyRows` / `meta`，支持静默降级为内存模式）。
- `window.SMW_Store`（[dataStore.js](scripts/dataStore.js)）：统一读写状态、作品/热点/归因/草稿、个人知识库，以及 `hydrateFromLocalDb` / `exportDataPoolJson` / `importDataPoolJson` / `resetPoolToDemo`。
- `window.SMW_ModelAdapter`（[modelAdapter.js](adapters/modelAdapter.js)）：外接 OpenAI 兼容接口适配层；`apiKey` **仅驻留内存变量**，禁止写入 `localStorage`。
- `window.SMW_HOTSPOT_API_SLOT`（定义于 [m1-hotspots.js](modules/m1-hotspots.js)）：M1 热点快照槽位（`endpoint: "data/hotspots.json"`，`fetchSnapshot` / `parseHotspotsText` / `buildTemplateJson`）。
- `window.SMW_FULLSTACK_API_SLOT`（定义于 [videoAnalyzer.js](scripts/videoAnalyzer.js)）：预留全栈后端接口契约（`enabled: false`，3 个标准端点：`/api/extract`、`/api/analyze`、`/api/knowledge`）。

### 持久化存储（`IndexedDB` + `localStorage` 分层）
- **IndexedDB 数据库 `smw_local_pool_v1`**（[localDb.js](scripts/localDb.js)）：托管作品底表 `works`（主键 `platform|workId`）、异常隔离队列 `dirtyRows`、批次历史 `importBatches`（最多 20 批）与 `poolMeta`。启动时异步水合（Hydration），自检期间通过 `setPersistenceSuppressed(true)` 屏蔽写盘保护真实数据。

| `localStorage` 键名 | 所属文件 | 用途 |
| --- | --- | --- |
| `smw-skin` | `scripts/dataStore.js` | 角色主题皮肤（`allstar` / `doraemon` / `shinchan` / `maruko`） |
| `smw-attributions-v1` | `scripts/dataStore.js` | 单篇作品手动归因标签 |
| `smw-locked-anchor-v1` | `scripts/dataStore.js` | M5 锁定的受众锚点 |
| `smw-knowledge-base-v1` | `scripts/dataStore.js` | M6 个人知识库卡片（首次无键时预置 3 张 `origin: "demo"` 脱敏示范卡；主动清空后保持空库） |
| `smw-model-meta` | `adapters/modelAdapter.js` | AI 接口模式 / `baseURL` / 模型名（**严禁存储 `apiKey`**） |

---

## 三、五条工程铁律（每次改动必须遵守）

1. **先骨架与规则，再填页面**：规则与权重外置在 `config/rules.js`，模型调用走 `adapters/modelAdapter.js`，数据统一读写 `SMW_Store`。
2. **修一个真 Bug，必补一条回归断言**：在 `scripts/selftest.js` 持续递增维护（当前 `T-01 ~ T-36`，全绿后同步更新 `index.html` 与 `scripts/app.js` 中的自检摘要文案）。
3. **交互四件套防按钮失灵**：全局 `[hidden] { display: none !important; }`、嵌套 `<input type="file">` 防冒泡（`stopPropagation()`）、选完文件重置 `value = ""`、异步操作加递增序号锁 `buildSeq`；搜索框 `input` 事件只做局部刷新，禁止整块重绘导致失焦。
4. **实事求是，零虚构数据**：演示数据一律标明「脱敏示例」；无正文或无抓取权限时严禁杜撰事实或播放数据；L2 推理严格区分 `hasDigits`（原文出现具体带单位数值）与 `hasQuant`（原文强调量化指标）。
5. **人工确认门禁**：所有对外导出/发布动作保持人工复核放行权（M5 三勾门禁）。
6. **文档同步约定**：每完成一个大阶段，必须同步在 `docs/` 下更新或追加概念与排障复盘手册（及本文件基线 SHA 与自检数），保证学习沉淀与代码进度一致。

---

## 四、本机环境与验证部署约定

- **系统与 Shell**：Windows PowerShell 5.1（勿用 bash 语法 `&&` / `||` / `head` / `grep`）。本机 PATH 中无 Python / Node / .NET SDK。
- **无头 Chrome 验证**：`C:\Program Files\Google\Chrome\Application\chrome.exe` + `--headless=new --no-sandbox --disable-gpu --user-data-dir=<独立临时目录>`。
  - PowerShell 双引号内带查询参数必须写成 `"${baseUrl}?autorun=selftest"`（否则 `$baseUrl?` 会被解析成空变量名）。
  - 移动端截图宽度使用 `520`（Windows Chrome 存在约 500px 最小窗口宽度限制）。
  - 每次 UI 改动须核验桌面端与移动端截图及 `#debugErrorLog` 为空。
- **GitHub 推送方式**：沙箱内直接 `git push` 不可用；统一使用顶层 **`gh api` Git Data API** 原子提交（`POST /git/blobs` → `POST /git/trees` → `POST /git/commits` → `PATCH /git/refs/heads/main`）。JSON 请求体须用 **UTF-8 无 BOM**（`New-Object System.Text.UTF8Encoding($false)`）写出。**每次推送完成后必须在回复中附上可点击的在线预览链接**（首页 + 本阶段改动模块直达 + `?autorun=selftest` 自检直达）。

---

## 五、进度与后续路线图

### 已完成并上线（commit `e285613`）
- **阶段 0**：五层可升级骨架、核心规则引擎、自动化回归基线。
- **阶段 1**：v3.0 清透日式卡通手账风外壳、统一简体中文字体（`Fredoka` + `Noto Sans SC`）、嵌入式天空云朵 Hero 横幅、`00 工作台总览`。
- **阶段 2（M1）**：热点灵感池精修、赛道分类 tabs、精选前 6 张与展开/收起、详案抽屉、JSON 快照槽位。
- **阶段 2（M3 增强）**：作品链接/口令解析（修复图文面经误判为口播）、双视角拆解卡片、v3.3 通用全领域四层深度分析（`L1 → L2 → L3 → L4`）与 `SMW_FULLSTACK_API_SLOT` 预留契约。
- **独立模块 M6（`06 个人知识库`）**：四格 KPI 带、分类/状态/标签筛选、不失焦搜索、置顶星标、新建/就地编辑（含个人复盘笔记）、L4 行动清单逐条勾选打钩、3 张脱敏示范卡（清空不误删用户卡）、JSON 备份与去重回导、单卡/筛选/整库 Markdown 导出、一键送去 M5 选题；M3 底部精简为 `#m3KbBar` 快捷入口条。
- **阶段 3（M2 数据导入体检精修 + IndexedDB 本地数据池）**：新增 `scripts/localDb.js`（`smw_local_pool_v1` 异步水合/原子事务写盘/降级保护）、强化 `importer.js`（日期补零 Bug 修复、中文日期/时间戳/`1分30秒`/`亿` 单位、CSV UTF-8→GB18030 自动回退解码、Upsert 增量刷新、异常 CSV BOM 导出）、精修 M2 v3.0 界面（手账头卡、数据池状态条、整库备份/恢复 JSON、前 5 行标准化预览、默认折叠 4 分组映射摘要条、6 类全量行内修正、不失焦底表速览与批次历史双标签卡），补齐 `T-33 ~ T-36` 与 [03_阶段三M2与IndexedDB本地数据池学习手册.md](docs/03_阶段三M2与IndexedDB本地数据池学习手册.md)。

### 待推进阶段（下一会话从阶段 4 开始）
1. **阶段 4（下一优先）**：M3 下半区（对标博主选择器与五维白盒评分诊断区）视觉与交互精修。
2. **阶段 5**：M4 四平台自适应 `2×2` 图表排版与极端爆款剔除交互核验。
3. **阶段 6**：M5 权重重排、5 角度发散与三勾导出门禁复核。
4. **阶段 7**：正式版角色横幅替换（哆啦A梦 + 大雄 + 静香）、皮肤细节与收官文档。

---

## 六、新会话开场白模板（直接复制使用）

```text
请先读取 d:\智能系统\social-media-workbench\HANDOFF.md 了解项目二当前基线（36/36 PASSED，严禁改动同级 ecommerce-ai-workbench）。

我们现在进入【阶段 4：M3 下半区（对标博主选择器与五维白盒评分诊断区）视觉与交互精修】，请先检查现有 modules/m3-strategy.js 与 scripts/strategyEngine.js，给出精简的改造方案与验收标准，有需要决策的点先问我，确认后再动工。
```
