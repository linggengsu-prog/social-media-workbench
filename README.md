# 项目二：社媒数据复盘与 AI 选题决策看板（纯前端 MVP）

> **实事求是声明**：本工作台内置的所有账号名、热点卡片、播放量与涨粉数值均为**脱敏示例数据**，仅用于离线演示与回归自检。在接入真实账号周期基线前，页面与文档绝不宣称任何未经验证的效率或转化提升百分比。

## 一、打开方式（零构建纯静态）

- **本地直接双击**：用 Chrome / Edge 打开 [index.html](index.html) 即可完整交互，兼容 `file://` 协议与 GitHub Pages 静态托管，数据完全不出本机。
- **URL 快捷参数**：
  - `?module=m1|m2|m3|m4|m5`：指定初始打开的模块（默认首屏 `m1`）；
  - `?skin=allstar|doraemon|shinchan|maruko`：指定初始童年主题皮肤；
  - `?autorun=selftest`：打开即弹出 `T-01 ~ T-16` 自动化回归自检报告。

## 二、五大模块概览

1. **M1 社媒热点灵感池**：平台筛选、热度排序、手动速记、导入 `hotspots.json`，预留后端实时热榜接口槽位 `window.SMW_HOTSPOT_API_SLOT`，配备粉色任意门一键带入 M5 发散。
2. **M2 数据导入与清洗体检台**：哆啦A梦四次元口袋本地拖拽上传（支持 `.xlsx` 纯原生离线解压、`.csv`、`.json`），自动映射 19 项核心字段、去重并标黄隔离脏数据（支持行内修正重新入库）。
3. **M3 作品/博主精华拆解 &「矩阵 vs 垂直」模式决策台（核心亮点）**：小样本 `< 3` 条触发保护不强判；白盒计算 5 维雷达图 + 可折叠公式依据 + 动态打法执行清单；单条爆款前 3 秒钩子、互动构成与可复用结构公式拆解。
4. **M4 多平台复盘看板**：支持时间范围、时长段与「剔除单条极端爆款再算基准线」口径开关；5 张悬停/点击显示公式的 KPI 卡；2×2 纯白高对比原生 SVG/网格图表；点击明细行或散点打开右侧复盘归因抽屉并盖小红花标记。
5. **M5 完播+热度发散选题台 & 受众塑形 + 审核导出**：4 根权重滑块实时重排选题、无约束 5 角度可编辑发散卡片（默认离线模板，可选外接大模型 API）、受众特色锚点锁定；**默认锁定 4 类文件导出，勾选全部 3 项人工复核后方可下载**（其中 `周度内容排期表.csv` 强制前置 `UTF-8 BOM` 防 Excel 乱码）。

## 三、童年主题皮肤与可选高清贴纸

- 默认内置 **4 套可一键切换皮肤**：童年全明星（默认）、哆啦A梦·四次元蓝、蜡笔小新·春日部波普、樱桃小丸子·昭和暖手账。
- 所有角色与道具默认由 [scripts/characters.js](scripts/characters.js) 以**多色手绘粗描边内联 SVG** 渲染，零外网依赖不裂图；如需升级透明底 PNG 贴纸，可按 [assets/characters/README.txt](assets/characters/README.txt) 放入同名文件并访问 `?stickers=png` 自动启用。

## 四、五层可升级骨架

```text
config/rules.js            # [层 2] 版本化规则与 19 列别名唯一事实源
adapters/modelAdapter.js   # [层 5] 模型无关适配层（内存级 Key + 离线自动降级）
data/samples.js            # 36 条全量脱敏示例 + 3 条脏数据演练行 + 12 条热点
vendor/miniXlsx.js         # 零依赖纯原生 CSV & .xlsx(OOXML) 解析器
scripts/importer.js        # [层 3] 字段映射 / 去重 / 脏数据隔离纯函数引擎
scripts/strategyEngine.js  # [层 3] M3 博主聚合与五维白盒战略判定引擎
scripts/analyticsEngine.js # [层 3] M4 多平台口径聚合与极端爆款剔除引擎
scripts/topicEngine.js     # [层 3] M5 权重归一化、5 角度发散与 4 文件导出器
scripts/charts.js          # 纯原生零外网依赖 SVG/网格图表引擎
scripts/characters.js      # 童年角色与道具内联 SVG 库
scripts/dataStore.js       # 全局单一数据源与递增序号锁 buildSeq
scripts/moduleRegistry.js  # [层 1] M1~M5 可插拔模块路由注册表
scripts/selftest.js        # [层 6] T-01 ~ T-16 自动化回归自检清单
scripts/app.js             # 外壳主控制器（皮肤/平台/抽屉/弹窗/Toast）
modules/m1~m5-*.js         # 五大独立业务模块
```
