/* ==========================================================================
   M4 多平台复盘看板确定性聚合引擎（scripts/analyticsEngine.js）
   特性：
   - 支持平台 / 时间范围 / 时长段 / 剔除极端爆款 口径开关
   - 所有 KPI 均附精确可展示计算公式
   - 平台自适应核心指标：抖音完播 / B站三连 / 小红书收藏 / 微博转发
   ========================================================================== */

(function (global) {
  "use strict";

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

  function filterWorks(allWorks, opts) {
    opts = opts || {};
    var pf = opts.platform || "all";
    var timeRange = opts.timeRange || "all";
    var durBucket = opts.durationBucket || "all";
    var buckets = (global.SMW_RULES && global.SMW_RULES.DURATION_BUCKETS) || [];

    // 取数据集最大日期作为基准“当前时间”，保证演示快照时间过滤稳定有效
    var maxTs = 0;
    (allWorks || []).forEach(function (w) {
      var ts = Date.parse(String(w.publishedAt || "").replace(" ", "T"));
      if (!isNaN(ts) && ts > maxTs) maxTs = ts;
    });
    if (!maxTs) maxTs = Date.now();

    return (allWorks || []).filter(function (w) {
      if (pf !== "all" && w.platform !== pf) return false;

      if (timeRange !== "all") {
        var days = timeRange === "7d" ? 7 : timeRange === "14d" ? 14 : 30;
        var ts = Date.parse(String(w.publishedAt || "").replace(" ", "T"));
        if (!isNaN(ts) && (maxTs - ts) > days * 86400000) return false;
      }

      if (durBucket !== "all") {
        var bObj = buckets.find(function (b) { return b.id === durBucket; });
        var d = Number(w.durationSec) || 0;
        if (bObj && (d < bObj.min || d > bObj.max)) return false;
      }
      return true;
    });
  }

  function computePlatformMetric(w, pfMode) {
    var views = Number(w.views) || 1;
    if (pfMode === "bilibili") {
      // B站三连率近似指标：(点赞+收藏+转发)/播放量（因单表无独立投币列，明确标注公式口径）
      return {
        label: "互动三连代理率",
        formula: "(点赞+收藏+转发) ÷ 播放量 × 100%",
        value: Number((((w.likes || 0) + (w.collects || 0) + (w.shares || 0)) / views * 100).toFixed(2))
      };
    }
    if (pfMode === "xiaohongshu") {
      return {
        label: "收藏率",
        formula: "收藏数 ÷ 播放量 × 100%",
        value: Number((((w.collects || 0) / views) * 100).toFixed(2))
      };
    }
    if (pfMode === "weibo") {
      return {
        label: "转发率",
        formula: "转发数 ÷ 播放量 × 100%",
        value: Number((((w.shares || 0) / views) * 100).toFixed(2))
      };
    }
    return {
      label: "完播率",
      formula: "完播率原始字段",
      value: Number((Number(w.completionRate) || 0).toFixed(2))
    };
  }

  function computeDashboard(allWorks, opts) {
    opts = opts || {};
    var rules = global.SMW_RULES || {};
    var filtered = filterWorks(allWorks, opts);
    var excludedWorks = [];
    var working = filtered.slice();

    // 极端爆款剔除口径开关：剔除播放量最高的且超过中位数 2.5 倍的作品（按 platform|workId 精确匹配防跨平台误删）
    var minSamples = rules.OUTLIER_MIN_SAMPLES || 4;
    var mult = rules.OUTLIER_MULTIPLIER || 2.5;
    var beforeTotalViews = working.reduce(function (s, w) { return s + (Number(w.views) || 0); }, 0);
    var beforeAvgComp = Number(mean(working.map(function (w) { return Number(w.completionRate) || 0; })).toFixed(1));
    var beforeMedComp = Number(median(working.map(function (w) { return Number(w.completionRate) || 0; })).toFixed(1));
    var medV = median(working.map(function (w) { return Number(w.views) || 0; }));
    var outlierRequested = Boolean(opts.excludeOutliers);
    var outlierReason = "";

    if (outlierRequested) {
      if (working.length < minSamples) {
        outlierReason = "当前样本仅 " + working.length + " 条（低于最低剔除门槛 " + minSamples + " 条），已保留全部样本。";
      } else {
        var sortedByView = working.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
        var top = sortedByView[0];
        if (top && medV > 0 && (Number(top.views) || 0) > medV * mult) {
          var topPk = top.platform + "|" + top.workId;
          excludedWorks.push(top);
          working = working.filter(function (w) { return (w.platform + "|" + w.workId) !== topPk; });
        } else {
          outlierReason = "当前样本中未检测到超过中位数 " + mult + " 倍（阈值 " + Math.round(medV * mult).toLocaleString() + " 播放）的极端爆款，基准线保持不变。";
        }
      }
    }

    var n = working.length;
    var comps = working.map(function (w) { return Number(w.completionRate) || 0; });
    var rets = working.map(function (w) { return Number(w.retention3s) || 0; });
    var totalViews = working.reduce(function (s, w) { return s + (Number(w.views) || 0); }, 0);
    var totalGains = working.reduce(function (s, w) { return s + (Number(w.followerGain) || 0); }, 0);
    var totalInteract = working.reduce(function (s, w) {
      return s + (Number(w.likes) || 0) + (Number(w.comments) || 0) + (Number(w.collects) || 0) + (Number(w.shares) || 0);
    }, 0);

    var avgComp = Number(mean(comps).toFixed(1));
    var medComp = Number(median(comps).toFixed(1));
    var avgRet = Number(mean(rets).toFixed(1));
    var interactRate = totalViews > 0 ? Number(((totalInteract / totalViews) * 100).toFixed(2)) : 0;
    var gainPerWork = n > 0 ? Math.round(totalGains / n) : 0;
    var gainPer1k = totalViews > 0 ? Number(((totalGains / totalViews) * 1000).toFixed(2)) : 0;

    var kpis = [
      {
        id: "completion",
        label: "平均 / 中位完播率",
        value: avgComp.toFixed(1) + "%",
        sub: "中位数 " + medComp.toFixed(1) + "%",
        formula: "平均 = ∑完播率 ÷ 样本数；中位 = 排序后中间值",
        highlight: true
      },
      {
        id: "retention3s",
        label: "前 3 秒留存率",
        value: avgRet.toFixed(1) + "%",
        sub: "开头钩子健康度",
        formula: "∑前3秒留存率 ÷ 样本数（" + n + " 条）"
      },
      {
        id: "views",
        label: "总播放量",
        value: totalViews >= 10000 ? (totalViews / 10000).toFixed(1) + "万" : String(totalViews),
        sub: "样本 " + n + " 条" + (excludedWorks.length ? "（已剔 " + excludedWorks.length + " 爆款）" : ""),
        formula: "∑有效筛选作品的播放量"
      },
      {
        id: "interact",
        label: "综合互动率",
        value: interactRate.toFixed(2) + "%",
        sub: "赞评藏转合计 " + (totalInteract >= 10000 ? (totalInteract / 10000).toFixed(1) + "万" : totalInteract),
        formula: "(点赞 + 评论 + 收藏 + 转发) ÷ 总播放量 × 100%"
      },
      {
        id: "growth",
        label: "总涨粉 / 千播涨粉",
        value: totalGains >= 10000 ? (totalGains / 10000).toFixed(2) + "万" : String(totalGains),
        sub: "单条均涨 " + gainPerWork + " · 千播 " + gainPer1k,
        formula: "千播涨粉率 = 总涨粉 ÷ 总播放量 × 1000"
      }
    ];

    /* 图 1：时长 vs 完播率曲线（高亮黄金秒数区间） */
    var bucketDefs = rules.DURATION_BUCKETS || [];
    var durationCurve = bucketDefs.map(function (b) {
      var hits = working.filter(function (w) {
        var d = Number(w.durationSec) || 0;
        return d >= b.min && d <= b.max;
      });
      return {
        id: b.id,
        label: b.label,
        count: hits.length,
        avgCompletion: hits.length ? Number(mean(hits.map(function (h) { return Number(h.completionRate) || 0; })).toFixed(1)) : 0,
        avgViews: hits.length ? Math.round(mean(hits.map(function (h) { return Number(h.views) || 0; }))) : 0
      };
    });
    var bestBucket = durationCurve.slice().filter(function (x) { return x.count > 0; }).sort(function (a, b) {
      return b.avgCompletion - a.avgCompletion;
    })[0];
    if (bestBucket) bestBucket.isGolden = true;

    /* 图 2：完播率 × 涨粉率（千播）四象限散点图 */
    var midX = medComp || 0;
    var ratesY = working.map(function (w) {
      return (Number(w.views) || 0) > 0 ? ((Number(w.followerGain) || 0) / Number(w.views)) * 1000 : 0;
    });
    var midY = Number(median(ratesY).toFixed(2));
    var quadrantCounts = { all: n, high_high: 0, low_high: 0, high_low: 0, low_low: 0 };
    var quadrantByPk = {};
    var quadrantPoints = working.map(function (w) {
      var x = Number(w.completionRate) || 0;
      var y = (Number(w.views) || 0) > 0 ? Number((((Number(w.followerGain) || 0) / Number(w.views)) * 1000).toFixed(2)) : 0;
      var q = "low_low";
      if (x >= midX && y >= midY) q = "high_high";
      else if (x >= midX && y < midY) q = "high_low";
      else if (x < midX && y >= midY) q = "low_high";
      quadrantCounts[q] = (quadrantCounts[q] || 0) + 1;
      quadrantByPk[w.platform + "|" + w.workId] = q;
      return {
        workId: w.workId,
        title: w.title,
        accountName: w.accountName,
        platform: w.platform,
        x: x,
        y: y,
        views: w.views,
        quadrant: q
      };
    });

    var tableRowsWithQ = working.map(function (w) {
      return Object.assign({}, w, { _quadrant: quadrantByPk[w.platform + "|" + w.workId] || "low_low" });
    });

    var excludedViews = excludedWorks.reduce(function (s, w) { return s + (Number(w.views) || 0); }, 0);
    var outlierMeta = {
      requested: outlierRequested,
      applied: excludedWorks.length > 0,
      reason: outlierReason,
      thresholdViews: Math.round(medV * mult),
      multiplier: mult,
      minSamples: minSamples,
      beforeTotalViews: beforeTotalViews,
      afterTotalViews: totalViews,
      beforeAvgComp: beforeAvgComp,
      afterAvgComp: avgComp,
      beforeMedComp: beforeMedComp,
      afterMedComp: medComp,
      excludedSharePct: beforeTotalViews > 0 ? Number(((excludedViews / beforeTotalViews) * 100).toFixed(1)) : 0
    };

    /* 图 3：发布时段表现热力图（星期一~日 × 4 时段） */
    var daysLabels = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
    var slots = rules.HEATMAP_SLOTS || [];
    var grid = {};
    working.forEach(function (w) {
      var dt = new Date(String(w.publishedAt || "").replace(" ", "T"));
      if (isNaN(dt.getTime())) return;
      var dayIdx = (dt.getDay() + 6) % 7; // 周一为 0
      var hour = dt.getHours();
      var slotIdx = 2; // 默认晚
      for (var s = 0; s < slots.length; s++) {
        if (hour >= slots[s].start && hour < slots[s].end) {
          slotIdx = s;
          break;
        }
        if (hour < slots[0].start) slotIdx = 0;
      }
      var key = dayIdx + "-" + slotIdx;
      if (!grid[key]) grid[key] = { sumComp: 0, sumViews: 0, count: 0 };
      grid[key].sumComp += Number(w.completionRate) || 0;
      grid[key].sumViews += Number(w.views) || 0;
      grid[key].count += 1;
    });

    var heatmapCells = [];
    var maxCellComp = 0;
    var topCellKey = "";
    for (var dIdx = 0; dIdx < 7; dIdx++) {
      for (var sIdx = 0; sIdx < slots.length; sIdx++) {
        var ck = dIdx + "-" + sIdx;
        var g = grid[ck];
        var avgC = g && g.count ? Number((g.sumComp / g.count).toFixed(1)) : 0;
        var avgV = g && g.count ? Math.round(g.sumViews / g.count) : 0;
        if (avgC > maxCellComp) {
          maxCellComp = avgC;
          topCellKey = ck;
        }
        heatmapCells.push({
          key: ck,
          dayIdx: dIdx,
          dayLabel: daysLabels[dIdx],
          slotIdx: sIdx,
          slotLabel: slots[sIdx].label,
          count: g ? g.count : 0,
          avgCompletion: avgC,
          avgViews: avgV
        });
      }
    }
    heatmapCells.forEach(function (c) { c.isTop = Boolean(topCellKey && c.key === topCellKey); });

    /* 图 4：平台 / 内容形式自适应横向对比条 */
    var pfMode = opts.platform || "all";
    var compareItems = [];
    var compareTitle = "";
    var compareMetricLabel = "";
    var compareFormula = "";

    if (pfMode === "all") {
      compareTitle = "各平台核心表现对比（完播率 %）";
      compareMetricLabel = "完播率";
      compareFormula = "按平台分组求平均完播率";
      var pfList = ["douyin", "xiaohongshu", "bilibili", "weibo"];
      var pfNameMap = { douyin: "抖音 ★", xiaohongshu: "小红书", bilibili: "B站", weibo: "微博" };
      pfList.forEach(function (pId) {
        var sub = working.filter(function (w) { return w.platform === pId; });
        if (!sub.length) return;
        var val = Number(mean(sub.map(function (x) { return Number(x.completionRate) || 0; })).toFixed(1));
        compareItems.push({ label: pfNameMap[pId], count: sub.length, value: val, unit: "%" });
      });
    } else {
      var probe = computePlatformMetric({ views: 100, likes: 0, collects: 0, shares: 0, completionRate: 0 }, pfMode);
      compareMetricLabel = probe.label;
      compareFormula = probe.formula;
      compareTitle = "内容标签横向对比（" + compareMetricLabel + "）";
      var tagMap = {};
      working.forEach(function (w) {
        var t = (w.tags && w.tags[0]) || w.niche || "综合";
        if (!tagMap[t]) tagMap[t] = [];
        tagMap[t].push(computePlatformMetric(w, pfMode).value);
      });
      compareItems = Object.keys(tagMap).map(function (t) {
        return {
          label: t,
          count: tagMap[t].length,
          value: Number(mean(tagMap[t]).toFixed(2)),
          unit: "%"
        };
      }).sort(function (a, b) { return b.value - a.value; }).slice(0, 6);
    }

    return {
      totalFiltered: filtered.length,
      usedCount: n,
      excludedWorks: excludedWorks,
      outlierMeta: outlierMeta,
      kpis: kpis,
      durationCurve: durationCurve,
      goldenBucket: bestBucket || null,
      quadrantCounts: quadrantCounts,
      quadrant: {
        points: quadrantPoints,
        midX: midX,
        midY: midY
      },
      heatmap: {
        daysLabels: daysLabels,
        slots: slots,
        cells: heatmapCells,
        maxCompletion: maxCellComp,
        topCell: heatmapCells.find(function (c) { return c.isTop; }) || null
      },
      compare: {
        title: compareTitle,
        metricLabel: compareMetricLabel,
        formula: compareFormula,
        items: compareItems
      },
      tableRows: tableRowsWithQ
    };
  }

  function summarizeAttributions(works, attributions) {
    var list = Array.isArray(works) ? works : [];
    var attrMap = attributions && typeof attributions === "object" ? attributions : {};
    var taggedCount = 0;
    var tagFreq = {};
    list.forEach(function (w) {
      var tags = Array.isArray(attrMap[w.workId]) ? attrMap[w.workId].filter(Boolean) : [];
      if (tags.length) {
        taggedCount += 1;
        tags.forEach(function (t) {
          tagFreq[t] = (tagFreq[t] || 0) + 1;
        });
      }
    });
    var topTags = Object.keys(tagFreq).map(function (t) {
      return { tag: t, count: tagFreq[t] };
    }).sort(function (a, b) { return b.count - a.count; }).slice(0, 6);
    var totalCount = list.length;
    return {
      taggedCount: taggedCount,
      totalCount: totalCount,
      coveragePct: totalCount > 0 ? Math.round((taggedCount / totalCount) * 100) : 0,
      topTags: topTags
    };
  }

  function buildReviewReportMarkdown(dash, attributions, opts) {
    opts = opts || {};
    var pfName = opts.platformLabel || "全部平台";
    var timeName = opts.timeLabel || "全部时间";
    var durName = opts.durationLabel || "全部时长";
    var rows = (dash && dash.tableRows) || [];
    var qc = (dash && dash.quadrantCounts) || { high_high: 0, low_high: 0, high_low: 0, low_low: 0 };
    var om = (dash && dash.outlierMeta) || {};
    var attrSum = summarizeAttributions(rows, attributions);

    var lines = [];
    lines.push("# 多平台内容复盘报告（" + pfName + "）");
    lines.push("");
    lines.push("- **筛选口径**：" + pfName + " · " + timeName + " · " + durName + "（有效样本 " + ((dash && dash.usedCount) || 0) + " 条）");
    lines.push("- **极端爆款剔除**：" + (om.applied
      ? ("已剔除 " + dash.excludedWorks.length + " 条（总播放 " + om.beforeTotalViews.toLocaleString() + " → " + om.afterTotalViews.toLocaleString() + "，均完播 " + om.beforeAvgComp + "% → " + om.afterAvgComp + "%）")
      : (om.requested ? ("已开启但未命中剔除：" + om.reason) : "未开启（保留全部样本）")));
    lines.push("- **归因打标进度**：已打标 " + attrSum.taggedCount + " / " + attrSum.totalCount + " 条（" + attrSum.coveragePct + "%）");
    lines.push("");
    lines.push("## 一、核心指标 KPI");
    ((dash && dash.kpis) || []).forEach(function (k) {
      lines.push("- **" + k.label + "**：" + k.value + "（" + k.sub + "）");
    });
    lines.push("");
    lines.push("## 二、关键规律结论");
    if (dash && dash.goldenBucket) {
      lines.push("- **黄金时长段**：`" + dash.goldenBucket.label + "`（平均完播率 " + dash.goldenBucket.avgCompletion + "%，样本 " + dash.goldenBucket.count + " 条）");
    }
    if (dash && dash.heatmap && dash.heatmap.topCell && dash.heatmap.topCell.count > 0) {
      var tc = dash.heatmap.topCell;
      lines.push("- **最优发布时段**：`" + tc.dayLabel + " · " + tc.slotLabel + "`（平均完播率 " + tc.avgCompletion + "%）");
    }
    lines.push("- **四象限分布**：核心复用 " + qc.high_high + " 条 · 优开头 " + qc.low_high + " 条 · 补引导 " + qc.high_low + " 条 · 双低淘汰 " + qc.low_low + " 条");
    if (attrSum.topTags.length) {
      lines.push("- **高频归因标签**：" + attrSum.topTags.map(function (t) { return "#" + t.tag + "(" + t.count + ")"; }).join("、"));
    }
    var lowLow = rows.filter(function (r) { return r._quadrant === "low_low"; }).slice(0, 5);
    if (lowLow.length) {
      lines.push("");
      lines.push("## 三、双低待优化 / 淘汰清单（Top " + lowLow.length + "）");
      lowLow.forEach(function (w) {
        lines.push("- [" + w.workId + "] " + w.title + "（完播 " + w.completionRate + "% · 播放 " + Number(w.views || 0).toLocaleString() + "）");
      });
    }
    return lines.join("\n");
  }

  function buildReviewKnowledgeCard(dash, attributions, opts) {
    opts = opts || {};
    if (!dash || !dash.usedCount) return null;
    var pfName = opts.platformLabel || "全部平台";
    var timeName = opts.timeLabel || "全部时间";
    var qc = dash.quadrantCounts || { high_high: 0, low_high: 0, high_low: 0, low_low: 0 };
    var om = dash.outlierMeta || {};
    var attrSum = summarizeAttributions(dash.tableRows || [], attributions);
    var goldDur = dash.goldenBucket ? (dash.goldenBucket.label + "（均完播 " + dash.goldenBucket.avgCompletion + "%）") : "暂无足够样本";
    var topSlot = (dash.heatmap && dash.heatmap.topCell && dash.heatmap.topCell.count > 0)
      ? (dash.heatmap.topCell.dayLabel + " " + dash.heatmap.topCell.slotLabel + "（均完播 " + dash.heatmap.topCell.avgCompletion + "%）")
      : "暂无足够样本";

    return {
      title: pfName + " · 周期复盘洞察卡（" + timeName + "）",
      category: "多平台复盘 / 数据洞察",
      principle:
        "基于 " + dash.usedCount + " 条有效样本" + (om.applied ? "（已剔除极端爆款校正基准）" : "") +
        "，当前最优黄金时长段为「" + goldDur + "」，最优发布窗口为「" + topSlot + "」。",
      framework:
        "四象限分布：核心复用 " + qc.high_high + " 条 / 优开头 " + qc.low_high +
        " 条 / 补引导 " + qc.high_low + " 条 / 双低淘汰 " + qc.low_low + " 条。" +
        (attrSum.topTags.length ? "高频归因：" + attrSum.topTags.map(function (t) { return "#" + t.tag; }).join(" ") : "待补充单篇归因标签。"),
      pitfall:
        qc.low_low > 0
          ? ("当前有 " + qc.low_low + " 条作品落入「双低淘汰」象限，切忌继续沿用同款开头与时长结构；先复盘前 3 秒钩子与节奏。")
          : "复盘时警惕被单条偶然爆款拉高平均值，建议常备「剔除极端爆款」开关交叉核验。",
      actionItems: [
        { text: "下周至少 2 条新选题优先卡在黄金时长段（" + (dash.goldenBucket ? dash.goldenBucket.label : "核心段") + "）发布", done: false },
        { text: "从「核心复用」象限挑 1 条高完播高涨粉作品送入 M5 仿写变体", done: false },
        { text: "检查「双低淘汰」与未打标作品，补齐单篇复盘归因标签（当前覆盖 " + attrSum.coveragePct + "%）", done: false }
      ],
      tags: [pfName, "复盘洞察", "四象限", "黄金时段"].filter(Boolean),
      sourceTitle: pfName + " M4 多平台复盘看板（" + timeName + "）",
      sourceAuthor: "SMW 数据复盘引擎",
      sourceUrl: "",
      origin: "user"
    };
  }

  global.SMW_AnalyticsEngine = {
    filterWorks: filterWorks,
    computePlatformMetric: computePlatformMetric,
    computeDashboard: computeDashboard,
    summarizeAttributions: summarizeAttributions,
    buildReviewReportMarkdown: buildReviewReportMarkdown,
    buildReviewKnowledgeCard: buildReviewKnowledgeCard
  };
})(window);
