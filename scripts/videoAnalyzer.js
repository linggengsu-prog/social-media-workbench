/* ==========================================================================
   纯前端作品链接 & 内容双视角拆解引擎（scripts/videoAnalyzer.js）
   v3.2 升级：
   1. 精准解析抖音/小红书/B站/微博分享口令（识别 authorName、mediaType 图文 vs 视频、
      剥离 URL 尾巴随机码与版权噪词，绝不把「【XX的图文作品】」当成标题！）
   2. 新增内容体裁与复用定位判定（面试经验复盘 / 效率教程 / 实测对比 / 手账视觉 / 观点分享），
      图文作品绝不误判为「18–45 秒干货口播」。
   3. 双视角拆解输出：
      - 视角一 productionAnalysis（制作与呈现拆解：载体、节奏、风格、可借鉴制作要点）
      - 视角二 contentAnalysis（内容主旨与精华观点提炼：主旨、要点列表、金句、关键词）
   4. 零虚构红线：未命中内置示例且未贴正文/字幕时，绝不杜撰作品内未出现的具体事实或播放数据。
   ========================================================================== */

(function (global) {
  "use strict";

  var FULLSTACK_API_SLOT = {
    schemaVersion: "1.0",
    enabled: false,
    baseUrl: "",
    endpoints: {
      extract: "/api/extract",
      analyze: "/api/analyze",
      knowledge: "/api/knowledge"
    },
    notes: "预留全栈后端接口契约：启用后由后端抓取正文/转写字幕、执行 DeepAnalysis 并同步个人知识库。"
  };

  var DEMO_LINKS = [
    {
      id: "DEMO-DY",
      label: "抖音 · 效率口播视频",
      platform: "douyin",
      mediaType: "video",
      workId: "DY-AZ-001",
      url: "https://www.douyin.com/video/7453001001",
      matchToken: "7453001001",
      sampleScript: "用 AI 写日报总是空话一堆？先别急着骂模型笨。其实你只要在提问前多加这两句背景信息，改出来的汇报连主管都问是不是你熬夜写的。第一句交代受众和场景，第二句给一段你最讨厌的废话当反例。截图保存，明天写周报直接套用。"
    },
    {
      id: "DEMO-XHS",
      label: "小红书 · 手账图文示例",
      platform: "xiaohongshu",
      mediaType: "image_text",
      workId: "XHS-WZ-005",
      url: "https://www.xiaohongshu.com/explore/676f0005wz",
      matchToken: "676f0005wz",
      sampleScript: "打印一张自制周计划表，每天打卡盖小红花太治愈！以前写本子总是乱成一团，核心秘诀有三个：第一，底色用低饱和奶油黄减少视觉噪音；第二，每天只列三件最重要的事，做完就盖一个小印章；第三，右下角留出每周复盘一句反思栏。收藏这页周末直接打印！"
    },
    {
      id: "DEMO-BILI",
      label: "B站 · 数码科普视频",
      platform: "bilibili",
      mediaType: "video",
      workId: "BV1DX005kW9z",
      url: "https://www.bilibili.com/video/BV1DX005kW9z",
      matchToken: "BV1DX005kW9z",
      sampleScript: "充电头功率明明标着 100W，为啥充你的手机还是跟蜗牛一样慢？今天一张图把快充协议讲透！记住，充电头是水泵，数据线是水管，手机是水桶，三者里只要有一个不支持对应的 PD 或 PPS 协议，速度就会被死死卡住。买线前先核对 E-Marker 芯片标志和协议参数。看完觉得省了冤枉钱记得一键三连！"
    }
  ];

  var PLATFORM_LABEL = {
    douyin: "抖音",
    xiaohongshu: "小红书",
    bilibili: "B站",
    weibo: "微博",
    unknown: "待识别平台"
  };

  function detectPlatformFromUrl(raw) {
    var s = String(raw || "").toLowerCase();
    if (/douyin\.com|iesdouyin\.com|复制打开抖音|抖音/.test(s)) return "douyin";
    if (/xiaohongshu\.com|xhslink\.com|小红书/.test(s)) return "xiaohongshu";
    if (/bilibili\.com|b23\.tv|bv1[0-9a-z]+|av\d+|b站/.test(s)) return "bilibili";
    if (/weibo\.com|weibo\.cn|微博/.test(s)) return "weibo";
    return "unknown";
  }

  function extractWorkId(raw, platform) {
    var s = String(raw || "");
    var m;
    if (platform === "bilibili") {
      m = s.match(/(BV[0-9A-Za-z]{6,14})/i);
      if (m) return m[1];
      m = s.match(/(av\d+)/i);
      if (m) return m[1];
    }
    if (platform === "douyin") {
      m = s.match(/\/video\/(\d+)/i) || s.match(/\/note\/(\d+)/i);
      if (m) return m[1];
      m = s.match(/v\.douyin\.com\/([0-9A-Za-z_-]+)/i);
      if (m) return "short-" + m[1];
    }
    if (platform === "xiaohongshu") {
      m = s.match(/\/(?:explore|discovery\/item)\/([0-9A-Za-z_-]+)/i);
      if (m) return m[1];
      m = s.match(/xhslink\.com\/([0-9A-Za-z_-]+)/i);
      if (m) return "short-" + m[1];
    }
    if (platform === "weibo") {
      m = s.match(/weibo\.(?:com|cn)\/(?:\d+|detail)\/([0-9A-Za-z]+)/i);
      if (m) return m[1];
    }
    return "";
  }

  function extractTags(raw) {
    var tags = [];
    var seen = {};
    var re = /#([^\s#@，。！？、；：【】\[\]()（）]+)/g;
    var m;
    while ((m = re.exec(String(raw || ""))) !== null) {
      var t = m[1].trim();
      if (t && !seen[t] && tags.length < 6) {
        seen[t] = true;
        tags.push(t);
      }
    }
    return tags;
  }

  function stripTrailingNoise(s) {
    return String(s || "")
      .replace(/(抄袭必究|搬运必究|转载请注明出处|侵删|仅代表个人观点|不喜勿喷|感谢观看)[。！？!.\s]*$/g, "")
      .replace(/^[：:，,。.\s-]+|[：:，,。.\s-]+$/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function parseVideoLink(rawInput) {
    var text = String(rawInput || "").trim();
    var urlMatch = text.match(/https?:\/\/[^\s"'<>]+/i);
    var url = urlMatch ? urlMatch[0] : "";
    var platform = detectPlatformFromUrl(text);
    var workId = extractWorkId(text, platform);
    var extractedTags = extractTags(text);

    var authorName = "";
    var mediaType = "video";
    var extractedTitle = "";

    // 优先匹配抖音标准口令：看看【作者名的图文作品】真正标题 https://... 随机码尾巴
    var ownerMatch = text.match(/【([^】]{1,40}?)的(图文作品|作品|视频)】/);
    if (ownerMatch) {
      authorName = ownerMatch[1].trim();
      var kindWord = ownerMatch[2];
      mediaType = kindWord.indexOf("图文") >= 0 ? "image_text" : "video";
      var afterBracket = text.slice(ownerMatch.index + ownerMatch[0].length);
      // 截取 URL 之前的部分作为真实标题（自动丢弃 URL 后面的 05/31 gbN:/ T@l.pq :1pm 随机码）
      var beforeUrl = url ? afterBracket.split(url)[0] : afterBracket;
      beforeUrl = beforeUrl.replace(/#[^\s#@，。！？、；：]+/g, " ");
      extractedTitle = stripTrailingNoise(beforeUrl);
    } else {
      // 普通【标题】格式（保留向后兼容 T-25）
      var br = text.match(/【([^】]{2,80})】/);
      if (br) {
        extractedTitle = stripTrailingNoise(br[1]);
      } else {
        var beforeOnly = url ? text.split(url)[0] : text;
        beforeOnly = beforeOnly
          .replace(/^\d+(\.\d+)?\s*/, "")
          .replace(/复制打开抖音[，,、\s]*(看看)?/g, " ")
          .replace(/打开小红书[，,、\s]*(看看)?/g, " ")
          .replace(/#[^\s#@，。！？、；：]+/g, " ");
        var cleaned = stripTrailingNoise(beforeOnly);
        if (cleaned.length >= 4 && !/^v?\d+\.\d+/.test(cleaned)) {
          extractedTitle = cleaned.slice(0, 80);
        }
      }
      // 根据 URL 或文本线索判定图文 vs 视频
      if (/\/note\//i.test(text) || /图文|长图|笔记|九宫格/.test(text)) {
        mediaType = "image_text";
      } else if (platform === "xiaohongshu" && !/\/video\//i.test(text) && !/视频/.test(text)) {
        mediaType = "image_text";
      } else {
        mediaType = "video";
      }
    }

    var demoHit = DEMO_LINKS.find(function (d) {
      return text.indexOf(d.matchToken) >= 0 || text.indexOf(d.url) >= 0;
    }) || null;

    if (demoHit) {
      platform = demoHit.platform;
      mediaType = demoHit.mediaType;
      workId = workId || demoHit.workId;
    }

    return {
      rawInput: text,
      url: url,
      platform: platform,
      authorName: authorName,
      mediaType: mediaType,
      workId: workId,
      extractedTitle: extractedTitle,
      extractedTags: extractedTags,
      demoHit: demoHit,
      isValidLink: Boolean(url || (demoHit && demoHit.url) || workId)
    };
  }

  function detectGenre(title, scriptText, tags) {
    var hay = [title || "", (scriptText || "").slice(0, 120), (tags || []).join(" ")].join(" ");
    if (/面经|一面|二面|三面|终面|秋招|春招|面试|挂了|挂。|挂$|offer|实习|笔试|校招|八股|hr面/i.test(hay)) {
      return {
        id: "interview_exp",
        label: "求职 / 面试经验复盘",
        reusability: "经验复盘 / 考点借鉴型",
        reusabilityNote: "属个人经历复盘，重点在提炼面试考点、提问逻辑与避坑教训，不建议照搬个人经历当口播模板。"
      };
    }
    if (/实测|横评|对比|测评|避坑|避雷|快充|鼠标|改造|评测/.test(hay)) {
      return {
        id: "review_compare",
        label: "实测对比 / 避坑测评",
        reusability: "实测对比可复刻型",
        reusabilityNote: "核心价值在于客观对比与证据展示，可复用「反差对比→参数拆解→避坑口诀」结构。"
      };
    }
    if (/手账|治愈|打卡|周计划|翻包|收纳|配色|简笔画/.test(hay)) {
      return {
        id: "aesthetic_log",
        label: "视觉模板 / 生活方式",
        reusability: "视觉风格参考型",
        reusabilityNote: "重点借鉴配色、留白比例与治愈氛围感，适合做成可直接保存/打印的卡片模板。"
      };
    }
    if (/教程|攻略|步骤|模板|公式|技巧|怎么|ai|ppt|提示词|日报|周报|效率|职场|工具/i.test(hay)) {
      return {
        id: "tutorial_tips",
        label: "方法论 / 效率干货",
        reusability: "高复用模板型",
        reusabilityNote: "结构清晰、可迁移度高，适合套用「痛点钩子→分点方法→行动清单」直接复刻。"
      };
    }
    return {
      id: "general_share",
      label: "观点 / 日常分享",
      reusability: "话题观点借鉴型",
      reusabilityNote: "适合提炼核心观点与讨论话题，结合自身账号人设改写切入角度。"
    };
  }

  function diagnoseHook(title, scriptText, mediaType, genre) {
    var combined = String(title || "") + " " + String(scriptText || "").slice(0, 60);
    if (genre && genre.id === "interview_exp") {
      return {
        type: "经历悬念 / 痛点共鸣型",
        reason: "直接亮出岗位与结果（如「一面挂」），精准触发同届求职者焦虑与「想知道问了啥」的阅读欲。",
        scoreHint: mediaType === "image_text" ? "高收藏/高点开潜力" : "高停留潜力"
      };
    }
    if (/别再|其实|为啥|为什么|不要再|还在|坑|误区/.test(combined)) {
      return {
        type: "反常识 / 否定误区钩子",
        reason: "直接否定观众现有习惯，制造认知缺口拉高开头停留。",
        scoreHint: "高停留潜力"
      };
    }
    if (/对比|前\s*vs\s*后|前后|实测|横评|判若两人/.test(combined)) {
      return {
        type: "强画面对比钩子",
        reason: "视觉或结果反差明显，适合首图或前 2 秒直接左右分屏呈现。",
        scoreHint: "高完播潜力"
      };
    }
    if (/\d+\s*(个|条|步|招|样|套|句|件|分钟|秒)/.test(combined)) {
      return {
        type: "数字清单承诺钩子",
        reason: "用具体数字降低理解成本，强化「看完就能学会」获得感。",
        scoreHint: "高收藏潜力"
      };
    }
    if (/翻车|救命|崩溃|吃灰|治愈|太香|后悔/.test(combined)) {
      return {
        type: "故事冲突 / 情绪共鸣钩子",
        reason: "带有明确情绪词与真实体验感，容易引导评论区现身说法。",
        scoreHint: "高互动潜力"
      };
    }
    return {
      type: "痛点直击型钩子",
      reason: "直接点明主题，建议在首图/开头补一个「反差结果」或「具体数字」放大吸引力。",
      scoreHint: "可强化开头"
    };
  }

  function extractContentKeywords(title, scriptText, tags) {
    var result = [];
    var seen = {};
    function push(w) {
      var k = String(w || "").trim();
      if (!k || k.length < 2 || seen[k] || result.length >= 7) return;
      seen[k] = true;
      result.push(k);
    }
    (tags || []).forEach(push);
    var hay = String(title || "") + " " + String(scriptText || "");
    var domainWords = [
      "秋招", "春招", "一面", "二面", "终面", "面经", "实习", "校招", "八股",
      "Agent", "AI", "提示词", "周报", "日报", "PPT", "手账", "周计划", "配色",
      "快充", "PD", "PPS", "E-Marker", "协议", "桌面", "收纳", "模板", "复盘",
      "携程", "大厂", "项目"
    ];
    domainWords.forEach(function (w) {
      if (hay.toLowerCase().indexOf(w.toLowerCase()) >= 0) push(w);
    });
    return result;
  }

  function splitSentences(text) {
    return String(text || "")
      .split(/[。！？!?\n；;]+/)
      .map(function (s) { return s.replace(/^[•\-*\d、.．\s]+/, "").trim(); })
      .filter(function (s) { return s.length >= 4; });
  }

  function splitScriptBeats(scriptText) {
    var sents = splitSentences(scriptText);
    if (!sents.length) return null;
    return {
      opening: sents[0],
      middle: sents.length > 2 ? sents.slice(1, sents.length - 1).join("；") : (sents[1] || "围绕核心观点展开具体案例"),
      ending: sents.length >= 2 ? sents[sents.length - 1] : "收尾总结并引导收藏或评论"
    };
  }

  function buildProductionAnalysis(mediaType, genre, durationSec, platformLabel) {
    var isImg = mediaType === "image_text";
    var mediaLabel = isImg
      ? "图文作品"
      : (durationSec >= 90 ? "中长视频" : "短视频");

    var visualStyle = "";
    var pacingStructure = "";
    var craftTakeaways = [];

    if (isImg) {
      if (genre.id === "interview_exp") {
        visualStyle = "高信息密度文字卡 / 手机备忘录风分页图（重清晰易读、轻复杂剪辑）";
        pacingStructure = "图文滑动节奏：首图抛「岗位+结果」抓眼球 → 第 2–4 页逐题列考点/追问 → 末页附个人反思与求职许愿互动";
        craftTakeaways = [
          "首图大字直接写「公司 + 岗位 + 轮次/结果」，让目标人群 0.5 秒对号入座",
          "单页控制 4–6 条要点，高频考点加粗或荧光笔标色，方便截图复习与收藏",
          "图文类不必追求花哨转场，重点在于信息完整度、排版留白与结尾共鸣互动"
        ];
      } else if (genre.id === "aesthetic_log") {
        visualStyle = "低饱和治愈系排版 / 俯拍桌面实拍 + 手账贴纸装饰风";
        pacingStructure = "图文浏览节奏：首图展示完成态高颜值成品 → 中间拆解色号/留白尺寸 → 末页给无水印空白模板引导收藏";
        craftTakeaways = [
          "控制主色 1 + 点缀色 2 以内，避免视觉杂乱抢走模板实用性",
          "在配图上直接标出 HEX 色值或打印尺寸，把「好看」变成「拿来即用」"
        ];
      } else {
        visualStyle = "结构化干货卡片 / 分点图文笔记风（强调扫读效率）";
        pacingStructure = "图文浏览节奏：首图立痛点与承诺 → 中间每页只讲 1 个核心点 → 末页一张总表方便保存";
        craftTakeaways = [
          "每张图保持同一套网格与字号层级，翻页观感连贯高级",
          "把最干的汇总清单放在倒数第二页，直接提升收藏与二次转发意愿"
        ];
      }
    } else {
      if (durationSec >= 90) {
        visualStyle = "中长科普实测画面（主视角口播/实拍 + 关键参数图/对比弹窗）";
        pacingStructure = "中长视频节奏（约 " + durationSec + "s）：前 10 秒抛结论与冲突 → 分章节展开论据与实测 → 结尾汇总清单拉三连";
        craftTakeaways = [
          "用明确章节进度条降低长视频流失，关键参数配大号对比图示",
          "中段每 30–40 秒穿插一个直观类比或翻车案例，拉稳平均观看时长"
        ];
      } else {
        visualStyle = genre.id === "interview_exp"
          ? "真诚自拍口播 / 绿幕复盘讲解风（重情绪代入与语气真实感）"
          : "快节奏强对比画面（大号花字字幕 + 左右分屏/前后反差切换）";
        pacingStructure = durationSec > 0
          ? "短视频节奏（" + durationSec + "s）：0–3s 直抛钩子 → 中段快节奏展开要点 → 结尾引导收藏/评论"
          : "短视频节奏（建议 20–45s）：0–3s 抓痛点/反差 → 中段每 6–8s 切画面推进信息 → 结尾一句口诀促互动";
        craftTakeaways = genre.id === "interview_exp"
          ? [
              "开头直接交代岗位与结果，去掉冗余自我介绍",
              "复盘口播可配左上角题目卡片，方便观众暂停截图"
            ]
          : [
              "前 2 秒直接呈现前后对比或核心结论，字幕放大突出关键词",
              "避免超过 10 秒的静态纯讲画面，适时插入标注截图或动作特写"
            ];
      }
    }

    return {
      mediaType: mediaType,
      mediaTypeLabel: mediaLabel,
      platformLabel: platformLabel,
      reusabilityBadge: genre.reusability,
      reusabilityNote: genre.reusabilityNote,
      visualStyle: visualStyle,
      pacingStructure: pacingStructure,
      craftTakeaways: craftTakeaways
    };
  }

  function buildContentAnalysis(title, scriptText, genre, tags, authorName) {
    var cleanScript = String(scriptText || "").trim();
    var keywords = extractContentKeywords(title, cleanScript, tags);
    var hasSourceText = cleanScript.length >= 12;

    if (hasSourceText) {
      var sents = splitSentences(cleanScript);
      var keyPoints = sents.slice(0, 5);
      // 挑选信息密度高或含数字/关键动作的句子作为金句
      var quoteCandidates = sents.filter(function (s) {
        return s.length >= 10 && s.length <= 48 && /只要|记住|核心|秘诀|不要|别再|先|最|秘诀|挂|本质|其实/.test(s);
      });
      var goldenQuotes = quoteCandidates.length ? quoteCandidates.slice(0, 2) : (sents.length ? [sents[0]] : []);

      var coreMessage = "";
      if (genre.id === "interview_exp") {
        coreMessage = "围绕「" + title + "」复盘真实面试过程，拆解关键提问方向与可提前补强的能力短板。";
      } else if (genre.id === "review_compare") {
        coreMessage = "通过「" + title + "」给出直观实测结论与避坑判断依据，帮助观众少花冤枉钱。";
      } else if (genre.id === "aesthetic_log") {
        coreMessage = "通过「" + title + "」传递可落地的配色/排版思路与低成本秩序感。";
      } else {
        coreMessage = "围绕「" + title + "」输出可直接套用的方法论与关键执行动作。";
      }

      return {
        hasSourceText: true,
        coreMessage: coreMessage,
        keyPoints: keyPoints,
        goldenQuotes: goldenQuotes,
        contentKeywords: keywords
      };
    }

    // 未提供正文/字幕：绝不编造内部事实，诚实输出主旨判断与建议提炼维度
    var focusPoints = [];
    var fallbackCore = "";
    if (genre.id === "interview_exp") {
      fallbackCore = "「" + (authorName ? "@" + authorName + " · " : "") + title + "」属于求职面试经验复盘，核心价值在于向同赛道求职者同步真实考核方向与踩坑教训。";
      focusPoints = [
        "核对面试高频考点（结合标题关键词：" + (keywords.length ? keywords.join(" / ") : "岗位核心能力") + "）",
        "拆解提问结构：项目深挖问题 vs 场景方案题 vs 基础概念追问各自占比",
        "记录「挂点」与改进项：贴入该图文正文后，可自动提取逐题考点清单与复盘话术"
      ];
    } else if (genre.id === "review_compare") {
      fallbackCore = "「" + title + "」属于实测/避坑类分享，重点在建立客观判断标准并降低决策成本。";
      focusPoints = [
        "关注对比基准与实测证据是否充分",
        "提炼「什么情况下值得买 / 什么情况直接避雷」的结论句",
        "粘贴正文或字幕后，可自动提取核心结论与参数要点"
      ];
    } else {
      fallbackCore = "「" + title + "」属于" + genre.label + "，当前尚未获取正文全文，仅依据标题与平台属性提供拆解框架。";
      focusPoints = [
        "提炼作者核心观点一句话结论（为什么值得看）",
        "梳理支撑论据或具体步骤清单（读者能直接抄什么）",
        "粘贴图文文字或口播字幕后，可立即自动提取逐条精华与金句"
      ];
    }

    return {
      hasSourceText: false,
      coreMessage: fallbackCore,
      keyPoints: focusPoints,
      goldenQuotes: [],
      contentKeywords: keywords
    };
  }

  // 通用全领域四层深度推理引擎（L1 事实脉络 → L2 深层意图与隐含规律 → L3 可沉淀知识卡片 → L4 行动清单）
  function buildDeepAnalysis(title, scriptText, genre, tags, authorName, url, contentA) {
    var cleanScript = String(scriptText || "").trim();
    var hasSourceText = Boolean(contentA && contentA.hasSourceText && cleanScript.length >= 12);
    var keywords = (contentA && contentA.contentKeywords) || extractContentKeywords(title, cleanScript, tags);
    var safeTitle = String(title || "当前作品").trim();
    var safeAuthor = String(authorName || "").trim();
    var safeUrl = String(url || "").trim();

    // 未贴正文：严禁编造具体事实与知识卡片
    if (!hasSourceText) {
      return {
        hasSourceText: false,
        engineMode: "local_rules",
        schemaVersion: "1.0",
        l1Context: {
          summary: "已识别作品主题「" + safeTitle + "」（" + (genre ? genre.label : "综合内容") + "）；由于尚未获取正文或字幕原文，目前仅提供结构观察框架。",
          stages: [
            { stage: "背景/起点", detail: "已从标题与载体中定位主题与切入标签（" + (keywords.length ? keywords.slice(0, 4).join(" / ") : "待补正文提取") + "）。" },
            { stage: "核心卡点/论点", detail: "需贴入图文正文或视频字幕后，才能准确还原作者遇到的具体问题、核心论据与转折点。" },
            { stage: "结论/落点", detail: "暂不对未读取的正文做结论推断（零虚构原则），补全原文后可立即生成 L2–L4 深度沉淀。" }
          ]
        },
        l2Intents: [
          {
            signal: "意图与受众判断",
            insight: "标题直接亮出「" + safeTitle.slice(0, 22) + "」，目的是筛选有同类痛点或好奇心的精准人群，降低首屏理解门槛。"
          },
          {
            signal: "证据完整度检查",
            insight: "阅读经验或干货类作品时，重点核验正文是否给出具体背景、可复现步骤与可验证结果，避免被情绪化结论误导。"
          }
        ],
        l3KnowledgeCards: [],
        l4ActionItems: [
          {
            action: "粘贴作品正文/字幕原文（或后续接入后端 " + FULLSTACK_API_SLOT.endpoints.extract + " 自动抓取）",
            checkCriteria: "重新运行分析后，L1–L4 全部基于原文实证生成"
          },
          {
            action: "结合自身目标判断这篇内容属于「可抄方法」「避坑提醒」还是「情绪共鸣」",
            checkCriteria: "明确 1 个值得带入自己知识库或选题池的切入点"
          }
        ]
      };
    }

    var sents = splitSentences(cleanScript);
    var firstSent = sents[0] || cleanScript.slice(0, 48);
    var midSent = sents.length >= 3
      ? sents.slice(1, sents.length - 1).join("；").slice(0, 120)
      : (sents[1] || firstSent);
    var endSent = sents.length >= 2 ? sents[sents.length - 1] : sents[0];

    // 通用语篇信号检测（不写死单一行业，跨求职/数码/效率/生活/测评通用）
    var hasCausal = /为什么|为啥|原因|排查|定位|底层|本质|其实|关键|核心|追问|思路|逻辑/.test(cleanScript);
    var hasDigits = /\d+\s*(%|％|w|W|s|S|秒|分钟|小时|天|倍|元|万|k|K|个|条|步|页|种|项|次)/.test(cleanScript);
    var hasQuant = hasDigits || /数据|指标|量化|对比|实测|提升|降低|百分比|功率|协议|成本|比例|参数/.test(cleanScript);
    var hasMethod = /首先|第一|第二|第三|步骤|方法|模板|框架|公式|流程|清单|只要|记住|秘诀|拆解/.test(cleanScript);
    var hasRisk = /不要|别|避免|坑|误区|失败|挂|翻车|踩雷|提醒|注意|切忌|盲目|卡住|废话|乱/.test(cleanScript);

    var l1Summary = "全文围绕「" + safeTitle + "」展开，从" + (hasCausal ? "问题根因" : "实际场景") + "切入，" +
      (hasMethod ? "给出分点操作思路" : hasDigits ? "摆出关键数值/参数" : hasQuant ? "强调关键证据/指标" : "阐述核心观察") +
      "，最终落脚到" + (hasRisk ? "避坑提醒与改进动作" : "可复用经验总结") + "。";

    var l1Context = {
      summary: l1Summary,
      stages: [
        { stage: "背景/起点", detail: firstSent },
        { stage: "核心卡点/论点", detail: midSent },
        { stage: "结论/落点", detail: endSent }
      ]
    };

    var l2Intents = [];
    if (hasCausal) {
      l2Intents.push({
        signal: "归因与排查信号",
        insight: "作品的价值不只在复述现象，而在揭示「表层结果背后的关键变量」——受众真正买单的是遇到同类异常时如何逐层定位根因的思考路径。"
      });
    }
    if (hasQuant) {
      l2Intents.push({
        signal: "量化与证据信号",
        insight: hasDigits
          ? "文中出现具体数值或可验证参数，用「基准 vs 结果」替代空泛形容词，显著提升观点的说服力与后续复盘时的可迁移性。"
          : "文中强调量化指标或可验证证据的重要性，核心意图是提醒受众用「基准 vs 结果」替代空泛表述，让成果与判断经得起追问。"
      });
    }
    if (hasMethod) {
      l2Intents.push({
        signal: "结构化方法信号",
        insight: "作者把原本零散的个人经验压缩成了有序步骤或规则，读者不需要完整复制场景，只需抽取其中的判断顺序即可迁移到自己的任务。"
      });
    }
    if (hasRisk) {
      l2Intents.push({
        signal: "风险与避坑信号",
        insight: "内容划出了明确「无效做法 / 失败边界」，帮你省下试错成本——提炼知识时应把「不要做什么」和「替代动作」成对记录。"
      });
    }
    // 若信号不足 2 条，补充通用认知维度（绝不照抄原句）
    if (l2Intents.length < 2) {
      l2Intents.push({
        signal: "受众与价值定位",
        insight: "表达聚焦单一痛点而非面面俱到，读者能快速判断「这与我此刻遇到的问题是否相关」，属于轻决策成本的经验输入。"
      });
    }
    if (l2Intents.length < 2) {
      l2Intents.push({
        signal: "迁移与复用条件",
        insight: "将该观点应用到自身场景前，需先对齐前提约束（目标受众、资源边界与验证周期），避免脱离语境生搬硬套。"
      });
    }
    l2Intents = l2Intents.slice(0, 3);

    // 提炼通用知识卡片（L3）
    var categoryMap = {
      interview_exp: "经验复盘 / 能力校准",
      review_compare: "决策判断 / 参数避坑",
      aesthetic_log: "视觉系统 / 秩序模板",
      tutorial_tips: "方法论 / 效率工作流",
      general_share: "认知洞察 / 通用经验"
    };
    var cardCategory = (genre && categoryMap[genre.id]) || "通用方法论";
    var cleanTagBase = keywords.length ? keywords.slice(0, 5) : [genre ? genre.label.split("/")[0].trim() : "通用经验"];
    if (hasQuant && cleanTagBase.indexOf("量化证据") < 0) cleanTagBase.push("量化证据");
    if (hasRisk && cleanTagBase.indexOf("避坑清单") < 0) cleanTagBase.push("避坑清单");
    cleanTagBase = cleanTagBase.slice(0, 6);

    var frameworkText = (hasCausal ? "1. 明确场景与表象问题 → 2. 逐层排查关键变量 → " : "1. 界定目标场景 → 2. 拆解核心执行动作 → ") +
      (hasQuant ? "3. 用可验证指标/对比确认效果" : "3. 总结边界条件并固化为检查清单");

    var pitfallText = hasRisk
      ? "警惕停留在表面背诵或盲目套用；务必对照原文指出的反例/失误点，在动手前先完成一次前提自查。"
      : "避免只记结论不记适用前提；在迁移到不同平台或任务前，先做小范围验证再放大投入。";

    var l4ActionItems = [];
    if (hasCausal) {
      l4ActionItems.push({
        action: "针对文中涉及的核心卡点，补写一段「我遇到类似问题时的排查路径」（先查什么 → 如何验证 → 结果怎样）",
        checkCriteria: "能在 60 秒内说清 1 个具体因果链，而非只背定义"
      });
    }
    if (hasQuant) {
      l4ActionItems.push({
        action: "把自己的相关经历或方案里的模糊描述，改写成「动作 + 对比基准 + 可核验结果」",
        checkCriteria: "至少补全 1 组可验证数字或客观参数对比"
      });
    }
    if (hasMethod) {
      l4ActionItems.push({
        action: "把文中步骤压缩成一页 3–5 条的个人 CheckList，并在下一次同类任务中直接套用",
        checkCriteria: "实际执行 1 次并回填哪一步最容易漏掉"
      });
    }
    if (hasRisk && l4ActionItems.length < 3) {
      l4ActionItems.push({
        action: "对照文中的避坑提醒，检查自己当前方案是否存在同类盲区或遗漏项",
        checkCriteria: "列出 1 条具体风险点并写出对应补救动作"
      });
    }
    if (l4ActionItems.length < 2) {
      l4ActionItems.push({
        action: "用自己的话重写 1 句核心结论，并注明它适用于哪类场景、不适用于哪类场景",
        checkCriteria: "脱稿可讲清「什么时候该用、什么时候别用」"
      });
      l4ActionItems.push({
        action: "在个人知识沉淀库中为这张卡片打上场景标签，关联至少 1 个本周待办任务",
        checkCriteria: "可在 M3 知识库中通过关键词秒级搜出"
      });
    }
    l4ActionItems = l4ActionItems.slice(0, 3);

    var shortCardTitle = safeTitle.length > 26 ? safeTitle.slice(0, 26) + "…" : safeTitle;
    var primaryCard = {
      id: "KC-" + Date.now().toString(36).toUpperCase() + "-1",
      title: shortCardTitle + " · 核心方法卡",
      category: cardCategory,
      principle: l2Intents[0].insight,
      framework: frameworkText,
      pitfall: pitfallText,
      actionItems: l4ActionItems.map(function (a) { return a.action; }),
      tags: cleanTagBase,
      sourceTitle: safeTitle,
      sourceUrl: safeUrl,
      sourceAuthor: safeAuthor
    };

    var l3KnowledgeCards = [primaryCard];
    if (sents.length >= 3 && l2Intents.length >= 2) {
      l3KnowledgeCards.push({
        id: "KC-" + Date.now().toString(36).toUpperCase() + "-2",
        title: (keywords[0] ? keywords[0] + " · " : "") + "避坑与证据校验卡",
        category: "核验清单 / 风险边界",
        principle: l2Intents[1].insight,
        framework: "验证三问：① 前提条件是否与原文一致？② 是否有客观数据或实例支撑？③ 失败时有没有止损或替代方案？",
        pitfall: "只看亮点不看边界条件，容易在迁移时踩中「别人有效、自己翻车」的隐性陷阱。",
        actionItems: [
          "用上述「验证三问」自查当前手上 1 个最相关的任务或作品草稿",
          "把核验结果补写到本卡片行动清单中形成个人复盘闭环"
        ],
        tags: cleanTagBase.slice(0, 4).concat(["校验清单"]).slice(0, 6),
        sourceTitle: safeTitle,
        sourceUrl: safeUrl,
        sourceAuthor: safeAuthor
      });
    }

    return {
      hasSourceText: true,
      engineMode: "local_rules",
      schemaVersion: "1.0",
      l1Context: l1Context,
      l2Intents: l2Intents,
      l3KnowledgeCards: l3KnowledgeCards,
      l4ActionItems: l4ActionItems
    };
  }

  function analyzeVideo(payload) {
    payload = payload || {};
    var parsed = parseVideoLink(payload.urlOrText || "");
    if (!parsed.rawInput) {
      return { ok: false, error: "请先粘贴一条视频/图文链接、App 分享口令，或点击下方任意一条示例链接。" };
    }

    var pfLabel = PLATFORM_LABEL[parsed.platform] || "待识别平台";
    var Strategy = global.SMW_StrategyEngine;
    var Store = global.SMW_Store;
    var worksPool = (Store && Store.getState().works) || ((global.SMW_SAMPLES && global.SMW_SAMPLES.works) || []);

    // 情况 A：命中内置脱敏示例链接 → 复用真实脱敏库 + 双视角完整拆解
    if (parsed.demoHit) {
      var matched = worksPool.find(function (w) { return w.workId === parsed.demoHit.workId; }) ||
        ((global.SMW_SAMPLES && global.SMW_SAMPLES.works) || []).find(function (w) { return w.workId === parsed.demoHit.workId; });
      if (matched && Strategy) {
        var peerWorks = worksPool.filter(function (w) { return w.accountName === matched.accountName; });
        var ess = Strategy.extractWorkEssence(matched, peerWorks);
        var activeScript = String(payload.scriptText || "").trim() || parsed.demoHit.sampleScript;
        var genreA = detectGenre(matched.title, activeScript, matched.tags);
        var hookInfoA = diagnoseHook(matched.title, activeScript, parsed.mediaType, genreA);
        var scriptBeatsA = splitScriptBeats(activeScript);
        var prodA = buildProductionAnalysis(parsed.mediaType, genreA, matched.durationSec, pfLabel);
        var contentA = buildContentAnalysis(matched.title, activeScript, genreA, matched.tags, matched.accountName);

        var durLabelA = parsed.mediaType === "image_text"
          ? "图文分页卡片（约 4–6 页）"
          : ess.goldenDur;

        var formulaA = parsed.mediaType === "image_text"
          ? "【首图：" + hookInfoA.type + "】+【P2-P5：" + (matched.tags[0] || "核心干货") + "分点卡片】+【末页：模板/清单引导收藏】"
          : ess.formula.replace(ess.hookType, hookInfoA.type);

        var stepsA = parsed.mediaType === "image_text"
          ? [
              "首图设计：" + (scriptBeatsA ? scriptBeatsA.opening : hookInfoA.type),
              "正文分页：" + (scriptBeatsA ? scriptBeatsA.middle : "每页聚焦 1 个核心要点或配色参数"),
              "末页互动：" + (scriptBeatsA ? scriptBeatsA.ending : "放置汇总图引导收藏保存")
            ]
          : [
              "0-3s 开头钩子：" + (scriptBeatsA ? scriptBeatsA.opening : hookInfoA.type),
              "中段干货展开：" + (scriptBeatsA ? scriptBeatsA.middle : "围绕核心主题给 1 组对比或 3 条清单"),
              "结尾互动转化：" + (scriptBeatsA ? scriptBeatsA.ending : "引导收藏截屏或评论讨论")
            ];

        return {
          ok: true,
          mode: "demo_matched",
          modeBadge: "脱敏示例完整数据",
          parsed: parsed,
          platformLabel: pfLabel,
          mediaType: parsed.mediaType,
          mediaTypeLabel: prodA.mediaTypeLabel,
          genre: genreA,
          authorName: matched.accountName,
          title: matched.title,
          durationSec: matched.durationSec,
          tags: matched.tags || [],
          hookInfo: hookInfoA,
          goldenDuration: durLabelA,
          densityLabels: ess.densityLabels,
          formula: formulaA,
          hasMetrics: true,
          metrics: {
            views: matched.views,
            completionRate: matched.completionRate,
            retention3s: matched.retention3s,
            followerGain: matched.followerGain,
            likes: matched.likes,
            comments: matched.comments,
            collects: matched.collects,
            shares: matched.shares,
            vsMedianDelta: ess.vsMedianDelta
          },
          interactionBreakdown: ess.interactionBreakdown,
          scriptBeats: scriptBeatsA,
          beatOutline: stepsA,
          productionAnalysis: prodA,
          contentAnalysis: contentA,
          engineMode: "local_rules",
          deepAnalysis: buildDeepAnalysis(matched.title, activeScript, genreA, matched.tags, matched.accountName, parsed.url || parsed.demoHit.url, contentA),
          matchedWorkId: matched.workId,
          boundaryNote: "当前命中内置演示样本，展示的是项目脱敏示例库与示例文案的真实确定性拆解结果（零虚构实时抓取）。"
        };
      }
    }

    // 情况 B：外部真实链接 / 分享口令 → 精准载体/体裁识别 + 双视角诚实拆解
    var finalTitle = String(payload.customTitle || "").trim() || parsed.extractedTitle || ("待补充标题（" + pfLabel + (parsed.workId ? " · " + parsed.workId : "") + "）");
    var scriptText = String(payload.scriptText || "").trim();
    var dur = Number(payload.durationSec) || 0;
    var genreB = detectGenre(finalTitle, scriptText, parsed.extractedTags);
    var hookInfoB = diagnoseHook(finalTitle, scriptText, parsed.mediaType, genreB);
    var scriptBeatsB = splitScriptBeats(scriptText);
    var prodB = buildProductionAnalysis(parsed.mediaType, genreB, dur, pfLabel);
    var contentB = buildContentAnalysis(finalTitle, scriptText, genreB, parsed.extractedTags, parsed.authorName);

    var mIn = payload.metrics || {};
    var likes = Math.max(0, Number(mIn.likes) || 0);
    var comments = Math.max(0, Number(mIn.comments) || 0);
    var collects = Math.max(0, Number(mIn.collects) || 0);
    var shares = Math.max(0, Number(mIn.shares) || 0);
    var totalI = likes + comments + collects + shares;
    var hasMetrics = totalI > 0;
    var ib = null;
    if (hasMetrics) {
      var cPct = Number(((comments / totalI) * 100).toFixed(1));
      var colPct = Number(((collects / totalI) * 100).toFixed(1));
      var shPct = Number(((shares / totalI) * 100).toFixed(1));
      var lPct = Number(Math.max(0, 100 - cPct - colPct - shPct).toFixed(1));
      ib = { likePct: lPct, commentPct: cPct, collectPct: colPct, sharePct: shPct };
    }

    var isImgB = parsed.mediaType === "image_text";
    var mainKw = contentB.contentKeywords[0] || genreB.label;
    var ctaHint = isImgB
      ? "末页引导同赛道人群「收藏备用 / 评论交流」"
      : (hasMetrics && ib.collectPct >= ib.commentPct ? "清单截屏引导收藏" : "抛出具体问题引导评论");

    var formulaB = isImgB
      ? "【首图：" + hookInfoB.type + "】+【正文分页：拆解「" + mainKw + "」关键要点】+【末页：" + ctaHint + "】"
      : "【前 3 秒：" + hookInfoB.type + "】+【中段：" + (dur > 0 ? dur + "s " : "") + mainKw + "核心拆解】+【结尾：" + ctaHint + "】";

    var stepsB = isImgB
      ? [
          "首图设计：" + (scriptBeatsB ? scriptBeatsB.opening : "突出「" + finalTitle.slice(0, 24) + "」关键结果与身份标签"),
          "正文分页：" + (scriptBeatsB ? scriptBeatsB.middle : "按考点/步骤分 3–5 页呈现，每页只放清晰短句"),
          "末页互动：" + (scriptBeatsB ? scriptBeatsB.ending : ctaHint)
        ]
      : [
          "0-3s 开头钩子：" + (scriptBeatsB ? scriptBeatsB.opening : hookInfoB.type),
          "中段展开：" + (scriptBeatsB ? scriptBeatsB.middle : "围绕「" + mainKw + "」展开具体论据与对比"),
          "结尾转化：" + (scriptBeatsB ? scriptBeatsB.ending : ctaHint)
        ];

    return {
      ok: true,
      mode: "live_link_parsed",
      modeBadge: contentB.hasSourceText ? "真实链接 + 正文深度提炼" : "真实链接结构识别（待补正文）",
      parsed: parsed,
      platformLabel: pfLabel,
      mediaType: parsed.mediaType,
      mediaTypeLabel: prodB.mediaTypeLabel,
      genre: genreB,
      authorName: parsed.authorName ? "@" + parsed.authorName : "外部导入作品",
      title: finalTitle,
      durationSec: dur,
      tags: parsed.extractedTags,
      hookInfo: hookInfoB,
      goldenDuration: isImgB ? "图文分页卡片" : (dur > 0 ? dur + "s" : "20–45s（短视频参考）"),
      densityLabels: [genreB.reusability],
      formula: formulaB,
      hasMetrics: hasMetrics,
      metrics: hasMetrics ? { likes: likes, comments: comments, collects: collects, shares: shares, totalInteract: totalI } : null,
      interactionBreakdown: ib,
      scriptBeats: scriptBeatsB,
      beatOutline: stepsB,
      productionAnalysis: prodB,
      contentAnalysis: contentB,
      engineMode: "local_rules",
      deepAnalysis: buildDeepAnalysis(finalTitle, scriptText, genreB, parsed.extractedTags, parsed.authorName ? "@" + parsed.authorName : "外部导入作品", parsed.url, contentB),
      matchedWorkId: null,
      boundaryNote: contentB.hasSourceText
        ? "内容精华已基于你粘贴的正文/字幕本地确定性提炼（零编造）；受浏览器 CORS（跨源资源共享）限制，后台播放/完播率仍需补填或由后端/WorkBuddy 回填。"
        : "受浏览器 CORS（跨源资源共享）限制，纯前端无法自动穿透短链抓取图文文字/视频字幕及后台播放数；因此未杜撰具体面试题或互动数据。粘贴正文/字幕即可立即提炼逐条精华观点。"
    };
  }

  // 可选：当用户配置了外接大模型与内存 API Key 时，按 DeepAnalysisSchema v1.0 升级四层深度推理
  async function enhanceWithAI(baseResult, scriptText) {
    var Adapter = global.SMW_ModelAdapter;
    if (!Adapter || !Adapter.getConfig || typeof Adapter.generateText !== "function") {
      return { ok: false, message: "未加载模型适配层，保留本地通用规则引擎结果。" };
    }
    var cfg = Adapter.getConfig();
    if (cfg.mode !== "openai_compatible" || !cfg.hasApiKeyInMemory) {
      return { ok: false, message: "尚未在右上角「AI 模型配置」填入外接模型 Key，当前使用本地通用规则引擎。" };
    }
    var systemPrompt =
      "你是跨领域深度内容拆解专家。请严格依据用户给出的标题与正文，输出合法 JSON（不要附加任何多余解释或 Markdown 代码块之外的文字），严禁编造文中未出现的事实、数字或引语。\n" +
      "JSON Schema v1.0：\n" +
      '{"l1Context":{"summary":"1句话脉络总结","stages":[{"stage":"背景/起点","detail":""},{"stage":"核心卡点/论点","detail":""},{"stage":"结论/落点","detail":""}]},' +
      '"l2Intents":[{"signal":"洞察维度名","insight":"超越复述的深层规律与意图分析"}],' +
      '"l3KnowledgeCards":[{"title":"知识卡片标题","category":"领域分类","principle":"核心原理","framework":"可复用框架","pitfall":"避坑红线","actionItems":["具体行动"],"tags":["标签"]}],' +
      '"l4ActionItems":[{"action":"可执行动作","checkCriteria":"可验证验收标准"}]}';

    var userPrompt =
      "标题：" + (baseResult.title || "") + "\n" +
      "载体：" + (baseResult.mediaTypeLabel || "") + "，体裁：" + ((baseResult.genre && baseResult.genre.label) || "") + "\n" +
      "正文/字幕：\n" + String(scriptText || "（未提供正文）").slice(0, 3500);

    try {
      var res = await Adapter.generateText({
        systemPrompt: systemPrompt,
        prompt: userPrompt,
        temperature: 0.3
      });
      if (!res || !res.ok || !res.text) {
        return { ok: false, message: (res && res.reason) || "外接模型未返回有效内容，已保留本地规则结果。" };
      }
      var rawText = String(res.text).trim();
      var fence = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
      var jsonStr = fence ? fence[1] : (rawText.match(/\{[\s\S]*\}/) || [rawText])[0];
      var parsed = JSON.parse(jsonStr);
      if (!parsed || typeof parsed !== "object" || (!parsed.l1Context && !parsed.l2Intents)) {
        return { ok: false, message: "外接模型返回结构不符合 DeepAnalysisSchema v1.0，已回退本地规则结果。" };
      }

      var merged = JSON.parse(JSON.stringify(baseResult));
      var baseDeep = merged.deepAnalysis || {};
      var aiCards = Array.isArray(parsed.l3KnowledgeCards)
        ? parsed.l3KnowledgeCards.slice(0, 3).map(function (c, idx) {
            return {
              id: "KC-AI-" + Date.now().toString(36).toUpperCase() + "-" + (idx + 1),
              title: String(c.title || ("AI 提炼卡片 " + (idx + 1))),
              category: String(c.category || "AI 深度提炼"),
              principle: String(c.principle || ""),
              framework: String(c.framework || ""),
              pitfall: String(c.pitfall || ""),
              actionItems: Array.isArray(c.actionItems) ? c.actionItems.map(String) : [],
              tags: Array.isArray(c.tags) ? c.tags.map(String).slice(0, 6) : [],
              sourceTitle: merged.title,
              sourceUrl: (merged.parsed && merged.parsed.url) || "",
              sourceAuthor: merged.authorName || ""
            };
          })
        : (baseDeep.l3KnowledgeCards || []);

      merged.engineMode = "ai_enhanced";
      merged.deepAnalysis = {
        hasSourceText: Boolean(merged.contentAnalysis && merged.contentAnalysis.hasSourceText),
        engineMode: "ai_enhanced",
        schemaVersion: "1.0",
        model: res.model || cfg.model,
        l1Context: (parsed.l1Context && Array.isArray(parsed.l1Context.stages)) ? parsed.l1Context : baseDeep.l1Context,
        l2Intents: Array.isArray(parsed.l2Intents) && parsed.l2Intents.length ? parsed.l2Intents.slice(0, 4) : baseDeep.l2Intents,
        l3KnowledgeCards: aiCards.length ? aiCards : (baseDeep.l3KnowledgeCards || []),
        l4ActionItems: Array.isArray(parsed.l4ActionItems) && parsed.l4ActionItems.length ? parsed.l4ActionItems.slice(0, 4) : baseDeep.l4ActionItems
      };
      return { ok: true, result: merged, model: res.model || cfg.model };
    } catch (err) {
      return { ok: false, message: "外接模型 JSON 解析或调用失败，已保留本地规则结果：" + (err && err.message ? err.message : "格式异常") };
    }
  }

  global.SMW_FULLSTACK_API_SLOT = FULLSTACK_API_SLOT;

  global.SMW_VideoAnalyzer = {
    DEMO_LINKS: DEMO_LINKS,
    parseVideoLink: parseVideoLink,
    detectGenre: detectGenre,
    analyzeVideo: analyzeVideo,
    enhanceWithAI: enhanceWithAI
  };
})(window);
