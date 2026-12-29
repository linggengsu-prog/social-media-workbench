/* ==========================================================================
   全量脱敏示例数据集（data/samples.js）
   说明：以下账号名、作品 ID、热点与数值均为脱敏演示示例，仅用于本地离线
   演示与回归自检，不代表任何真实账号经营数据或未实测效果提升承诺。
   ========================================================================== */

(function (global) {
  "use strict";

  var SAMPLES = {
    datasetLabel: "脱敏示例 · 36 条",
    snapshotTime: "2026-12-29 09:30（脱敏示例快照）",
    isDemo: true,

    /* -------------------- 36 条有效多平台脱敏作品 --------------------
       - 抖音 20 条（主聚焦）
       - 小红书 6 条
       - B站 5 条
       - 微博 5 条
       设计目的：
       - @阿哲效率实验室（抖音 9 条）：高个人 IP / 强涨粉稳定 → 垂直深耕单号
       - @小橙好物清单（抖音 8 条）：模板可复制 / 泛化稳定 → 矩阵赛马
       - @丸子手作日常（抖音 3 条 + 小红书 6 条）：兼具人设与模板 → 混合过渡型
       - @大雄数码测评（B站 5 条 + 微博 3 条）：验证 B站三连率 / 微博转发率
       - @新芽试水号（抖音 2 条 + 微博 2 条）：抖音单平台 < 3 条，验证小样本保护
       ---------------------------------------------------------------- */
    works: [
      // === @阿哲效率实验室（抖音 9 条 · 垂直深耕样本） ===
      {
        platform: "douyin", accountName: "@阿哲效率实验室", workId: "DY-AZ-001",
        title: "别再用手动粘贴合并十张表了，这个 20 秒思路直接救命",
        publishedAt: "2026-12-03 19:20", durationSec: 42, tags: ["职场提效", "表格技巧", "口播干货"],
        views: 128000, completionRate: 41.2, retention3s: 74.5, avgWatchSec: 27.6,
        likes: 6420, comments: 890, collects: 4180, shares: 920, followerGain: 1680,
        fansTotal: 146000, totalWorks: 118, niche: "职场效率"
      },
      {
        platform: "douyin", accountName: "@阿哲效率实验室", workId: "DY-AZ-002",
        title: "开会前一小时才通知要做周报？跟着我三步搭好结构",
        publishedAt: "2026-12-06 20:10", durationSec: 46, tags: ["职场提效", "汇报思路", "口播干货"],
        views: 96500, completionRate: 39.8, retention3s: 71.2, avgWatchSec: 28.4,
        likes: 4920, comments: 715, collects: 3620, shares: 680, followerGain: 1240,
        fansTotal: 146000, totalWorks: 118, niche: "职场效率"
      },
      {
        platform: "douyin", accountName: "@阿哲效率实验室", workId: "DY-AZ-003",
        title: "为什么你的 PPT 总被说没重点？先改这一个字号习惯",
        publishedAt: "2026-12-09 18:45", durationSec: 38, tags: ["职场提效", "PPT排版", "口播干货"],
        views: 152000, completionRate: 43.6, retention3s: 76.8, avgWatchSec: 26.9,
        likes: 7850, comments: 1020, collects: 5140, shares: 1160, followerGain: 2150,
        fansTotal: 146000, totalWorks: 118, niche: "职场效率"
      },
      {
        platform: "douyin", accountName: "@阿哲效率实验室", workId: "DY-AZ-004",
        title: "刚入职就被甩烂摊子？用这一页交接清单保护自己",
        publishedAt: "2026-12-12 19:50", durationSec: 44, tags: ["职场提效", "沟通模板", "口播干货"],
        views: 88400, completionRate: 38.4, retention3s: 69.5, avgWatchSec: 26.1,
        likes: 4120, comments: 690, collects: 2890, shares: 540, followerGain: 1180,
        fansTotal: 146000, totalWorks: 118, niche: "职场效率"
      },
      {
        platform: "douyin", accountName: "@阿哲效率实验室", workId: "DY-AZ-005",
        title: "实测对比：用 AI 写日报前先加这两句背景，差别太大了",
        publishedAt: "2026-12-15 20:30", durationSec: 39, tags: ["职场提效", "AI办公", "口播干货"],
        views: 495000, completionRate: 45.8, retention3s: 79.4, avgWatchSec: 29.2,
        likes: 28400, comments: 3120, collects: 19600, shares: 4850, followerGain: 6820,
        fansTotal: 146000, totalWorks: 118, niche: "职场效率"
      },
      {
        platform: "douyin", accountName: "@阿哲效率实验室", workId: "DY-AZ-006",
        title: "邮件主题这么写，领导回复速度明显不一样",
        publishedAt: "2026-12-18 12:15", durationSec: 35, tags: ["职场提效", "沟通模板", "口播干货"],
        views: 74200, completionRate: 36.9, retention3s: 67.3, avgWatchSec: 22.8,
        likes: 3480, comments: 530, collects: 2410, shares: 490, followerGain: 920,
        fansTotal: 146000, totalWorks: 118, niche: "职场效率"
      },
      {
        platform: "douyin", accountName: "@阿哲效率实验室", workId: "DY-AZ-007",
        title: "年底复盘别只写辛苦了，用 3 列对比把功劳亮出来",
        publishedAt: "2026-12-21 19:35", durationSec: 48, tags: ["职场提效", "汇报思路", "口播干货"],
        views: 112000, completionRate: 40.5, retention3s: 72.1, avgWatchSec: 30.1,
        likes: 5980, comments: 840, collects: 4720, shares: 810, followerGain: 1540,
        fansTotal: 146000, totalWorks: 118, niche: "职场效率"
      },
      {
        platform: "douyin", accountName: "@阿哲效率实验室", workId: "DY-AZ-008",
        title: "我把文件夹重新命名成这样后，找旧资料再也没慌过",
        publishedAt: "2026-12-24 21:20", durationSec: 36, tags: ["职场提效", "文件管理", "口播干货"],
        views: 68900, completionRate: 37.5, retention3s: 68.2, avgWatchSec: 23.0,
        likes: 3120, comments: 460, collects: 2740, shares: 380, followerGain: 840,
        fansTotal: 146000, totalWorks: 118, niche: "职场效率"
      },
      {
        platform: "douyin", accountName: "@阿哲效率实验室", workId: "DY-AZ-009",
        title: "新人做表格最容易被扣分的 3 个低级小细节",
        publishedAt: "2026-12-27 19:15", durationSec: 41, tags: ["职场提效", "表格技巧", "口播干货"],
        views: 91200, completionRate: 42.1, retention3s: 74.0, avgWatchSec: 27.2,
        likes: 4790, comments: 640, collects: 3560, shares: 610, followerGain: 1320,
        fansTotal: 146000, totalWorks: 118, niche: "职场效率"
      },

      // === @小橙好物清单（抖音 8 条 · 矩阵赛马样本） ===
      {
        platform: "douyin", accountName: "@小橙好物清单", workId: "DY-XC-001",
        title: "桌面太乱？3 个 20 块内小收纳件前后对比",
        publishedAt: "2026-12-04 12:20", durationSec: 21, tags: ["好物清单", "桌面改造", "前后对比"],
        views: 64000, completionRate: 34.2, retention3s: 63.5, avgWatchSec: 12.1,
        likes: 1850, comments: 95, collects: 620, shares: 140, followerGain: 115,
        fansTotal: 52000, totalWorks: 264, niche: "居家好物"
      },
      {
        platform: "douyin", accountName: "@小橙好物清单", workId: "DY-XC-002",
        title: "租房厨房必入清单：第 2 个小夹子真省地方",
        publishedAt: "2026-12-07 18:10", durationSec: 19, tags: ["好物清单", "租房神器", "前后对比"],
        views: 58200, completionRate: 35.6, retention3s: 64.8, avgWatchSec: 11.4,
        likes: 1620, comments: 84, collects: 540, shares: 125, followerGain: 98,
        fansTotal: 52000, totalWorks: 264, niche: "居家好物"
      },
      {
        platform: "douyin", accountName: "@小橙好物清单", workId: "DY-XC-003",
        title: "出差背包怎么塞才不鼓？4 样平价分装实拍",
        publishedAt: "2026-12-10 21:40", durationSec: 24, tags: ["好物清单", "出行收纳", "前后对比"],
        views: 61500, completionRate: 33.8, retention3s: 61.9, avgWatchSec: 13.0,
        likes: 1710, comments: 76, collects: 490, shares: 110, followerGain: 105,
        fansTotal: 52000, totalWorks: 264, niche: "居家好物"
      },
      {
        platform: "douyin", accountName: "@小橙好物清单", workId: "DY-XC-004",
        title: "卫生间缝隙别浪费，这种抽拉盒居然刚刚好",
        publishedAt: "2026-12-13 09:30", durationSec: 14, tags: ["好物清单", "居家收纳", "前后对比"],
        views: 72400, completionRate: 36.1, retention3s: 65.4, avgWatchSec: 9.2,
        likes: 2040, comments: 102, collects: 710, shares: 158, followerGain: 122,
        fansTotal: 52000, totalWorks: 264, niche: "居家好物"
      },
      {
        platform: "douyin", accountName: "@小橙好物清单", workId: "DY-XC-005",
        title: "工位午休三件套测评：便宜也能睡舒服吗",
        publishedAt: "2026-12-16 13:10", durationSec: 28, tags: ["好物清单", "工位好物", "前后对比"],
        views: 53800, completionRate: 32.9, retention3s: 60.8, avgWatchSec: 14.5,
        likes: 1490, comments: 68, collects: 430, shares: 92, followerGain: 86,
        fansTotal: 52000, totalWorks: 264, niche: "居家好物"
      },
      {
        platform: "douyin", accountName: "@小橙好物清单", workId: "DY-XC-006",
        title: "数据线一团糟？这 3 个固定小技巧照抄就行",
        publishedAt: "2026-12-19 20:05", durationSec: 18, tags: ["好物清单", "桌面改造", "前后对比"],
        views: 68900, completionRate: 35.1, retention3s: 64.0, avgWatchSec: 10.6,
        likes: 1920, comments: 88, collects: 640, shares: 145, followerGain: 112,
        fansTotal: 52000, totalWorks: 264, niche: "居家好物"
      },
      {
        platform: "douyin", accountName: "@小橙好物清单", workId: "DY-XC-007",
        title: "冬天衣柜挂不下？换这种植绒衣架立刻腾出一半",
        publishedAt: "2026-12-22 18:55", durationSec: 22, tags: ["好物清单", "居家收纳", "前后对比"],
        views: 60100, completionRate: 34.8, retention3s: 62.7, avgWatchSec: 12.0,
        likes: 1680, comments: 74, collects: 515, shares: 118, followerGain: 94,
        fansTotal: 52000, totalWorks: 264, niche: "居家好物"
      },
      {
        platform: "douyin", accountName: "@小橙好物清单", workId: "DY-XC-008",
        title: "抽屉分格小妙招：袜子充电器一秒分清",
        publishedAt: "2026-12-26 11:45", durationSec: 16, tags: ["好物清单", "居家收纳", "前后对比"],
        views: 55900, completionRate: 34.0, retention3s: 63.1, avgWatchSec: 9.8,
        likes: 1510, comments: 63, collects: 470, shares: 101, followerGain: 88,
        fansTotal: 52000, totalWorks: 264, niche: "居家好物"
      },

      // === @丸子手作日常（抖音 3 条 + 小红书 6 条） ===
      {
        platform: "douyin", accountName: "@丸子手作日常", workId: "DY-WZ-001",
        title: "把旧快递盒改成可爱漫画风笔筒，全程只花十分钟",
        publishedAt: "2026-12-08 17:40", durationSec: 52, tags: ["手作DIY", "旧物改造", "治愈日常"],
        views: 42300, completionRate: 28.6, retention3s: 58.2, avgWatchSec: 24.0,
        likes: 2180, comments: 215, collects: 1360, shares: 245, followerGain: 340,
        fansTotal: 38000, totalWorks: 76, niche: "手工手账"
      },
      {
        platform: "douyin", accountName: "@丸子手作日常", workId: "DY-WZ-002",
        title: "周末摊开一桌贴纸，做一页昭和风小丸子手账",
        publishedAt: "2026-12-14 21:50", durationSec: 65, tags: ["手账排版", "治愈日常", "贴纸分享"],
        views: 31800, completionRate: 22.4, retention3s: 52.8, avgWatchSec: 23.5,
        likes: 1740, comments: 186, collects: 1120, shares: 168, followerGain: 290,
        fansTotal: 38000, totalWorks: 76, niche: "手工手账"
      },
      {
        platform: "douyin", accountName: "@丸子手作日常", workId: "DY-WZ-003",
        title: "震惊！用厨房纸也能拓印出复古漫画网点背景",
        publishedAt: "2026-12-23 19:05", durationSec: 29, tags: ["手作DIY", "创意技巧", "治愈日常"],
        views: 84200, completionRate: 26.8, retention3s: 61.5, avgWatchSec: 13.8,
        likes: 2620, comments: 142, collects: 980, shares: 310, followerGain: 210,
        fansTotal: 38000, totalWorks: 76, niche: "手工手账"
      },
      {
        platform: "xiaohongshu", accountName: "@丸子手作日常", workId: "XHS-WZ-001",
        title: "手账党抄作业｜5 套奶油暖色撞色公式直接套用",
        publishedAt: "2026-12-05 20:15", durationSec: 32, tags: ["手账排版", "配色公式", "干货清单"],
        views: 28600, completionRate: 36.2, retention3s: 66.0, avgWatchSec: 18.4,
        likes: 1940, comments: 164, collects: 2860, shares: 312, followerGain: 410,
        fansTotal: 64000, totalWorks: 142, niche: "手工手账"
      },
      {
        platform: "xiaohongshu", accountName: "@丸子手作日常", workId: "XHS-WZ-002",
        title: "零基础也能画！3 笔搞定小新风粗描边小图标",
        publishedAt: "2026-12-10 12:30", durationSec: 28, tags: ["简笔画", "漫画风", "干货清单"],
        views: 35400, completionRate: 38.5, retention3s: 69.2, avgWatchSec: 17.6,
        likes: 2460, comments: 210, collects: 3690, shares: 428, followerGain: 520,
        fansTotal: 64000, totalWorks: 142, niche: "手工手账"
      },
      {
        platform: "xiaohongshu", accountName: "@丸子手作日常", workId: "XHS-WZ-003",
        title: "桌面文具整理日记｜把好心情塞进透明抽屉",
        publishedAt: "2026-12-13 21:10", durationSec: 24, tags: ["桌面改造", "治愈日常", "文具分享"],
        views: 19800, completionRate: 33.1, retention3s: 62.4, avgWatchSec: 13.5,
        likes: 1280, comments: 112, collects: 1580, shares: 175, followerGain: 230,
        fansTotal: 64000, totalWorks: 142, niche: "手工手账"
      },
      {
        platform: "xiaohongshu", accountName: "@丸子手作日常", workId: "XHS-WZ-004",
        title: "昭和杂货铺感胶带怎么拼才不乱？3 条留白规则",
        publishedAt: "2026-12-17 19:20", durationSec: 36, tags: ["手账排版", "排版技巧", "干货清单"],
        views: 24100, completionRate: 35.4, retention3s: 64.5, avgWatchSec: 19.2,
        likes: 1620, comments: 145, collects: 2430, shares: 268, followerGain: 345,
        fansTotal: 64000, totalWorks: 142, niche: "手工手账"
      },
      {
        platform: "xiaohongshu", accountName: "@丸子手作日常", workId: "XHS-WZ-005",
        title: "打印一张自制周计划表，每天打卡盖小红花太治愈",
        publishedAt: "2026-12-20 09:45", durationSec: 26, tags: ["周计划", "效率手账", "干货清单"],
        views: 41200, completionRate: 40.8, retention3s: 71.0, avgWatchSec: 17.8,
        likes: 3120, comments: 285, collects: 4820, shares: 590, followerGain: 680,
        fansTotal: 64000, totalWorks: 142, niche: "手工手账"
      },
      {
        platform: "xiaohongshu", accountName: "@丸子手作日常", workId: "XHS-WZ-006",
        title: "翻包记｜平价实用又不丑的随身本子合集",
        publishedAt: "2026-12-25 18:30", durationSec: 40, tags: ["文具分享", "好物清单", "治愈日常"],
        views: 17600, completionRate: 31.2, retention3s: 59.8, avgWatchSec: 18.9,
        likes: 1090, comments: 94, collects: 1310, shares: 142, followerGain: 185,
        fansTotal: 64000, totalWorks: 142, niche: "手工手账"
      },

      // === @大雄数码测评（B站 5 条 + 微博 3 条） ===
      {
        platform: "bilibili", accountName: "@大雄数码测评", workId: "BV-DX-001",
        title: "百元蓝牙鼠标横评：手感、续航与静音一次测透",
        publishedAt: "2026-12-06 18:00", durationSec: 185, tags: ["数码测评", "外设对比", "干货清单"],
        views: 48600, completionRate: 34.5, retention3s: 72.0, avgWatchSec: 102.4,
        likes: 3820, comments: 460, collects: 2940, shares: 680, followerGain: 890,
        fansTotal: 92000, totalWorks: 84, niche: "数码外设"
      },
      {
        platform: "bilibili", accountName: "@大雄数码测评", workId: "BV-DX-002",
        title: "别再为伪概念买单！显示器护眼模式原理大白话拆解",
        publishedAt: "2026-12-11 19:30", durationSec: 224, tags: ["数码科普", "避坑指南", "反常识"],
        views: 67200, completionRate: 37.8, retention3s: 75.4, avgWatchSec: 128.0,
        likes: 5640, comments: 720, collects: 4180, shares: 920, followerGain: 1340,
        fansTotal: 92000, totalWorks: 84, niche: "数码外设"
      },
      {
        platform: "bilibili", accountName: "@大雄数码测评", workId: "BV-DX-003",
        title: "旧笔记本别急着换！3 个低成本清灰升级实测",
        publishedAt: "2026-12-16 20:00", durationSec: 162, tags: ["数码测评", "省钱攻略", "干货清单"],
        views: 52100, completionRate: 36.1, retention3s: 71.5, avgWatchSec: 94.2,
        likes: 4120, comments: 510, collects: 3250, shares: 740, followerGain: 980,
        fansTotal: 92000, totalWorks: 84, niche: "数码外设"
      },
      {
        platform: "bilibili", accountName: "@大雄数码测评", workId: "BV-DX-004",
        title: "宿舍桌面理线大改造：从蜘蛛网到清爽只需两样东西",
        publishedAt: "2026-12-21 17:45", durationSec: 140, tags: ["桌面改造", "学生党", "前后对比"],
        views: 39400, completionRate: 33.4, retention3s: 69.0, avgWatchSec: 76.5,
        likes: 2890, comments: 320, collects: 2140, shares: 460, followerGain: 620,
        fansTotal: 92000, totalWorks: 84, niche: "数码外设"
      },
      {
        platform: "bilibili", accountName: "@大雄数码测评", workId: "BV-DX-005",
        title: "充电头功率标 100W 为啥充得还是慢？协议一张图讲清",
        publishedAt: "2026-12-26 21:00", durationSec: 198, tags: ["数码科普", "避坑指南", "干货清单"],
        views: 74500, completionRate: 39.2, retention3s: 77.1, avgWatchSec: 118.6,
        likes: 6420, comments: 810, collects: 4960, shares: 1120, followerGain: 1580,
        fansTotal: 92000, totalWorks: 84, niche: "数码外设"
      },
      {
        platform: "weibo", accountName: "@大雄数码测评", workId: "WB-DX-001",
        title: "快充协议避坑长图：买线前先核对这 3 个字母",
        publishedAt: "2026-12-12 10:20", durationSec: 30, tags: ["数码科普", "避坑指南"],
        views: 42800, completionRate: 29.4, retention3s: 60.5, avgWatchSec: 15.2,
        likes: 860, comments: 142, collects: 620, shares: 1280, followerGain: 290,
        fansTotal: 41000, totalWorks: 312, niche: "数码外设"
      },
      {
        platform: "weibo", accountName: "@大雄数码测评", workId: "WB-DX-002",
        title: "键盘进水急救正确顺序，转给身边的手滑党",
        publishedAt: "2026-12-18 14:30", durationSec: 25, tags: ["应急技巧", "数码科普"],
        views: 56400, completionRate: 31.8, retention3s: 63.2, avgWatchSec: 13.8,
        likes: 1120, comments: 198, collects: 940, shares: 2140, followerGain: 380,
        fansTotal: 41000, totalWorks: 312, niche: "数码外设"
      },
      {
        platform: "weibo", accountName: "@大雄数码测评", workId: "WB-DX-003",
        title: "今年用过最顺手的 4 个免费开源小工具速递",
        publishedAt: "2026-12-24 11:10", durationSec: 35, tags: ["工具清单", "科技尝鲜"],
        views: 38200, completionRate: 27.6, retention3s: 58.9, avgWatchSec: 16.4,
        likes: 790, comments: 118, collects: 580, shares: 1090, followerGain: 245,
        fansTotal: 41000, totalWorks: 312, niche: "数码外设"
      },

      // === @新芽试水号（抖音 2 条 + 微博 2 条，专门用于验证抖音单平台 <3 条小样本保护） ===
      {
        platform: "douyin", accountName: "@新芽试水号", workId: "DY-XY-001",
        title: "第一次试拍：用手机拍桌面俯拍怎么打光不反光",
        publishedAt: "2026-12-22 21:30", durationSec: 34, tags: ["拍摄技巧", "新手试水"],
        views: 11200, completionRate: 27.4, retention3s: 56.8, avgWatchSec: 16.1,
        likes: 340, comments: 32, collects: 190, shares: 28, followerGain: 45,
        fansTotal: 1200, totalWorks: 4, niche: "摄影入门"
      },
      {
        platform: "douyin", accountName: "@新芽试水号", workId: "DY-XY-002",
        title: "剪辑卡点老是慢半拍？打开这个隐藏波形开关",
        publishedAt: "2026-12-27 22:05", durationSec: 26, tags: ["剪辑技巧", "新手试水"],
        views: 14800, completionRate: 30.2, retention3s: 59.4, avgWatchSec: 14.0,
        likes: 460, comments: 41, collects: 260, shares: 36, followerGain: 62,
        fansTotal: 1200, totalWorks: 4, niche: "摄影入门"
      }
    ],

    /* -------------------- 3 条异常脏数据演练行（供 M2 体检隔离展示） -------------------- */
    demoDirtyRows: [
      {
        "平台": "抖音", "账号名": "@阿哲效率实验室", "作品ID": "DY-DIRTY-01",
        "标题": "异常演练：完播率超过 100% 的脏记录", "发布时间": "2026-12-28 19:00",
        "时长": 35, "标签": "异常测试", "播放量": 18200, "完播率": "128%",
        "3秒留存": "72%", "平均观看时长": 24, "点赞": 620, "评论": 48,
        "收藏": 210, "转发": 35, "涨粉": 90, "粉丝总量": 146000, "作品数": 118, "赛道": "职场效率"
      },
      {
        "平台": "小红书", "账号名": "@丸子手作日常", "作品ID": "XHS-DIRTY-02",
        "标题": "异常演练：缺失发布日期的记录", "发布时间": "",
        "时长": 28, "标签": "异常测试", "播放量": 9500, "完播率": "31%",
        "3秒留存": "58%", "平均观看时长": 15, "点赞": 430, "评论": 26,
        "收藏": 380, "转发": 41, "涨粉": 54, "粉丝总量": 64000, "作品数": 142, "赛道": "手工手账"
      },
      {
        "平台": "抖音", "账号名": "@小橙好物清单", "作品ID": "DY-DIRTY-03",
        "标题": "异常演练：0 播放却有互动的异常行", "发布时间": "2026-12-28 12:10",
        "时长": 20, "标签": "异常测试", "播放量": 0, "完播率": "0%",
        "3秒留存": "0%", "平均观看时长": 0, "点赞": 42, "评论": 6,
        "收藏": 11, "转发": 3, "涨粉": 2, "粉丝总量": 52000, "作品数": 264, "赛道": "居家好物"
      }
    ],

    /* -------------------- 12 条多平台脱敏热点灵感（含完整详案） -------------------- */
    hotspots: [
      {
        id: "HS-001", platform: "douyin", level: "飙升", heatScore: 96,
        title: "年底复盘汇报怎么不写流水账？「三列对比法」刷屏",
        lifecycle: "爆发期", niche: "职场效率",
        angleHint: "切入「反转+干货清单」：先吐槽假大空年终总结，再上 3 列对比实拍",
        tags: ["职场提效", "汇报思路", "干货清单"],
        summary: "年底述职与周报高峰期，「结果倒推+数据对比」结构比长篇流水账更容易赢得领导注意力，收藏和转发需求集中爆发。",
        targetAudience: "22–35 岁职场打工人、运营/产品/项目执行岗位，痛点是做了很多事但汇报抓不住重点。",
        hookScript: "年终汇报还在按一月到十二月写流水账？领导看三行就划走了。换成这三列，两分钟把苦劳讲成功劳。",
        beatOutline: [
          "0-3s 开场：左右展示「密密麻麻流水账 PPT」与「三列对比表」强烈反差",
          "4-28s 展开：逐列讲解「目标基准 / 核心动作 / 量化结果」，配套一个职场真实改写例子",
          "29-38s 转化：定格三列表格方便截屏，结尾引导「评论区打 666 或收藏套模板」"
        ],
        pitfalls: "避免整段念 PPT 概念，必须用真实前后改写文案对照；每列文字控制在 12 字以内便于手机端看清。"
      },
      {
        id: "HS-002", platform: "douyin", level: "飙升", heatScore: 93,
        title: "AI 提示词「先给反例再提要求」实测效果差距讨论",
        lifecycle: "爆发期", niche: "职场效率",
        angleHint: "用左右分屏强画面对比，直接看同一段任务的改写前后",
        tags: ["AI办公", "职场提效", "前后对比"],
        summary: "大众已看腻泛泛的「万能提示词」，现在更偏爱能肉眼看出差异的实测对比；加入反例约束可显著减少 AI 空话。",
        targetAudience: "经常用 AI 写文案/做总结的办公人群，痛点是生成内容太官方、充满 AI 味。",
        hookScript: "别再直接让 AI 帮你润色了！试着先甩给它一段你最讨厌的废话当反例，结果直接判若两人。",
        beatOutline: [
          "0-3s 开场：屏幕一分为二，左侧放「直接提问输出」，右侧打码制造悬念",
          "4-26s 展开：逐字亮出「先给反例+禁用词」提示词模板，揭晓右侧清爽版本",
          "27-35s 转化：总结 3 句可直接抄走的约束口诀，引导点赞收藏下次复制"
        ],
        pitfalls: "不要展示超过 100 字的大段小字代码框；只高亮改变结果的关键两句话，节奏才紧凑。"
      },
      {
        id: "HS-003", platform: "xiaohongshu", level: "飙升", heatScore: 91,
        title: "昭和暖漫风手账周计划模板兴起，打卡盖章氛围拉满",
        lifecycle: "爬坡期", niche: "手工手账",
        angleHint: "分享奶油纸底配色参数 + 一张可直接打印的周计划排版图",
        tags: ["手账排版", "周计划", "配色公式"],
        summary: "低饱和奶油纸底+柔和蓝粉黄胶带的治愈感排版在小红书高收藏走强，兼具「审美愉悦」与「拿来即用打印」双重价值。",
        targetAudience: "喜欢手账、电子笔记、自律打卡的学生党与轻职场女性，痛点是排版显得杂乱。",
        hookScript: "总觉得自己的周计划本越写越乱？把底色换成这组奶油暖色调，每天打卡像翻开童年漫画书。",
        beatOutline: [
          "0-3s 首图/开场：俯拍阳光桌面盖章特写，标题突出「可打印模板 + 配色值」",
          "4-20s 展开：拆解 3 组HEX色号（奶油底/晴空蓝/樱花粉）与 4 格留白比例",
          "21-28s 转化：放全屏干净空白模板页，引导「收藏+关注」按周打卡"
        ],
        pitfalls: "切忌堆满贴纸掩盖留白；配色数量控制在主色 1 + 点缀 2 以内，否则打印发灰。"
      },
      {
        id: "HS-004", platform: "bilibili", level: "新晋", heatScore: 88,
        title: "百元桌面改造挑战：不换大件怎么靠理线和小灯提质感",
        lifecycle: "爬坡期", niche: "数码外设",
        angleHint: "按预算清单分档拆解，强调前后对比与避坑细节",
        tags: ["桌面改造", "学生党", "数码测评"],
        summary: "消费理性化背景下，「百元内小件改造」比万元高端桌搭更有代入感与讨论度，尤其容易引发 B站弹幕分享各自桌面。",
        targetAudience: "租房青年、大学生、居家办公人群，痛点是预算有限但想改善桌面观感。",
        hookScript: "桌子和显示器一分钱不换，只花 98 块钱买三样小东西，能不能把出租屋书桌改出氛围感？",
        beatOutline: [
          "0-10s 开场：快速闪切改造前后全景，报出总花费与 3 个核心痛点（线乱/光暗/杂）",
          "11-120s 展开：按「理线隐藏 / 氛围色温 / 垂直收纳」逐项实测安装与避坑点",
          "121-150s 转化：放一图汇总清单与购买关键词，抛问题引导弹幕晒预算"
        ],
        pitfalls: "不要做成纯好物念参数；必须交代色温选择（建议 3000K-4000K）与尺寸翻车雷区。"
      },
      {
        id: "HS-005", platform: "douyin", level: "新晋", heatScore: 86,
        title: "租房党冬季衣柜扩容术，植绒衣架与分格盒真香实测",
        lifecycle: "爆发期", niche: "居家好物",
        angleHint: "18–22 秒快节奏实拍对比，前 2 秒直接给塞满 vs 清爽画面",
        tags: ["好物清单", "居家收纳", "前后对比"],
        summary: "换季厚衣服膨胀导致小衣柜爆炸是高频刚需，短时长强对比视觉冲击力足，非常适合快节奏完播与橱窗/种草转化。",
        targetAudience: "合租/租房女生与小户型家庭，痛点是羽绒服和毛衣一塞柜门就关不上。",
        hookScript: "同样一个 1 米小衣柜，为什么别人的能多塞二十件厚毛衣？问题其实出在你挂衣服的衣架厚度上。",
        beatOutline: [
          "0-2s 开场：快切「厚塑料衣架卡死柜门」vs「同空间整齐挂满」画面",
          "3-16s 展开：用卷尺实测省出厚度（约 12cm）+ 毛衣垂直叠放不塌倒演示",
          "17-22s 转化：结尾口播「租房可带走不伤柜体」，引导点赞收藏备用"
        ],
        pitfalls: "避免超过 30 秒拖沓铺垫；少讲品牌词，多用尺子数字和「关门顺畅声音」建立可信度。"
      },
      {
        id: "HS-006", platform: "weibo", level: "持续", heatScore: 84,
        title: "手机/电脑快充线选购避坑图谱热传，识别协议很重要",
        lifecycle: "长尾期", niche: "数码外设",
        angleHint: "做成一图速查长图 + 3 句话口诀，引导转发提醒朋友",
        tags: ["数码科普", "避坑指南", "科技尝鲜"],
        summary: "「买 100W 线却只有 18W 速度」属于大众高频困惑，微博长图+三句记忆口诀具备极强的「转给家人朋友」社交属性。",
        targetAudience: "普通手机/笔电用户，痛点是看不懂 PD/PPS/E-Marker 英文协议词。",
        hookScript: "花大价钱买的 100W 快充头，充手机还是龟速？先看这 3 个字母，别再当大冤种了。",
        beatOutline: [
          "0-3s 开场：直接贴出「标称 100W vs 实测 18W」功率表读数反差图",
          "4-22s 展开：一张对照表讲透「头线匹配原则」+ 三句大白话选线口诀",
          "23-30s 转化：放清晰汇总长图，引导转发保存「下次买线前先查一眼」"
        ],
        pitfalls: "禁止堆砌电路学术术语；用「水管（线）与水泵（头）」类比一秒听懂。"
      },
      {
        id: "HS-007", platform: "xiaohongshu", level: "新晋", heatScore: 82,
        title: "零基础用粗描边画可爱 Q 版周记小贴纸教程",
        lifecycle: "爬坡期", niche: "手工手账",
        angleHint: "拆解 3 步笔画公式：粗轮廓 + 扁圆比例 + 暖色小高光",
        tags: ["简笔画", "漫画风", "治愈日常"],
        summary: "低门槛、3 分钟出成果的治愈简笔画在小红书持续长青，「新手照抄就能画可爱」带来极高点赞与跟练评论。",
        targetAudience: "绘画零基础学生/手账爱好者，痛点是火柴人太丑、想画可爱小装饰。",
        hookScript: "画小贴纸总觉得僵硬不可爱？记住「圆扁比例 + 留一点高光」，零基础三分钟画出一整页。",
        beatOutline: [
          "0-3s 开场：展示画满 Q 版小云朵/贴纸的治愈成品页",
          "4-22s 展开：分步示范「外轮廓 1.5 倍加粗 → 压扁 10% 比例 → 右上角留白高光」",
          "23-30s 转化：放 6 个基础元素合集九宫格，引导收藏周末练手"
        ],
        pitfalls: "笔画步骤不能跳帧过快；用白纸粗黑笔实拍比复杂平板软件教程更亲切。"
      },
      {
        id: "HS-008", platform: "douyin", level: "持续", heatScore: 80,
        title: "工位午休装备避雷帖：别买看起来软但越睡越累的款",
        lifecycle: "长尾期", niche: "居家好物",
        angleHint: "故事吐槽切入，列出 2 个判断支撑度的简单动作",
        tags: ["工位好物", "好物清单", "避坑指南"],
        summary: "午休脖子酸、手发麻是打工人集体共鸣点，「真实踩坑吐槽+实测支撑动作」比单纯夸好物更容易引发评论区共鸣。",
        targetAudience: "午休只能在工位趴睡或靠椅小睡的上班族，痛点是下午头晕肩颈酸。",
        hookScript: "买过四个午休枕全吃灰！看起来越软绵绵的，睡二十分钟醒来脖子越像落枕。",
        beatOutline: [
          "0-3s 开场：真人趴睡压胳膊皱眉吐槽，直接点出「过软 = 无支撑」",
          "4-22s 展开：演示两个挑选动作（单手按压回弹速度 / 下巴悬空高度测试）",
          "23-30s 转化：小结适合趴睡与仰睡的区别，评论区提问大家工位怎么睡"
        ],
        pitfalls: "切忌指名道姓贬低特定小品牌引起争议；聚焦「材质软硬与高度结构」客观判断。"
      },
      {
        id: "HS-009", platform: "bilibili", level: "持续", heatScore: 79,
        title: "老电脑提速体检清单：清灰、自启项与缓存排查顺序",
        lifecycle: "长尾期", niche: "数码外设",
        angleHint: "按零成本到低成本排序，减少新手拆机焦虑",
        tags: ["省钱攻略", "数码测评", "工具清单"],
        summary: "换机成本上升让「老笔记本续命」保持稳定长尾搜索流量，按风险从低到高排序的步骤清单收藏率非常扎实。",
        targetAudience: "用着 3 年以上旧电脑的办公/学生群体，痛点是开机慢、风扇狂转但不想重买。",
        hookScript: "用了四年的笔记本卡到想砸？别急着花几千换新机，先按顺序做完这三步零成本体检。",
        beatOutline: [
          "0-8s 开场：展示开机耗时与后台占用前后对比，安抚「无需拆机也能快一大截」",
          "9-130s 展开：依次演练「任务管理器关自启 → 系统盘大文件定位 → 低成本清灰与加内存判断」",
          "131-165s 转化：附上排查顺序导图，说明什么情况才真的需要换新"
        ],
        pitfalls: "不要教新手盲目用未知第三方清理工具，优先使用系统自带设置保证安全。"
      },
      {
        id: "HS-010", platform: "weibo", level: "新晋", heatScore: 77,
        title: "打工人「下班前 10 分钟收尾仪式」话题持续升温",
        lifecycle: "爬坡期", niche: "职场效率",
        angleHint: "结合情绪共鸣与 3 条轻量化交接动作，提升转发率",
        tags: ["职场提效", "情绪共鸣", "文件管理"],
        summary: "结合职场松弛感与轻方法论，既缓解「下班后仍挂念没做完的事」的焦虑，又能给出明天零阻力启动的具体小动作。",
        targetAudience: "易内耗、工作任务多且常常忘事的年轻职场人。",
        hookScript: "下班后脑袋里还在过工作？每天留出最后 10 分钟做完这 3 件小事，关机那一刻才真正属于自己。",
        beatOutline: [
          "0-3s 开场：工位夕阳/关电脑动作画面，一句话戳中「人下班了心没下班」",
          "4-20s 展开：逐条展示「写 3 条明日首件任务 / 桌面零残留归档 / 关闭工作提醒」",
          "21-28s 转化：给出一张打卡小便签，引导评论「今天准点下班打卡」"
        ],
        pitfalls: "不要说教式灌鸡汤，每条动作必须具体到能在 3 分钟内做完。"
      },
      {
        id: "HS-011", platform: "douyin", level: "持续", heatScore: 74,
        title: "手机拍桌面俯拍总反光？两张白纸就地补光技巧",
        lifecycle: "长尾期", niche: "摄影入门",
        angleHint: "现场对比有白纸 vs 无白纸效果，适合新手 30 秒看完",
        tags: ["拍摄技巧", "新手试水", "前后对比"],
        summary: "越来越多人开始拍开箱、手账与教程短视频，零成本白纸柔光技巧实用度极高、实操门槛几乎为零。",
        targetAudience: "刚起步拍桌面口播/好物分享的新手博主，痛点是灯光刺眼反光、画面发灰。",
        hookScript: "拍桌面俯拍总是惨白反光？先别急着买几百块柔光灯，两张 A4 白纸就能救活画面。",
        beatOutline: [
          "0-3s 开场：同一物体直接切换「刺眼高光反光」vs「白纸柔光清爽画面」",
          "4-22s 展开：侧面机位拍清「两张白纸 45 度立放反光」+ 手机曝光锁微调",
          "23-30s 转化：结尾总结「灯不贵，角度对才贵」，引导点赞下次开机试"
        ],
        pitfalls: "一定要用侧面花絮机位展示白纸摆放位置，只放正面成片观众学不会。"
      },
      {
        id: "HS-012", platform: "xiaohongshu", level: "持续", heatScore: 71,
        title: "开源免费小工具周榜：轻量离线、不弹广告才是王道",
        lifecycle: "长尾期", niche: "科技尝鲜",
        angleHint: "清单卡片式呈现，每款只讲 1 个最痛的使用场景",
        tags: ["工具清单", "科技尝鲜", "干货清单"],
        summary: "用户对流氓弹窗与订阅制工具越来越反感，「免费开源 + 离线可用 + 无广告」天然自带好感与高收藏复购属性。",
        targetAudience: "学生、自由职业者与重度电脑用户，痛点是找工具踩坑广告和收费墙。",
        hookScript: "受够了一打开就弹窗充会员的软件？整理了 4 个开源免费小工具，离线即用干净到离谱。",
        beatOutline: [
          "0-3s 封面/开场：简洁四宫格软件功能图标，大字突出「免费 / 无广告 / 离线」",
          "4-24s 展开：每个工具仅用 1 句话讲清「解决了什么痛点 + 适合谁」",
          "25-32s 转化：附上获取开源官方渠道的关键词提醒，引导收藏防丢"
        ],
        pitfalls: "每款工具不要罗列 5 个以上功能；严禁放来源不明的盗版网盘包，务必引导官方渠道。"
      }
    ]
  };

  global.SMW_SAMPLES = SAMPLES;
})(window);
