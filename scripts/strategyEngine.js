/* ==========================================================================
   M3 博主精华拆解 &「矩阵 vs 垂直」白盒战略判定引擎（scripts/strategyEngine.js）
   所有评分均采用纯确定性数学公式，返回精确的 numerator/denominator 依据，
   绝不交给大模型凭感觉乱猜。
   ========================================================================== */

(function (global) {
  "use strict";

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function mean(arr) {
    if (!arr.length) return 0;
    return arr.reduce(function (a, b) { return a + b; }, 0) / arr.length;
  }

  function median(arr) {
    if (!arr.length) return 0;
    var s = arr.slice().sort(function (a, b) { return a - b; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
  }

  function stdDev(arr) {
    if (arr.length <= 1) return 0;
    var avg = mean(arr);
    var variance = arr.reduce(function (sum, x) { return sum + Math.pow(x - avg, 2); }, 0) / arr.length;
    return Math.sqrt(variance);
  }

  function listCreators(works) {
    var map = {};
    (works || []).forEach(function (w) {
      var key = w.accountName || "@未知账号";
      if (!map[key]) {
        map[key] = {
          accountName: key,
          works: [],
          platforms: {},
          niche: w.niche || "综合",
          fansTotal: w.fansTotal || 0,
          totalWorks: w.totalWorks || 0
        };
      }
      map[key].works.push(w);
      map[key].platforms[w.platform] = (map[key].platforms[w.platform] || 0) + 1;
      if ((w.fansTotal || 0) > map[key].fansTotal) map[key].fansTotal = w.fansTotal;
      if ((w.totalWorks || 0) > map[key].totalWorks) map[key].totalWorks = w.totalWorks;
    });

    return Object.keys(map).map(function (k) {
      var c = map[k];
      var pfKeys = Object.keys(c.platforms).sort(function (a, b) { return c.platforms[b] - c.platforms[a]; });
      var comps = c.works.map(function (w) { return Number(w.completionRate) || 0; });
      var gains = c.works.map(function (w) { return Number(w.followerGain) || 0; });
      var totalViews = c.works.reduce(function (s, w) { return s + (Number(w.views) || 0); }, 0);
      var preEval = evaluateCreator(c.works);
      return {
        accountName: c.accountName,
        primaryPlatform: pfKeys[0] || "douyin",
        platformBreakdown: c.platforms,
        niche: c.niche,
        fansTotal: c.fansTotal,
        totalWorks: c.totalWorks,
        sampleCount: c.works.length,
        medianCompletion: Number(median(comps).toFixed(1)),
        avgFollowerGain: Math.round(mean(gains)),
        totalViews: totalViews,
        insufficient: Boolean(preEval.insufficient),
        verdict: preEval.insufficient ? "insufficient" : preEval.verdict,
        verdictBadge: preEval.insufficient ? "样本<3" : (preEval.badge || "混合过渡"),
        rank: preEval.insufficient ? "-" : (preEval.rank || "B"),
        works: c.works
      };
    }).sort(function (a, b) { return b.sampleCount - a.sampleCount || b.totalViews - a.totalViews; });
  }

  function evaluateCreator(creatorWorks) {
    var rules = (global.SMW_RULES && global.SMW_RULES.STRATEGY_RULES) || { minSampleCount: 3, diffThreshold: 8, playbooks: {}, dimensions: [] };
    var list = Array.isArray(creatorWorks) ? creatorWorks : [];
    var minN = rules.minSampleCount || 3;

    if (list.length < minN) {
      return {
        insufficient: true,
        sampleCount: list.length,
        minSampleCount: minN,
        message: "当前博主样本仅 " + list.length + " 条（低于最低判定阈值 " + minN + " 条），仅提供单条作品拆解，不强行输出模式结论。",
        works: list
      };
    }

    var totalViews = list.reduce(function (s, w) { return s + (Number(w.views) || 0); }, 0) || 1;
    var totalLikes = list.reduce(function (s, w) { return s + (Number(w.likes) || 0); }, 0);
    var totalComments = list.reduce(function (s, w) { return s + (Number(w.comments) || 0); }, 0);
    var totalCollects = list.reduce(function (s, w) { return s + (Number(w.collects) || 0); }, 0);
    var totalShares = list.reduce(function (s, w) { return s + (Number(w.shares) || 0); }, 0);
    var totalGains = list.reduce(function (s, w) { return s + (Number(w.followerGain) || 0); }, 0);
    var totalInteract = totalLikes + totalComments + totalCollects + totalShares;

    var comps = list.map(function (w) { return Number(w.completionRate) || 0; });
    var viewsArr = list.map(function (w) { return Number(w.views) || 0; });
    var durs = list.map(function (w) { return Number(w.durationSec) || 0; });

    var compMed = median(comps);
    var compStd = stdDev(comps);
    var viewAvg = mean(viewsArr) || 1;
    var viewCv = stdDev(viewsArr) / viewAvg; // 变异系数

    // 标签复用率：出现 >=2 次的标签占总标签频次的比例
    var tagFreq = {};
    var totalTagHits = 0;
    list.forEach(function (w) {
      (w.tags || []).forEach(function (t) {
        tagFreq[t] = (tagFreq[t] || 0) + 1;
        totalTagHits += 1;
      });
    });
    var repeatedHits = 0;
    Object.keys(tagFreq).forEach(function (t) {
      if (tagFreq[t] >= 2) repeatedHits += tagFreq[t];
    });
    var tagReuseRate = totalTagHits > 0 ? repeatedHits / totalTagHits : 0;

    // 1. 个人 IP 依赖度：评论占比 + 千播涨粉 + 口播偏长系数
    var commentShare = totalInteract > 0 ? totalComments / totalInteract : 0;
    var gainPer1k = (totalGains / totalViews) * 1000;
    var avgDur = mean(durs);
    var ipRaw = (commentShare * 100) * 3.8 + Math.min(gainPer1k, 16) * 2.6 + (avgDur >= 35 ? 18 : avgDur >= 25 ? 8 : 0);
    var ipDependency = Math.round(clamp(ipRaw, 18, 96));

    // 2. 爆款可复制性：播放变异系数越小越稳可复制 + 标签复用率 + 短模板加分
    var stabilityFactor = clamp(1 - viewCv, 0, 1);
    var shortTemplateBonus = avgDur <= 28 ? 22 : avgDur <= 40 ? 8 : 0;
    var repRaw = stabilityFactor * 48 + tagReuseRate * 34 + shortTemplateBonus;
    var replicability = Math.round(clamp(repRaw, 20, 96));

    // 3. 完播稳定性与泛化空间：完播中位数 + 波动惩罚
    var compStabRaw = compMed * 1.9 + clamp(24 - compStd * 3.2, 0, 24);
    var completionStability = Math.round(clamp(compStabRaw, 20, 96));

    // 4. 单条涨粉转化率：每千播放涨粉映射
    var growthRaw = clamp(gainPer1k * 6.8 + 14, 15, 96);
    var growthConversion = Math.round(growthRaw);

    // 5. 变现路径匹配度：收藏+转发意向率
    var intentRate = ((totalCollects + totalShares) / totalViews) * 100;
    var monRaw = clamp(intentRate * 11 + (avgDur >= 30 ? 22 : 12), 20, 96);
    var monetizationFit = Math.round(monRaw);

    var dimensions = [
      {
        key: "ipDependency",
        label: "个人 IP 依赖度",
        score: ipDependency,
        formula: "评论占比×3.8 + min(千播涨粉,16)×2.6 + 时长聚焦加分",
        rawText: "评论占总互动 " + (commentShare * 100).toFixed(1) + "% · 千播涨粉 " + gainPer1k.toFixed(1) + " · 均时长 " + avgDur.toFixed(0) + "s"
      },
      {
        key: "replicability",
        label: "爆款可复制性",
        score: replicability,
        formula: "(1 - 播放变异系数)×48 + 标签复用率×34 + 轻模板加分",
        rawText: "播放变异系数 " + viewCv.toFixed(2) + " · 标签复用率 " + (tagReuseRate * 100).toFixed(0) + "% · 均时长 " + avgDur.toFixed(0) + "s"
      },
      {
        key: "completionStability",
        label: "完播稳定性与泛化空间",
        score: completionStability,
        formula: "完播中位数×1.9 + max(0, 24 - 标准差×3.2)",
        rawText: "完播中位数 " + compMed.toFixed(1) + "% · 标准差 " + compStd.toFixed(1) + "%"
      },
      {
        key: "growthConversion",
        label: "单条涨粉转化率",
        score: growthConversion,
        formula: "千播涨粉 × 6.8 + 基准 14（上限 96）",
        rawText: "总涨粉 " + totalGains + " / 总播放 " + totalViews + " = 千播 " + gainPer1k.toFixed(1) + " 人"
      },
      {
        key: "monetizationFit",
        label: "变现路径匹配度",
        score: monetizationFit,
        formula: "((收藏+转发)/播放×100)×11 + 深度时长加分",
        rawText: "收藏+转发率 " + intentRate.toFixed(2) + "% · 垂类集中于 " + (list[0].niche || "综合")
      }
    ];

    // 垂直 vs 矩阵 确定性对比分
    var verticalScore = Number((ipDependency * 0.42 + growthConversion * 0.35 + monetizationFit * 0.23).toFixed(1));
    var matrixScore = Number((replicability * 0.50 + completionStability * 0.35 + (100 - ipDependency) * 0.15).toFixed(1));
    var diff = Number((verticalScore - matrixScore).toFixed(1));
    var threshold = rules.diffThreshold || 8;

    var verdict = "hybrid";
    if (diff >= threshold) verdict = "vertical";
    else if (diff <= -threshold) verdict = "matrix";

    var pb = (rules.playbooks && rules.playbooks[verdict]) || {
      title: "建议：混合过渡型", badge: "混合过渡", rank: "B", summary: "", checklist: []
    };

    return {
      insufficient: false,
      sampleCount: list.length,
      accountName: list[0].accountName,
      niche: list[0].niche,
      dimensions: dimensions,
      verticalScore: verticalScore,
      matrixScore: matrixScore,
      diff: diff,
      threshold: threshold,
      verdict: verdict,
      verdictLabel: pb.title,
      badge: pb.badge,
      rank: pb.rank,
      summary: pb.summary,
      playbookChecklist: pb.checklist,
      stats: {
        totalViews: totalViews,
        totalGains: totalGains,
        medianCompletion: Number(compMed.toFixed(1)),
        gainPer1k: Number(gainPer1k.toFixed(1)),
        avgDuration: Math.round(avgDur),
        commentSharePct: Number((commentShare * 100).toFixed(1))
      }
    };
  }

  function extractWorkEssence(work, peerWorks) {
    if (!work) return null;
    var title = String(work.title || "");
    var hookType = "痛点直击型";
    if (/别再|其实|为啥|为什么|震惊/.test(title)) hookType = "反常识 / 否定误区钩子";
    else if (/对比|前 vs 后|前后|实测|横评/.test(title)) hookType = "强画面对比钩子";
    else if (/\d+\s*(个|条|步|招|样|套)/.test(title)) hookType = "数字清单承诺钩子";
    else if (/翻车|救命|慌|崩溃|入职/.test(title)) hookType = "故事冲突 / 痛点共鸣钩子";

    var dur = Number(work.durationSec) || 0;
    var goldenDur = dur < 15 ? "<15s 超短快切" : dur <= 30 ? "15-30s 轻快黄金段" : dur <= 60 ? "30-60s 干货黄金段" : ">60s 深度拆解段";

    var totalI = (work.likes || 0) + (work.comments || 0) + (work.collects || 0) + (work.shares || 0);
    var denom = totalI || 1;
    var commentPct = Number((((work.comments || 0) / denom) * 100).toFixed(1));
    var collectPct = Number((((work.collects || 0) / denom) * 100).toFixed(1));
    var sharePct = Number((((work.shares || 0) / denom) * 100).toFixed(1));
    var likePct = Number(Math.max(0, 100 - commentPct - collectPct - sharePct).toFixed(1));

    var peerMedComp = peerWorks && peerWorks.length ? median(peerWorks.map(function (w) { return Number(w.completionRate) || 0; })) : 0;
    var densityLabels = [];
    if ((work.retention3s || 0) >= 70) densityLabels.push("高前3秒钩子");
    if (collectPct >= 28) densityLabels.push("高收藏干货密度");
    if (commentPct >= 8) densityLabels.push("强评论争议/共鸣");
    if (sharePct >= 15) densityLabels.push("强社交转发欲");
    if (!densityLabels.length) densityLabels.push("均衡流畅型");

    var formula = "【前 3 秒：" + hookType + "】+【中段：" + goldenDur + " · " + (work.tags && work.tags[0] ? work.tags[0] : "核心干货") + "】+【结尾：" + (collectPct >= commentPct ? "清单截屏引导收藏" : "抛问题引导评论互动") + "】";

    return {
      work: work,
      hookType: hookType,
      goldenDur: goldenDur,
      densityLabels: densityLabels,
      interactionBreakdown: {
        likePct: likePct,
        commentPct: commentPct,
        collectPct: collectPct,
        sharePct: sharePct
      },
      vsMedianDelta: Number(((Number(work.completionRate) || 0) - peerMedComp).toFixed(1)),
      formula: formula
    };
  }

  function buildCreatorKnowledgeCard(report, creator) {
    if (!report || report.insufficient) return null;
    var acct = report.accountName || (creator && creator.accountName) || "@未命名账号";
    var badge = report.badge || "混合过渡";
    var niche = report.niche || (creator && creator.niche) || "综合";
    var dims = Array.isArray(report.dimensions) ? report.dimensions : [];
    var sortedByScore = dims.slice().sort(function (a, b) { return (a.score || 0) - (b.score || 0); });
    var lowest = sortedByScore[0];
    var dimSummary = dims.map(function (d) { return d.label + " " + d.score + "分"; }).join(" · ");
    var actionItems = (report.playbookChecklist || []).map(function (item) {
      return { text: String(item || "").trim(), done: false };
    }).filter(function (a) { return Boolean(a.text); });

    return {
      title: acct + " · " + badge + "模式打法卡",
      category: "账号诊断 / " + badge,
      principle:
        "经五维白盒确定性评分（垂直倾向 " + report.verticalScore + " vs 矩阵倾向 " + report.matrixScore +
        "，差值 " + report.diff + "，阈值 ±" + report.threshold + "），建议采用「" + badge + "」模式。" +
        (report.summary || ""),
      framework:
        "样本 " + report.sampleCount + " 条（中位完播 " + (report.stats ? report.stats.medianCompletion : "-") +
        "% · 千播涨粉 " + (report.stats ? report.stats.gainPer1k : "-") + " 人）。" +
        (dimSummary ? "五维得分：" + dimSummary + "。" : ""),
      pitfall: lowest
        ? ("当前短板维度为「" + lowest.label + "」（" + lowest.score + " 分，" + lowest.rawText + "）；复用该账号模式时切忌忽视此项短板而盲目放量。")
        : "复刻账号模式前请先补齐至少 3 条以上同平台样本并做人工复核。",
      actionItems: actionItems,
      tags: [badge, niche, "五维白盒诊断"].filter(Boolean),
      sourceTitle: acct + "（M3 五维白盒诊断）",
      sourceAuthor: acct,
      sourceUrl: "",
      origin: "user"
    };
  }

  global.SMW_StrategyEngine = {
    listCreators: listCreators,
    evaluateCreator: evaluateCreator,
    extractWorkEssence: extractWorkEssence,
    buildCreatorKnowledgeCard: buildCreatorKnowledgeCard
  };
})(window);
