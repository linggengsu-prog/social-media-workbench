/* ==========================================================================
   M5 完播+热度发散选题引擎、受众锚点塑形与 4 类本地导出（scripts/topicEngine.js）
   特性：
   - 权重归一化防除零
   - 无约束 5 角度离线发散模板
   - 周度排期表 CSV 强制前置 UTF-8 BOM（\uFEFF）防止 Excel 中文乱码
   ========================================================================== */

(function (global) {
  "use strict";

  var WEIGHT_PRESETS = [
    { id: "balanced", label: "默认均衡", desc: "40 / 35 / 15 / 10", weights: { completion: 40, heat: 35, growth: 15, efficiency: 10 } },
    { id: "trend", label: "追热点爆发", desc: "20 / 60 / 10 / 10", weights: { completion: 20, heat: 60, growth: 10, efficiency: 10 } },
    { id: "growth", label: "稳完播涨粉", desc: "50 / 15 / 25 / 10", weights: { completion: 50, heat: 15, growth: 25, efficiency: 10 } },
    { id: "fast", label: "轻量高产", desc: "25 / 25 / 10 / 40", weights: { completion: 25, heat: 25, growth: 10, efficiency: 40 } }
  ];

  function normalizeWeights(raw) {
    raw = raw || {};
    var c = Math.max(0, Number(raw.completion) || 0);
    var h = Math.max(0, Number(raw.heat) || 0);
    var g = Math.max(0, Number(raw.growth) || 0);
    var e = Math.max(0, Number(raw.efficiency) || 0);
    var sum = c + h + g + e;

    if (sum <= 0) {
      return {
        rawSum: 0,
        normalized: { completion: 0.40, heat: 0.35, growth: 0.15, efficiency: 0.10 },
        pct: { completion: 40, heat: 35, growth: 15, efficiency: 10 },
        usedDefaultFallback: true
      };
    }

    return {
      rawSum: sum,
      normalized: {
        completion: c / sum,
        heat: h / sum,
        growth: g / sum,
        efficiency: e / sum
      },
      pct: {
        completion: Math.round((c / sum) * 100),
        heat: Math.round((h / sum) * 100),
        growth: Math.round((g / sum) * 100),
        efficiency: Math.round((e / sum) * 100)
      },
      usedDefaultFallback: false
    };
  }

  function rankTopics(hotspots, works, rawWeights) {
    var wInfo = normalizeWeights(rawWeights);
    var nw = wInfo.normalized;
    var workList = Array.isArray(works) ? works : [];

    // 计算标签历史完播均值与千播涨粉均值
    var tagStats = {};
    workList.forEach(function (w) {
      var gainRate = (w.views || 0) > 0 ? ((w.followerGain || 0) / w.views) * 1000 : 0;
      (w.tags || []).concat([w.niche || "综合"]).forEach(function (t) {
        if (!tagStats[t]) tagStats[t] = { comps: [], gains: [], refs: [] };
        tagStats[t].comps.push(Number(w.completionRate) || 0);
        tagStats[t].gains.push(gainRate);
        tagStats[t].refs.push(w);
      });
    });

    function avg(arr, fb) {
      if (!arr || !arr.length) return fb;
      return arr.reduce(function (a, b) { return a + b; }, 0) / arr.length;
    }

    var ranked = (hotspots || []).map(function (hs) {
      var matchTags = (hs.tags || []).concat([hs.niche || ""]);
      var compPool = [];
      var gainPool = [];
      var refWorks = [];

      matchTags.forEach(function (t) {
        if (tagStats[t]) {
          compPool = compPool.concat(tagStats[t].comps);
          gainPool = gainPool.concat(tagStats[t].gains);
          refWorks = refWorks.concat(tagStats[t].refs);
        }
      });

      var bestRef = refWorks.sort(function (a, b) { return (b.completionRate || 0) - (a.completionRate || 0); })[0] || null;
      var compScoreRaw = compPool.length ? Math.min(98, Math.max(40, avg(compPool, 32) * 2.15)) : 62;
      var heatScoreRaw = Math.min(100, Math.max(30, Number(hs.heatScore) || 75));
      var growthScoreRaw = gainPool.length ? Math.min(98, Math.max(35, avg(gainPool, 4) * 6.5 + 22)) : 56;
      // 制作效率：清单/对比/避坑类更容易复用模板，分数更高
      var effHint = (hs.title || "") + " " + (hs.angleHint || "");
      var efficiencyScoreRaw = /清单|对比|模板|避坑|3\s*(个|步|条)/.test(effHint) ? 88 : (/教程|实测|DIY/.test(effHint) ? 74 : 66);

      var parts = {
        completion: Number((compScoreRaw * nw.completion).toFixed(1)),
        heat: Number((heatScoreRaw * nw.heat).toFixed(1)),
        growth: Number((growthScoreRaw * nw.growth).toFixed(1)),
        efficiency: Number((efficiencyScoreRaw * nw.efficiency).toFixed(1))
      };
      var totalScore = Number((parts.completion + parts.heat + parts.growth + parts.efficiency).toFixed(1));

      return {
        hotspot: hs,
        totalScore: totalScore,
        rawScores: {
          completion: Math.round(compScoreRaw),
          heat: Math.round(heatScoreRaw),
          growth: Math.round(growthScoreRaw),
          efficiency: Math.round(efficiencyScoreRaw)
        },
        weightedParts: parts,
        evidenceText: bestRef
          ? "命中历史样本「" + bestRef.title.slice(0, 14) + "…」（完播 " + bestRef.completionRate + "%）"
          : "暂无直连历史标签样本，基于跨类目基准分估算",
        refWorkId: bestRef ? bestRef.workId : null
      };
    });

    ranked.sort(function (a, b) {
      return b.totalScore - a.totalScore || b.rawScores.heat - a.rawScores.heat;
    });

    return {
      weights: wInfo,
      items: ranked
    };
  }

  function buildOfflineAngles(context) {
    context = context || {};
    var rules = (global.SMW_RULES && global.SMW_RULES.TOPIC_RULES) || {};
    var templates = rules.angleTemplates || [];
    var topicText = String(context.topicTitle || "本周热门选题").trim();
    var shortTopic = topicText.length > 22 ? topicText.slice(0, 22) + "…" : topicText;
    var audience = String(context.audienceLabel || "目标受众").trim();

    return templates.map(function (tpl, idx) {
      return {
        id: "ang-" + tpl.id + "-" + idx,
        angleId: tpl.id,
        angleName: tpl.angleName,
        badgeColor: tpl.badgeColor,
        hook: tpl.hookTpl.replace(/\{topic\}/g, shortTopic),
        outline: tpl.outlineTpl.replace(/\{topic\}/g, shortTopic) + "（面向：" + audience + "）",
        cta: tpl.ctaTpl
      };
    });
  }

  function buildAudienceAnchor(audienceLabel, works) {
    var rules = (global.SMW_RULES && global.SMW_RULES.TOPIC_RULES) || {};
    var presets = rules.audiencePresets || [];
    var clean = String(audienceLabel || "职场提效").trim() || "职场提效";

    var hit = presets.find(function (p) { return p.label === clean; });
    if (hit) {
      return {
        audienceLabel: hit.label,
        painPoint: hit.painPoint,
        hookStyle: hit.hookStyle,
        rhythm: hit.rhythm,
        seriesNames: hit.seriesNames.slice(),
        isCustom: false
      };
    }

    var avgDur = 35;
    if (Array.isArray(works) && works.length) {
      avgDur = Math.round(works.reduce(function (s, w) { return s + (Number(w.durationSec) || 0); }, 0) / works.length);
    }

    return {
      audienceLabel: clean,
      painPoint: "「" + clean + "」人群在刷信息流时决策耐心短，希望前 3 秒立刻看懂「和我有什么关系」",
      hookStyle: "用「" + clean + "」最常遇到的具体窘境开场，配合醒目大字与反差画面",
      rhythm: "参考当前入库均值建议控制在 " + Math.max(18, Math.min(55, avgDur)) + " 秒内，每 5–8 秒切换一个画面信息点",
      seriesNames: [
        clean + "避坑小抄",
        "每日一个" + clean + "灵感",
        clean + "实测档案"
      ],
      isCustom: true
    };
  }

  /* -------------------- 4 类本地导出内容生成器 -------------------- */
  function exportBreakdownMarkdown(creatorReport, workEssence) {
    var lines = [];
    lines.push("# 博主 / 作品精华拆解报告");
    lines.push("");
    lines.push("> 数据声明：如为内置样本，均属脱敏示例数据；请经人工复核后用于内容排期参考。");
    lines.push("");
    if (creatorReport) {
      lines.push("## 一、账号体量概览");
      lines.push("- 账号名：" + (creatorReport.accountName || (creatorReport.works && creatorReport.works[0] ? creatorReport.works[0].accountName : "-")));
      lines.push("- 入库样本数：" + creatorReport.sampleCount + " 条");
      if (creatorReport.stats) {
        lines.push("- 完播率中位数：" + creatorReport.stats.medianCompletion + "%");
        lines.push("- 每千播放涨粉：" + creatorReport.stats.gainPer1k + " 人");
        lines.push("- 平均作品时长：" + creatorReport.stats.avgDuration + " 秒");
      }
      lines.push("");
    }
    if (workEssence && workEssence.work) {
      var w = workEssence.work;
      lines.push("## 二、单条爆款精华拆解");
      lines.push("- 作品标题：" + w.title);
      lines.push("- 平台 / 作品 ID：" + w.platform + " / " + w.workId);
      lines.push("- 播放量：" + w.views + " · 完播率：" + w.completionRate + "% · 3秒留存：" + w.retention3s + "%");
      lines.push("- 前 3 秒钩子类型：" + workEssence.hookType);
      lines.push("- 黄金时长段：" + workEssence.goldenDur);
      lines.push("- 密度特征标签：" + (workEssence.densityLabels || []).join(" / "));
      lines.push("- 互动构成：点赞 " + workEssence.interactionBreakdown.likePct + "% / 评论 " + workEssence.interactionBreakdown.commentPct + "% / 收藏 " + workEssence.interactionBreakdown.collectPct + "% / 转发 " + workEssence.interactionBreakdown.sharePct + "%");
      lines.push("- 可复用结构公式：" + workEssence.formula);
    }
    return lines.join("\n");
  }

  function exportStrategyMarkdown(creatorReport) {
    var lines = [];
    lines.push("# 「矩阵模型 vs 垂直模型」战略决策建议书");
    lines.push("");
    lines.push("> 本建议书由确定性白盒评分公式生成，仅供人工决策参考，严禁替代实际经营测试。");
    lines.push("");
    if (!creatorReport || creatorReport.insufficient) {
      lines.push("## 样本不足提示");
      lines.push((creatorReport && creatorReport.message) || "样本不足 3 条，暂不输出模式判定。");
      return lines.join("\n");
    }
    lines.push("## 一、判定结论");
    lines.push("- 对标账号：" + creatorReport.accountName + "（样本 " + creatorReport.sampleCount + " 条）");
    lines.push("- 推荐模式：**" + creatorReport.verdictLabel + "**（流派等级：" + creatorReport.rank + "）");
    lines.push("- 垂直倾向分：" + creatorReport.verticalScore + " vs 矩阵倾向分：" + creatorReport.matrixScore + "（差值 " + creatorReport.diff + "，阈值 ±" + creatorReport.threshold + "）");
    lines.push("- 说明：" + creatorReport.summary);
    lines.push("");
    lines.push("## 二、五维白盒评分与计算依据");
    (creatorReport.dimensions || []).forEach(function (d) {
      lines.push("- **" + d.label + "**：" + d.score + " 分 — 公式 `" + d.formula + "`（" + d.rawText + "）");
    });
    lines.push("");
    lines.push("## 三、推荐落地执行清单");
    (creatorReport.playbookChecklist || []).forEach(function (item, idx) {
      lines.push((idx + 1) + ". " + item);
    });
    return lines.join("\n");
  }

  function csvEscape(v) {
    var s = String(v === undefined || v === null ? "" : v);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportScheduleCsv(rankedItems, angles, anchor) {
    var header = ["排期序号", "建议发布日", "来源平台", "候选选题标题", "综合评分", "完播贡献分", "热度贡献分", "涨粉贡献分", "效率贡献分", "切入角度", "前3秒钩子", "目标受众锚点", "人工复核状态"];
    var days = ["周一晚", "周二晚", "周三午", "周四晚", "周五晚", "周六早", "周日晚"];
    var rows = (rankedItems || []).slice(0, 7).map(function (item, idx) {
      var ang = (angles && angles[idx % angles.length]) || { angleName: "干货清单", hook: item.hotspot.angleHint || "" };
      return [
        idx + 1,
        days[idx % days.length],
        item.hotspot.platform,
        item.hotspot.title,
        item.totalScore,
        item.weightedParts.completion,
        item.weightedParts.heat,
        item.weightedParts.growth,
        item.weightedParts.efficiency,
        ang.angleName,
        ang.hook,
        anchor ? anchor.audienceLabel : "未锁定",
        "已通过人工3项确认"
      ].map(csvEscape).join(",");
    });
    // 强制前置 UTF-8 BOM（\uFEFF），防止 Excel 打开中文乱码
    return "\uFEFF" + header.map(csvEscape).join(",") + "\r\n" + rows.join("\r\n") + "\r\n";
  }

  function exportSnapshotJson(storeState) {
    var rules = global.SMW_RULES || {};
    var payload = {
      schemaVersion: rules.schemaVersion || "1.0",
      rulesetVersion: rules.rulesetVersion || "2.0.0",
      exportedAt: new Date().toISOString(),
      dataSourceLabel: storeState.dataSourceLabel,
      skin: storeState.skin,
      globalPlatform: storeState.globalPlatform,
      importStats: storeState.importStats,
      attributions: storeState.attributions,
      m5Draft: {
        sourceType: storeState.m5Draft.sourceType,
        selectedHotspotId: storeState.m5Draft.selectedHotspotId,
        selectedWorkId: storeState.m5Draft.selectedWorkId,
        weights: storeState.m5Draft.weights,
        audienceLabel: storeState.m5Draft.audienceLabel,
        lockedAnchor: storeState.m5Draft.lockedAnchor,
        anglesCount: (storeState.m5Draft.angles || []).length,
        reviewChecks: storeState.m5Draft.reviewChecks
      },
      worksCount: (storeState.works || []).length,
      hotspotsCount: (storeState.hotspots || []).length,
      works: storeState.works || [],
      hotspots: storeState.hotspots || []
    };
    return JSON.stringify(payload, null, 2);
  }

  function triggerDownload(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 120);
  }

  function exportAnglesMarkdown(ctx, angles, anchor) {
    ctx = ctx || {};
    var list = Array.isArray(angles) ? angles : [];
    var title = String(ctx.topicTitle || "本周选题").trim();
    var lines = [];
    lines.push("# 5 角度脚本创意包：" + title);
    lines.push("");
    lines.push("> 本创意包由人工复核放行后导出，供拍摄提纲与排期参考；如使用脱敏示例数据，请在实拍前核对事实与案例。");
    lines.push("");
    lines.push("- **选题来源**：" + (ctx.label || "当前候选选题"));
    if (anchor && anchor.audienceLabel) {
      lines.push("- **目标受众锚点**：" + anchor.audienceLabel);
      lines.push("- **核心痛点**：" + (anchor.painPoint || ""));
      lines.push("- **记忆钩子风格**：" + (anchor.hookStyle || ""));
      lines.push("- **剪辑节奏建议**：" + (anchor.rhythm || ""));
      if (Array.isArray(anchor.seriesNames) && anchor.seriesNames.length) {
        lines.push("- **系列栏目建议**：" + anchor.seriesNames.join(" / "));
      }
    }
    lines.push("");
    lines.push("## 五大发散切入角度脚本");
    lines.push("");
    list.forEach(function (ang, idx) {
      lines.push("### " + (idx + 1) + ". " + (ang.angleName || ("角度 " + (idx + 1))));
      lines.push("- **前 3 秒钩子**：" + (ang.hook || ""));
      lines.push("- **节奏大纲**：" + (ang.outline || ""));
      lines.push("- **结尾引导（CTA）**：" + (ang.cta || ""));
      lines.push("");
    });
    return "\uFEFF" + lines.join("\n");
  }

  function buildAngleKnowledgeCard(ctx, angle, anchor) {
    if (!angle || !angle.angleName) return null;
    ctx = ctx || {};
    var topic = String(ctx.topicTitle || "本周选题").trim();
    var aud = (anchor && anchor.audienceLabel) || "目标受众";
    return {
      title: topic.slice(0, 18) + " · " + angle.angleName + "脚本卡",
      category: "选题脚本 / " + angle.angleName,
      principle: "前 3 秒钩子：" + String(angle.hook || "").trim(),
      framework: "节奏大纲：" + String(angle.outline || "").trim() + (angle.cta ? "\n结尾引导（CTA）：" + String(angle.cta).trim() : ""),
      pitfall: "面向「" + aud + "」拍摄时，开头切忌寒暄铺垫；务必对照脚本核验事实依据与素材版权。",
      actionItems: [
        { text: "按前 3 秒钩子录制 1 条开场测试镜头并检查画面冲击力", done: false },
        { text: "对照节奏大纲完成主体分镜精简，删掉无关口头禅", done: false },
        { text: "发布后在 M4 复盘看板补充本条作品归因标签", done: false }
      ],
      tags: [angle.angleName, aud, "M5脚本"].filter(Boolean),
      sourceTitle: topic,
      sourceAuthor: "M5 选题发散工作台",
      sourceUrl: "",
      origin: "user"
    };
  }

  global.SMW_TopicEngine = {
    WEIGHT_PRESETS: WEIGHT_PRESETS,
    normalizeWeights: normalizeWeights,
    rankTopics: rankTopics,
    buildOfflineAngles: buildOfflineAngles,
    buildAudienceAnchor: buildAudienceAnchor,
    exportBreakdownMarkdown: exportBreakdownMarkdown,
    exportStrategyMarkdown: exportStrategyMarkdown,
    exportScheduleCsv: exportScheduleCsv,
    exportAnglesMarkdown: exportAnglesMarkdown,
    buildAngleKnowledgeCard: buildAngleKnowledgeCard,
    exportSnapshotJson: exportSnapshotJson,
    triggerDownload: triggerDownload
  };
})(window);
