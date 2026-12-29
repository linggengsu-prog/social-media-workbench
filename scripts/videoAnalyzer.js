/* ==========================================================================
   纯前端视频链接即时分析引擎（scripts/videoAnalyzer.js）
   设计铁律：
   1. 绝不编造播放量/完播率：
      - 命中内置 DEMO_LINKS 时，映射 SMW_SAMPLES.works 脱敏爆款并明确标注「脱敏示例完整数据」；
      - 输入外部真实视频链接时，执行真实链接解析 + 分享口令标题/标签提取 + 可选互动数与字幕结构分析，
        未提供的私密指标诚实显示「受浏览器 CORS 限制暂未直抓」。
   2. 全确定性纯函数，支持直接送去 M5 仿写发散。
   ========================================================================== */

(function (global) {
  "use strict";

  var DEMO_LINKS = [
    {
      id: "DEMO-DY",
      label: "抖音 · 效率口播示例",
      platform: "douyin",
      workId: "DY-AZ-001",
      url: "https://www.douyin.com/video/7453001001",
      matchToken: "7453001001",
      sampleScript: "用 AI 写日报总是空话一堆？先别急着骂模型笨。其实你只要在提问前多加这两句背景信息，改出来的汇报连主管都问是不是你熬夜写的。第一句交代受众和场景，第二句给一段你最讨厌的废话当反例。截图保存，明天写周报直接套用。"
    },
    {
      id: "DEMO-XHS",
      label: "小红书 · 手账图文示例",
      platform: "xiaohongshu",
      workId: "XHS-WZ-005",
      url: "https://www.xiaohongshu.com/explore/676f0005wz",
      matchToken: "676f0005wz",
      sampleScript: "打印一张自制周计划表，每天打卡盖小红花太治愈！以前写本子总是乱成一团，换成奶油底色加晴空蓝边框，一天只列三件最重要的事。晚上睡前盖一个小印章，完成感直接拉满，收藏这页周末直接打印！"
    },
    {
      id: "DEMO-BILI",
      label: "B站 · 数码科普示例",
      platform: "bilibili",
      workId: "BV-DX-005",
      url: "https://www.bilibili.com/video/BV1DX005kW9z",
      matchToken: "BV1DX005kW9z",
      sampleScript: "充电头功率明明标着 100W，为啥充你的手机还是跟蜗牛一样慢？今天一张图把快充协议讲透！记住，充电头是水泵，数据线是水管，手机是水桶，三者里只要有一个不支持对应的 PD 或 PPS 协议，速度就会被死死卡住。看完觉得省了冤枉钱记得一键三连！"
    }
  ];

  var PLATFORM_GUIDE = {
    douyin: {
      label: "抖音",
      goldenDuration: "18–45 秒（强节奏对比 / 干货口播）",
      coreMetrics: "完播率 + 前 3 秒留存率",
      tip: "前 2 秒直接亮结果或反差画面，避免寒暄开场；每 6–8 秒安排一次画面切换或重点字幕卡。"
    },
    xiaohongshu: {
      label: "小红书",
      goldenDuration: "15–35 秒视频 / 4–7 页图文卡片",
      coreMetrics: "收藏率 + 首图点击率",
      tip: "标题与封面需直接交付「可抄作业/色号/模板」获得感，正文按短句分点便于快速扫读收藏。"
    },
    bilibili: {
      label: "B站",
      goldenDuration: "2–5 分钟（深度拆解 / 实测横评）",
      coreMetrics: "一键三连率 + 平均观看时长",
      tip: "前 10 秒交代实验结论与预算范围，中段用章节条拆解论据，结尾抛争议/讨论点拉高弹幕互动。"
    },
    weibo: {
      label: "微博",
      goldenDuration: "20–40 秒短视频 / 一图速查长图",
      coreMetrics: "转发率 + 评论共鸣",
      tip: "提炼 3 句能直接转发提醒朋友的记忆口诀，配合情绪共鸣话题更容易触发二次传播。"
    },
    unknown: {
      label: "待识别平台",
      goldenDuration: "20–45 秒（通用轻快节奏）",
      coreMetrics: "完播率 + 互动率",
      tip: "未自动识别出已知平台域名，已按通用短视频结构拆解；可补充标题与口播文案获得更精确分析。"
    }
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

  function extractTitleFromShareText(raw, url) {
    var s = String(raw || "").trim();
    if (!s) return "";
    // 优先取【...】中的标题
    var br = s.match(/【([^】]{2,80})】/);
    if (br) return br[1].trim();
    // 去掉 URL、口令前缀与 #标签 后保留核心描述
    var cleaned = s;
    if (url) cleaned = cleaned.replace(url, " ");
    cleaned = cleaned
      .replace(/^\d+(\.\d+)?\s*/, "")
      .replace(/复制打开抖音[，,、\s]*(看看)?/g, " ")
      .replace(/打开小红书[，,、\s]*(看看)?/g, " ")
      .replace(/#[^\s#@，。！？、；：]+/g, " ")
      .replace(/[|｜]?\s*https?:\/\/\S+/g, " ")
      .replace(/^[：:，,\s-]+|[：:，,\s-]+$/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (cleaned.length >= 4 && !/^v?\d+\.\d+/.test(cleaned)) {
      return cleaned.slice(0, 80);
    }
    return "";
  }

  function parseVideoLink(rawInput) {
    var text = String(rawInput || "").trim();
    var urlMatch = text.match(/https?:\/\/[^\s"'<>]+/i);
    var url = urlMatch ? urlMatch[0] : "";
    var platform = detectPlatformFromUrl(text);
    var workId = extractWorkId(text, platform);
    var extractedTags = extractTags(text);
    var extractedTitle = extractTitleFromShareText(text, url);

    var demoHit = DEMO_LINKS.find(function (d) {
      return text.indexOf(d.matchToken) >= 0 || text.indexOf(d.url) >= 0;
    }) || null;

    return {
      rawInput: text,
      url: url,
      platform: demoHit ? demoHit.platform : platform,
      workId: workId || (demoHit ? demoHit.workId : ""),
      extractedTitle: extractedTitle,
      extractedTags: extractedTags,
      demoHit: demoHit,
      isValidLink: Boolean(url || (demoHit && demoHit.url) || workId)
    };
  }

  function diagnoseHook(title, scriptText) {
    var combined = String(title || "") + " " + String(scriptText || "").slice(0, 60);
    if (/别再|其实|为啥|为什么|不要再|还在|坑|误区/.test(combined)) {
      return {
        type: "反常识 / 否定误区钩子",
        reason: "直接否定观众现有习惯，制造认知缺口拉高前 3 秒停留。",
        scoreHint: "高停留潜力"
      };
    }
    if (/对比|前\s*vs\s*后|前后|实测|横评|判若两人/.test(combined)) {
      return {
        type: "强画面对比钩子",
        reason: "视觉或结果反差明显，最适合前 2 秒直接左右分屏呈现。",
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
      reason: "直接点明主题，建议在开头 3 秒补一个「反差画面」或「具体数字」放大吸引力。",
      scoreHint: "可强化开头"
    };
  }

  function splitScriptBeats(scriptText) {
    var clean = String(scriptText || "").trim();
    if (!clean) return null;
    var sents = clean.split(/[。！？!?\n]+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length >= 2; });
    if (!sents.length) return null;
    return {
      opening: sents[0],
      middle: sents.length > 2 ? sents.slice(1, sents.length - 1).join("；") : (sents[1] || "围绕核心观点展开具体案例演示"),
      ending: sents.length >= 2 ? sents[sents.length - 1] : "收尾总结一句口诀并引导收藏或评论"
    };
  }

  function analyzeVideo(payload) {
    payload = payload || {};
    var parsed = parseVideoLink(payload.urlOrText || "");
    if (!parsed.rawInput) {
      return { ok: false, error: "请先粘贴一条视频链接、App 分享口令，或点击下方任意一条示例链接。" };
    }

    var pfInfo = PLATFORM_GUIDE[parsed.platform] || PLATFORM_GUIDE.unknown;
    var Strategy = global.SMW_StrategyEngine;
    var Store = global.SMW_Store;
    var worksPool = (Store && Store.getState().works) || ((global.SMW_SAMPLES && global.SMW_SAMPLES.works) || []);

    // 情况 A：命中内置脱敏示例链接 → 真实复用作品库与 SMW_StrategyEngine 完整拆解
    if (parsed.demoHit) {
      var matched = worksPool.find(function (w) { return w.workId === parsed.demoHit.workId; }) ||
        ((global.SMW_SAMPLES && global.SMW_SAMPLES.works) || []).find(function (w) { return w.workId === parsed.demoHit.workId; });
      if (matched && Strategy) {
        var peerWorks = worksPool.filter(function (w) { return w.accountName === matched.accountName; });
        var ess = Strategy.extractWorkEssence(matched, peerWorks);
        var scriptBeats = splitScriptBeats(payload.scriptText || parsed.demoHit.sampleScript);
        var hookInfo = diagnoseHook(matched.title, payload.scriptText || parsed.demoHit.sampleScript);
        return {
          ok: true,
          mode: "demo_matched",
          modeBadge: "脱敏示例完整数据",
          parsed: parsed,
          platformLabel: pfInfo.label,
          title: matched.title,
          accountName: matched.accountName,
          durationSec: matched.durationSec,
          tags: matched.tags || [],
          hookInfo: hookInfo,
          goldenDuration: ess.goldenDur,
          densityLabels: ess.densityLabels,
          formula: ess.formula.replace(ess.hookType, hookInfo.type),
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
          scriptBeats: scriptBeats,
          beatOutline: [
            "0-3s 开头钩子：" + (scriptBeats ? scriptBeats.opening : hookInfo.type),
            "中段干货展开：" + (scriptBeats ? scriptBeats.middle : "围绕核心主题给 1 组对比或 3 条清单"),
            "结尾互动转化：" + (scriptBeats ? scriptBeats.ending : "引导收藏截屏或评论讨论")
          ],
          platformTip: pfInfo.tip,
          matchedWorkId: matched.workId,
          boundaryNote: "当前命中内置演示样本，展示的是项目脱敏示例库的真实计算结果（零虚构实时抓取）。"
        };
      }
    }

    // 情况 B：外部真实链接 / 分享口令 → 诚实结构分析（绝不伪造后台播放/完播数）
    var finalTitle = String(payload.customTitle || "").trim() || parsed.extractedTitle || ("待补充标题（" + pfInfo.label + (parsed.workId ? " · " + parsed.workId : "") + "）");
    var scriptText = String(payload.scriptText || "").trim();
    var dur = Number(payload.durationSec) || 0;
    var hookInfo2 = diagnoseHook(finalTitle, scriptText);
    var scriptBeats2 = splitScriptBeats(scriptText);

    var mIn = payload.metrics || {};
    var likes = Math.max(0, Number(mIn.likes) || 0);
    var comments = Math.max(0, Number(mIn.comments) || 0);
    var collects = Math.max(0, Number(mIn.collects) || 0);
    var shares = Math.max(0, Number(mIn.shares) || 0);
    var totalI = likes + comments + collects + shares;
    var hasMetrics = totalI > 0;
    var ib = null;
    var densityLabels = [];
    if (hasMetrics) {
      var cPct = Number(((comments / totalI) * 100).toFixed(1));
      var colPct = Number(((collects / totalI) * 100).toFixed(1));
      var shPct = Number(((shares / totalI) * 100).toFixed(1));
      var lPct = Number(Math.max(0, 100 - cPct - colPct - shPct).toFixed(1));
      ib = { likePct: lPct, commentPct: cPct, collectPct: colPct, sharePct: shPct };
      if (colPct >= 28) densityLabels.push("高收藏干货密度");
      if (cPct >= 8) densityLabels.push("强评论争议/共鸣");
      if (shPct >= 15) densityLabels.push("强社交转发欲");
      if (!densityLabels.length) densityLabels.push("均衡互动结构");
    } else {
      densityLabels.push("纯结构拆解模式");
      if (finalTitle.length >= 12 && finalTitle.length <= 32) densityLabels.push("标题字数适中");
    }

    var goldenDurLabel = dur > 0
      ? (dur < 15 ? "<15s 超短快切" : dur <= 30 ? "15-30s 轻快黄金段" : dur <= 60 ? "30-60s 干货黄金段" : ">60s 深度拆解段")
      : pfInfo.goldenDuration;

    var mainTag = parsed.extractedTags[0] || "核心痛点";
    var ctaHint = hasMetrics && ib.collectPct >= ib.commentPct ? "清单截屏引导收藏" : "抛出具体问题引导评论";
    var formula = "【前 3 秒：" + hookInfo2.type + "】+【中段：" + goldenDurLabel + " · " + mainTag + "】+【结尾：" + ctaHint + "】";

    return {
      ok: true,
      mode: "live_link_parsed",
      modeBadge: hasMetrics ? "真实链接 + 补填互动实时算" : "真实链接结构即时解析",
      parsed: parsed,
      platformLabel: pfInfo.label,
      title: finalTitle,
      accountName: "外部导入链接",
      durationSec: dur,
      tags: parsed.extractedTags,
      hookInfo: hookInfo2,
      goldenDuration: goldenDurLabel,
      densityLabels: densityLabels,
      formula: formula,
      hasMetrics: hasMetrics,
      metrics: hasMetrics ? { likes: likes, comments: comments, collects: collects, shares: shares, totalInteract: totalI } : null,
      interactionBreakdown: ib,
      scriptBeats: scriptBeats2,
      beatOutline: [
        "0-3s 开头钩子：" + (scriptBeats2 ? scriptBeats2.opening : hookInfo2.type + "（" + hookInfo2.reason + "）"),
        "中段展开：" + (scriptBeats2 ? scriptBeats2.middle : "围绕「" + mainTag + "」给 1 组对比或 3 个具体步骤"),
        "结尾转化：" + (scriptBeats2 ? scriptBeats2.ending : ctaHint)
      ],
      platformTip: pfInfo.tip + "（重点关注指标：" + pfInfo.coreMetrics + "）",
      matchedWorkId: null,
      boundaryNote: "受浏览器 CORS（跨源资源共享）安全限制，纯前端无法直接抓取外部视频后台播放量与完播率，绝不编造虚假数值；如需自动回填，可展开补填公开互动数，或后续接入 WorkBuddy 离线采集 / 后端 API。"
    };
  }

  global.SMW_VideoAnalyzer = {
    DEMO_LINKS: DEMO_LINKS,
    parseVideoLink: parseVideoLink,
    analyzeVideo: analyzeVideo
  };
})(window);
