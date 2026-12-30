/* ==========================================================================
   配置与规则唯一事实源（config/rules.js）
   版本化管理：所有字段别名、脏数据阈值、M3 五维权重、M4 口径、M5 模板
   与 4 套童年日漫皮肤元数据均外置在此，下游模块只读复用，绝不分叉两套 if。
   ========================================================================== */

(function (global) {
  "use strict";

  var RULES = {
    rulesetVersion: "2.0.0",
    promptVersion: "2.0.0",
    schemaVersion: "1.0",
    appName: "社媒复盘与 AI 选题看板",
    appSubtitle: "项目二 · 纯前端 MVP",

    /* -------------------- 4 套童年日漫主题皮肤 -------------------- */
    SKINS: [
      {
        id: "allstar",
        name: "童年全明星",
        shortName: "全明星",
        verLabel: "v3.0 卡通动漫版",
        desc: "哆啦A梦 × 蜡笔小新 × 樱桃小丸子",
        character: "doraemon",
        brandChar: "doraemon",
        progressChar: "maruko",
        heroBanner: "assets/characters/hero-banner.png",
        heroAlt: "哆啦A梦、大雄与伙伴欢呼插画",
        swatches: ["#2F8EE5", "#F7CA54", "#EC8BA6"]
      },
      {
        id: "doraemon",
        name: "哆啦A梦 · 四次元",
        shortName: "哆啦蓝",
        verLabel: "v3.0 哆啦A梦版",
        desc: "晴空蓝 + 百宝袋白 + 铃铛金",
        character: "doraemon",
        brandChar: "doraemon",
        progressChar: "doraemon",
        heroBanner: "assets/characters/hero-banner.png",
        heroAlt: "哆啦A梦与伙伴晴空横幅",
        swatches: ["#2F8EE5", "#FFD43B", "#FF6B8B"]
      },
      {
        id: "shinchan",
        name: "蜡笔小新 · 春日部",
        shortName: "小新黄",
        verLabel: "v3.0 蜡笔小新版",
        desc: "奶鹅黄手账 + 晴空蓝按钮 + 巧克比绿",
        character: "shinchan",
        brandChar: "shinchan",
        progressChar: "shinchan",
        heroBanner: "assets/characters/hero-banner-shinchan.png",
        heroAlt: "蜡笔小新、小白与春日部伙伴插画",
        swatches: ["#FFE27A", "#4FA3F7", "#5BC496"]
      },
      {
        id: "maruko",
        name: "樱桃小丸子 · 手账",
        shortName: "小丸子",
        verLabel: "v3.0 樱桃小丸子版",
        desc: "樱花粉手账 + 梅粉按钮 + 暖甜樱白",
        character: "maruko",
        brandChar: "maruko",
        progressChar: "maruko",
        heroBanner: "assets/characters/hero-banner-maruko.png",
        heroAlt: "樱桃小丸子与伙伴欢呼插画",
        swatches: ["#F28AA8", "#FFE0E9", "#F7CA54"]
      }
    ],

    /* -------------------- 多平台定义（抖音主聚焦） -------------------- */
    PLATFORMS: [
      {
        id: "all",
        label: "全部平台",
        shortLabel: "全部",
        isPrimary: false,
        coreMetricKey: "completionRate",
        coreMetricLabel: "平均完播率",
        color: "#1F1D2B"
      },
      {
        id: "douyin",
        label: "抖音",
        shortLabel: "抖音 ★主聚焦",
        isPrimary: true,
        coreMetricKey: "completionRate",
        coreMetricLabel: "完播率",
        color: "#1F1D2B"
      },
      {
        id: "xiaohongshu",
        label: "小红书",
        shortLabel: "小红书",
        isPrimary: false,
        coreMetricKey: "collectRate",
        coreMetricLabel: "收藏率",
        color: "#FF2E4D"
      },
      {
        id: "bilibili",
        label: "B站",
        shortLabel: "B站",
        isPrimary: false,
        coreMetricKey: "tripleRate",
        coreMetricLabel: "三连率",
        color: "#00A1D6"
      },
      {
        id: "weibo",
        label: "微博",
        shortLabel: "微博",
        isPrimary: false,
        coreMetricKey: "shareRate",
        coreMetricLabel: "转发率",
        color: "#E68A00"
      }
    ],

    PLATFORM_ALIASES: {
      douyin: ["douyin", "dy", "抖音", "tiktok", "dou yin", "抖音短视频"],
      xiaohongshu: ["xiaohongshu", "xhs", "小红书", "red", "redbook"],
      bilibili: ["bilibili", "bili", "b站", "哔哩哔哩", "b站视频"],
      weibo: ["weibo", "wb", "微博", "新浪微博"]
    },

    /* -------------------- 19 项核心字段（4 分组） -------------------- */
    FIELD_GROUPS: [
      { id: "basic", label: "基础信息列", count: 7, note: "标识归属、去重、时段与时长分析" },
      { id: "flow", label: "完播与流量列", count: 4, note: "抖音主聚焦核心诊断指标" },
      { id: "interact", label: "互动与转化列", count: 5, note: "衡量互动效率、平台差异与粉丝沉淀" },
      { id: "account", label: "账号扩展列", count: 3, note: "支撑对标博主画像与模式判定" }
    ],

    CORE_FIELDS: [
      // 基础信息列 (7)
      {
        key: "platform",
        label: "平台",
        group: "basic",
        required: true,
        type: "string",
        aliases: ["平台", "platform", "渠道", "来源平台", "站点", "channel"]
      },
      {
        key: "accountName",
        label: "账号名",
        group: "basic",
        required: true,
        type: "string",
        aliases: ["账号名", "账号", "博主", "作者", "昵称", "account", "accountname", "account_name", "author", "creator"]
      },
      {
        key: "workId",
        label: "作品 ID",
        group: "basic",
        required: true,
        type: "string",
        aliases: ["作品id", "作品ID", "作品编号", "id", "workid", "work_id", "video_id", "note_id", "aweme_id"]
      },
      {
        key: "title",
        label: "标题",
        group: "basic",
        required: true,
        type: "string",
        aliases: ["标题", "作品标题", "文案标题", "内容标题", "title", "caption"]
      },
      {
        key: "publishedAt",
        label: "发布时间",
        group: "basic",
        required: true,
        type: "date",
        aliases: ["发布时间", "发布日期", "时间", "日期", "publishedat", "published_at", "publish_time", "date", "created_at"]
      },
      {
        key: "durationSec",
        label: "时长(秒)",
        group: "basic",
        required: false,
        type: "duration",
        aliases: ["时长", "时长(秒)", "视频时长", "duration", "durationsec", "duration_sec", "length"]
      },
      {
        key: "tags",
        label: "标签",
        group: "basic",
        required: false,
        type: "tags",
        aliases: ["标签", "话题", "关键词", "分类标签", "tags", "tag", "hashtags", "topic"]
      },

      // 完播与流量列 (4)
      {
        key: "views",
        label: "播放量",
        group: "flow",
        required: true,
        type: "number",
        aliases: ["播放量", "播放", "阅读量", "曝光量", "浏览量", "views", "view", "plays", "play_count"]
      },
      {
        key: "completionRate",
        label: "完播率(%)",
        group: "flow",
        required: false,
        type: "percent",
        aliases: ["完播率", "完播率(%)", "完播", "completionrate", "completion_rate", "finish_rate", "avg_completion"]
      },
      {
        key: "retention3s",
        label: "3秒留存(%)",
        group: "flow",
        required: false,
        type: "percent",
        aliases: ["3秒留存", "前3秒留存", "3秒留存(%)", "3s留存", "retention3s", "retention_3s", "hook_rate"]
      },
      {
        key: "avgWatchSec",
        label: "平均观看时长(秒)",
        group: "flow",
        required: false,
        type: "duration",
        aliases: ["平均观看时长", "平均观看时长(秒)", "人均观看", "均播时长", "avgwatchsec", "avg_watch_sec", "avg_duration"]
      },

      // 互动与转化列 (5)
      {
        key: "likes",
        label: "点赞",
        group: "interact",
        required: false,
        type: "number",
        aliases: ["点赞", "点赞数", "获赞", "likes", "like", "like_count", "digg"]
      },
      {
        key: "comments",
        label: "评论",
        group: "interact",
        required: false,
        type: "number",
        aliases: ["评论", "评论数", "留言", "comments", "comment", "comment_count"]
      },
      {
        key: "collects",
        label: "收藏",
        group: "interact",
        required: false,
        type: "number",
        aliases: ["收藏", "收藏数", "收藏量", "collects", "collect", "favorites", "fav_count", "save"]
      },
      {
        key: "shares",
        label: "转发",
        group: "interact",
        required: false,
        type: "number",
        aliases: ["转发", "转发数", "分享", "分享数", "shares", "share", "share_count", "repost"]
      },
      {
        key: "followerGain",
        label: "涨粉",
        group: "interact",
        required: false,
        type: "number",
        aliases: ["涨粉", "新增粉丝", "涨粉数", "关注增量", "followergain", "follower_gain", "new_followers", "follows"]
      },

      // 账号扩展列 (3)
      {
        key: "fansTotal",
        label: "粉丝总量",
        group: "account",
        required: false,
        type: "number",
        aliases: ["粉丝总量", "粉丝数", "总粉丝", "粉丝", "fanstotal", "fans_total", "followers"]
      },
      {
        key: "totalWorks",
        label: "作品数",
        group: "account",
        required: false,
        type: "number",
        aliases: ["作品数", "总作品数", "累计作品", "totalworks", "total_works", "posts_count"]
      },
      {
        key: "niche",
        label: "赛道",
        group: "account",
        required: false,
        type: "string",
        aliases: ["赛道", "领域", "垂类", "账号定位", "niche", "category", "domain"]
      }
    ],

    /* -------------------- 脏数据体检规则 -------------------- */
    VALIDATION_RULES: {
      completionMin: 0,
      completionMax: 100,
      retentionMin: 0,
      retentionMax: 100,
      maxReasonableDurationSec: 3600
    },

    /* -------------------- M3 矩阵 vs 垂直 模式判定规则 -------------------- */
    STRATEGY_RULES: {
      minSampleCount: 3,
      dimensions: [
        { key: "ipDependency", label: "个人 IP 依赖度", desc: "评论交互密度、涨粉稳定性与口播时长聚焦度" },
        { key: "replicability", label: "爆款可复制性", desc: "结构模板复用程度、标签收敛度与播放波动稳定性" },
        { key: "completionStability", label: "完播稳定性与泛化空间", desc: "完播率中位数与低离散度，衡量跨选题放量能力" },
        { key: "growthConversion", label: "单条涨粉转化率", desc: "每千次播放带来的新增关注效率" },
        { key: "monetizationFit", label: "变现路径匹配度", desc: "收藏/转发意向密度与垂类聚焦程度" }
      ],
      // verticalScore - matrixScore >= diffThreshold 判垂直；<= -diffThreshold 判矩阵；否则混合过渡
      diffThreshold: 8,
      playbooks: {
        vertical: {
          title: "建议：垂直深耕单号",
          badge: "垂直深耕",
          rank: "S",
          accent: "var(--c-maruko)",
          summary: "该账号具备明显的个人信任锚点与较高涨粉转化率，更适合用固定栏目持续强化记忆点。",
          checklist: [
            "固定人设锚点：统一开场 3 秒记忆钩子与口头禅，强化辨识度。",
            "双栏目化排期：70% 垂类干货/深拆解栏目 + 30% 观点/案例情绪共鸣栏目。",
            "拉高单粉价值：每条视频结尾预留系列下期预告或资料领取话术。",
            "复盘盯核心数：每周重点追踪完播率中位数与每千播放涨粉率。"
          ]
        },
        matrix: {
          title: "建议：1 主号 + N 矩阵赛马",
          badge: "矩阵赛马",
          rank: "A",
          accent: "var(--c-doraemon)",
          summary: "该账号选题标准化程度高、爆款公式可复制性强，更适合拆分子号并发测试不同切入角度。",
          checklist: [
            "SOP 模板拆分：将高完播脚本拆解为「钩子池 × 痛点清单 × 对比画面」积木库。",
            "1+N 分工赛马：1 个主号沉淀口碑承接变现，2–3 个子号低成本试错新热点角度。",
            "两周淘汰机制：按四象限「双低」红线淘汰低效子题材，高潜题材反哺主号重制。",
            "控制制作耗时：统一字幕样式与封面结构，优先复用已验证的黄金时长段。"
          ]
        },
        hybrid: {
          title: "建议：混合过渡型",
          badge: "混合过渡",
          rank: "B",
          accent: "var(--c-shinchan-yellow)",
          summary: "兼具一定人设温度与模板复制潜力，建议先在单号内用固定结构跑稳两周基线，再决定是否裂变子号。",
          checklist: [
            "先稳后裂变：保留主号人设语气，先将 2 个高频爆款结构整理成可复用模板。",
            "小步 A/B 测试：同主题输出「强画面对比」与「故事吐槽」两版，对比前 3 秒留存。",
            "补齐归因标签：每次复盘在 M4 抽屉中标记归因，满 15 条样本后重新评估流派。",
            "预留转化漏斗：在评论区置顶栏目合集，验证收藏与涨粉的协同变化。"
          ]
        }
      }
    },

    /* -------------------- M4 复盘口径与时长分桶 -------------------- */
    DURATION_BUCKETS: [
      { id: "lt15", label: "<15s", min: 0, max: 14.999 },
      { id: "15to30", label: "15-30s", min: 15, max: 30 },
      { id: "30to60", label: "30-60s", min: 30.001, max: 60 },
      { id: "gt60", label: ">60s", min: 60.001, max: 999999 }
    ],

    HEATMAP_SLOTS: [
      { id: "morning", label: "早 07-11", start: 7, end: 11 },
      { id: "noon", label: "午 11-15", start: 11, end: 15 },
      { id: "evening", label: "晚 17-21", start: 17, end: 21 },
      { id: "night", label: "夜 21-24", start: 21, end: 24 }
    ],

    OUTLIER_MULTIPLIER: 2.5,
    OUTLIER_MIN_SAMPLES: 4,

    ATTRIBUTION_PRESET_TAGS: [
      "开头抓人",
      "节奏太慢",
      "痛点直击",
      "信息过密",
      "结尾缺引导",
      "反常识强",
      "画面吸睛",
      "情绪到位"
    ],

    /* -------------------- M5 选题权重、发散角度、受众锚点与门禁 -------------------- */
    TOPIC_RULES: {
      defaultWeights: {
        completion: 40,
        heat: 35,
        growth: 15,
        efficiency: 10
      },
      weightMeta: [
        { key: "completion", label: "历史高完播特征", color: "#0095E8", hint: "匹配账号过往高完播题材与时长段" },
        { key: "heat", label: "热点热度", color: "#FF4D4F", hint: "结合热点池当前热度分与爆发阶段" },
        { key: "growth", label: "涨粉潜力", color: "#20C997", hint: "参考同话题每千播放涨粉表现" },
        { key: "efficiency", label: "制作效率", color: "#FFD43B", hint: "脚本模板化与素材获取难度反向评估" }
      ],
      angleTemplates: [
        {
          id: "reversal",
          angleName: "反转 / 反常识",
          badgeColor: "#FF4D4F",
          hookTpl: "你以为「{topic}」最有效的是常规做法？其实 80% 的人都踩反了这一步",
          outlineTpl: "0-3s 抛出反常识结论 → 4-15s 摆出常见误区画面 → 16-38s 拆解正确做法与实测差异 → 结尾留讨论钩子",
          ctaTpl: "你平时也是这么做的吗？评论区对个暗号"
        },
        {
          id: "contrast",
          angleName: "强画面对比",
          badgeColor: "#0095E8",
          hookTpl: "左右分屏直接看：用对方法前 vs 用对方法后，「{topic}」差距有多直观",
          outlineTpl: "0-3s 强视觉 A/B 同框 → 4-20s 放大 2 个关键变化点 → 21-40s 总结可照搬动作 → 收藏提示",
          ctaTpl: "先点赞收藏，下次实操时直接拿出来对照"
        },
        {
          id: "story",
          angleName: "故事吐槽",
          badgeColor: "#FF922B",
          hookTpl: "真服了！为了搞定「{topic}」，我连着折腾了一晚上才发现还有这招",
          outlineTpl: "0-3s 真实翻车现场开场 → 4-18s 还原踩坑过程制造共鸣 → 19-38s 转折给出顺手解法 → 轻幽默收尾",
          ctaTpl: "同款踩坑经历的报个到，下期帮你们避雷"
        },
        {
          id: "checklist",
          angleName: "干货清单",
          badgeColor: "#20C997",
          hookTpl: "关于「{topic}」，只记这 3 条就够用了（附可直接抄的检查表）",
          outlineTpl: "0-3s 承诺高密度收获 → 4-35s 节奏明快逐条上屏（每条配 1 句行动指令） → 36-45s 复述清单截屏点",
          ctaTpl: "建议直接截图保存，照着勾完就收工"
        },
        {
          id: "empathy",
          angleName: "情绪共鸣",
          badgeColor: "#FF6B8B",
          hookTpl: "为什么我们明明很努力了，一遇到「{topic}」还是会觉得心里发慌？",
          outlineTpl: "0-3s 精准说出受众隐秘情绪 → 4-22s 拆解背后心理或环境原因 → 23-42s 给出温和可落地的微行动 → 温暖收口",
          ctaTpl: "如果这句话说到你心里了，转给同样在扛的朋友看看"
        }
      ],
      audiencePresets: [
        {
          id: "tech_early",
          label: "科技尝鲜",
          painPoint: "怕被新工具信息差甩在后面，但没时间啃复杂教程",
          hookStyle: "开头直接放「省下哪一步」的实拍画面，少念参数名词",
          rhythm: "25–42 秒快节奏剪辑，关键操作局部放大加高亮框",
          seriesNames: ["下班前 3 分钟玩转新工具", "今天又挖到什么宝藏插件", "AI 避坑小卖部"]
        },
        {
          id: "workplace_eff",
          label: "职场提效",
          painPoint: "每天被重复表格、汇报和沟通拖慢节奏，想准点下班",
          hookStyle: "用「老板突然要表 / 会议前一小时」的具体职场瞬间开场",
          rhythm: "30–50 秒三段式结构，画面字幕精简到每行 ≤ 12 字",
          seriesNames: ["准点下班急救包", "打工人省力小抄", "一页纸把活说清楚"]
        },
        {
          id: "lifestyle_fun",
          label: "泛生活娱乐",
          painPoint: "刷视频想图个轻松解压，同时顺手捡点实用小灵感",
          hookStyle: "表情与语气拉满，前 2 秒用生活吐槽或意外画面留人",
          rhythm: "15–35 秒轻快卡点，适度加入可爱贴纸与音效转场",
          seriesNames: ["今日份小丸子式日常", "居家偷懒小发明", "谁懂啊这真的好用"]
        },
        {
          id: "student",
          label: "学生党",
          painPoint: "预算有限、时间碎片化，想用最低成本搞定学习与作品集",
          hookStyle: "突出「零成本 / 白嫖替代 / 宿舍可用」的直接利益点",
          rhythm: "20–40 秒清晰分步演示，结尾放可截图清单",
          seriesNames: ["宿舍党省钱指南", "期末不慌小清单", "免费资源藏宝图"]
        }
      ],
      reviewGates: [
        {
          id: "factCheck",
          label: "事实与数据核对",
          desc: "确认引用数值、口径与案例均来自核实数据，未虚构未实测结论"
        },
        {
          id: "safetyCheck",
          label: "版权与平台底线复核",
          desc: "确认选题表达、素材来源与标题未触及各平台违规词或侵权红线"
        },
        {
          id: "humanRefCheck",
          label: "仅作人工排期参考",
          desc: "已知悉 AI 生成结果需经人工审改把关，不直接无人值守发布"
        }
      ]
    },

    /* -------------------- Prompt 模板（外接模型使用） -------------------- */
    PROMPTS: {
      topicAnglesSystem:
        "你是一名擅长抖音、小红书、B站与微博内容策划的资深社媒主编。请围绕给定热点/爆款与目标受众，发散 5 个不同切入角度（反转/反常识、强画面对比、故事吐槽、干货清单、情绪共鸣）。不做死板禁词限制，但严禁编造未提供的实测数据百分比。仅返回严格 JSON 数组，每项包含 angleName、hook、outline、cta 四个字段。"
    }
  };

  global.SMW_RULES = RULES;
})(window);
