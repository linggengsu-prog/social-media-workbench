/* ==========================================================================
   M3 作品/博主精华拆解 &「矩阵 vs 垂直」模式决策台（modules/m3-strategy.js）
   核心亮点模块：
   - 左栏：对标博主选择器 + 体量概览
   - 右栏：小样本(<3)小新歪头保护 / 流派印章 / 五维白盒雷达图 / 折叠依据 /
           动态打法执行清单 / 单条爆款结构化拆解与任意门传送
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var Strategy = global.SMW_StrategyEngine;
  var Charts = global.SMW_Charts;
  var Chars = global.SMW_Characters;
  var Modules = global.SMW_Modules;

  var localState = {
    selectedAccount: null,
    selectedWorkId: null,
    workSort: "completion", // completion | views
    showEvidence: false,
    urlInput: "",
    showExtraInputs: false,
    customTitle: "",
    durationSec: "",
    scriptText: "",
    likes: "",
    comments: "",
    collects: "",
    shares: "",
    urlResult: null,
    kbExpanded: true,
    kbQuery: "",
    enhancingAI: false
  };

  function downloadMarkdownFile(filename, content) {
    var blob = new Blob(["\uFEFF" + String(content || "")], { type: "text/markdown;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  function safeFilename(name) {
    return String(name || "knowledge-card").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 48) || "knowledge-card";
  }

  function isCardSaved(card) {
    if (!card || !Store || typeof Store.listKnowledgeCards !== "function") return false;
    var key = (String(card.title || "").trim() + "|" + String(card.sourceTitle || "").trim()).toLowerCase();
    return Store.listKnowledgeCards().some(function (it) {
      return (String(it.title || "").trim() + "|" + String(it.sourceTitle || "").trim()).toLowerCase() === key;
    });
  }

  function buildKbListHtml(query) {
    var list = (Store && Store.listKnowledgeCards) ? Store.listKnowledgeCards() : [];
    var q = String(query || "").trim().toLowerCase();
    var filtered = q ? list.filter(function (c) {
      var hay = [c.title, c.category, c.principle, c.framework, c.pitfall, c.sourceTitle, c.sourceAuthor, (c.tags || []).join(" ")].join(" ").toLowerCase();
      return hay.indexOf(q) >= 0;
    }) : list;

    if (!list.length) {
      return '<div class="m3-kb-empty">还没有沉淀的知识卡片。粘贴作品正文运行分析后，点击 L3 卡片上的「存入知识库」，即可长期留存并一键导出 Markdown。</div>';
    }
    if (!filtered.length) {
      return '<div class="m3-kb-empty">未匹配到包含「' + esc(query) + '」的知识卡片，可清空搜索词查看全部 ' + list.length + ' 张卡片。</div>';
    }

    return '<div class="m3-kb-grid">' + filtered.map(function (c) {
      var tagsHtml = (c.tags || []).slice(0, 5).map(function (t) {
        return '<span class="tag">#' + esc(t) + '</span>';
      }).join("");
      return (
        '<article class="m3-kb-item">' +
        '  <div class="m3-kcard-head">' +
        '    <div style="min-width:0;flex:1;">' +
        '      <div class="m3-kb-title">' + esc(c.title) + '</div>' +
        '      <div class="m3-kb-meta">' + esc(c.category || "通用方法论") + (c.sourceTitle ? " · 来源：" + esc(c.sourceTitle) : "") + (c.savedAt ? " · " + esc(c.savedAt) : "") + '</div>' +
        '    </div>' +
        '    <div style="display:flex;gap:6px;flex-shrink:0;">' +
        '      <button type="button" class="btn btn-ghost btn-sm" data-kb-export="' + esc(c.id) + '" style="padding:3px 8px;font-size:11px;">导出 MD</button>' +
        '      <button type="button" class="btn btn-ghost btn-sm" data-kb-del="' + esc(c.id) + '" style="padding:3px 8px;font-size:11px;color:#B4433B;" aria-label="删除知识卡片">删除</button>' +
        '    </div>' +
        '  </div>' +
        (c.principle ? '<div class="m3-kv-line"><strong>原理：</strong>' + esc(c.principle) + '</div>' : '') +
        (c.framework ? '<div class="m3-kv-line"><strong>框架：</strong>' + esc(c.framework) + '</div>' : '') +
        (tagsHtml ? '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;">' + tagsHtml + '</div>' : '') +
        '</article>'
      );
    }).join("") + '</div>';
  }

  function buildAnalyzeResultHtml(res) {
    if (!res) return "";
    if (!res.ok) {
      return '<div class="notice-banner" style="margin-top:12px;margin-bottom:0;"><strong>提示：</strong>' + esc(res.error || "请输入有效链接") + '</div>';
    }
    var pfTag = '<span class="tag tag-blue">' + esc(res.platformLabel) + (res.parsed && res.parsed.workId ? " · " + esc(res.parsed.workId) : "") + '</span>';
    var mediaTag = '<span class="tag ' + (res.mediaType === "image_text" ? "tag-steady" : "tag-cream") + '">' + esc(res.mediaTypeLabel) + '</span>';
    var genreTag = res.genre ? '<span class="tag tag-cream">' + esc(res.genre.label) + '</span>' : '';
    var modeTag = res.mode === "demo_matched"
      ? '<span class="tag tag-mint">' + esc(res.modeBadge) + '</span>'
      : '<span class="tag tag-cream">' + esc(res.modeBadge) + '</span>';
    var hookTag = '<span class="tag tag-pink">' + esc(res.hookInfo.type) + '</span>';
    var tagsHtml = (res.tags || []).slice(0, 4).map(function (t) { return '<span class="tag">#' + esc(t) + '</span>'; }).join("");

    var metricsHtml = "";
    if (res.mode === "demo_matched" && res.metrics) {
      metricsHtml =
        '<div class="m3-res-metrics">' +
        '  <div class="m3-rm-item"><span>播放量</span><strong class="tabular-nums">' + Number(res.metrics.views).toLocaleString() + '</strong></div>' +
        '  <div class="m3-rm-item"><span>完播率</span><strong class="tabular-nums" style="color:var(--blue-text);">' + res.metrics.completionRate + '%</strong></div>' +
        '  <div class="m3-rm-item"><span>前 3 秒留存</span><strong class="tabular-nums">' + res.metrics.retention3s + '%</strong></div>' +
        '  <div class="m3-rm-item"><span>单条涨粉</span><strong class="tabular-nums" style="color:var(--mint-text);">+' + Number(res.metrics.followerGain).toLocaleString() + '</strong></div>' +
        '</div>';
    }

    var ibHtml = res.interactionBreakdown ? (
      '<div style="margin-top:4px;">' +
      '  <div style="font-size:11.5px;font-weight:700;color:var(--ink-2);margin-bottom:4px;">互动触发占比（点赞 / 评论 / 收藏 / 转发）</div>' +
      '  <div class="stacked-bar">' +
      '    <div class="stacked-seg" style="width:' + res.interactionBreakdown.likePct + '%;background:#0095E8;"></div>' +
      '    <div class="stacked-seg" style="width:' + res.interactionBreakdown.commentPct + '%;background:#FF4D4F;"></div>' +
      '    <div class="stacked-seg" style="width:' + res.interactionBreakdown.collectPct + '%;background:#20C997;"></div>' +
      '    <div class="stacked-seg" style="width:' + res.interactionBreakdown.sharePct + '%;background:#FF922B;"></div>' +
      '  </div>' +
      '  <div class="tabular-nums" style="font-size:11px;color:var(--ink-3);margin-top:4px;">点赞 ' + res.interactionBreakdown.likePct + '% · 评论 ' + res.interactionBreakdown.commentPct + '% · 收藏 ' + res.interactionBreakdown.collectPct + '% · 转发 ' + res.interactionBreakdown.sharePct + '%</div>' +
      '</div>'
    ) : "";

    var prod = res.productionAnalysis || {};
    var craftListHtml = (prod.craftTakeaways || []).map(function (c) {
      return '<li>' + esc(c) + '</li>';
    }).join("");

    var ca = res.contentAnalysis || {};
    var deep = res.deepAnalysis || {};
    var engineMode = res.engineMode || deep.engineMode || "local_rules";
    var engineBadge = engineMode === "ai_enhanced"
      ? '<span class="tag tag-mint">AI 深度推理已启用' + (deep.model ? " · " + esc(deep.model) : "") + '</span>'
      : '<span class="tag tag-cream">本地通用规则引擎</span>';
    var enhanceBtnText = localState.enhancingAI ? "AI 推理中..." : (engineMode === "ai_enhanced" ? "重新 AI 推理" : "AI 深度推理");

    var l1 = deep.l1Context || {};
    var l1StagesHtml = (l1.stages || []).map(function (st) {
      return '<div class="m3-stage-pill"><strong>' + esc(st.stage) + '：</strong><span>' + esc(st.detail) + '</span></div>';
    }).join("");

    var l2List = Array.isArray(deep.l2Intents) ? deep.l2Intents : [];
    var l2Html = l2List.map(function (it) {
      return '<div class="m3-intent-item"><span class="m3-intent-sig">' + esc(it.signal) + '</span><div>' + esc(it.insight) + '</div></div>';
    }).join("");

    var quotesHtml = (ca.goldenQuotes && ca.goldenQuotes.length)
      ? '<div class="m3-quote-wrap">' + ca.goldenQuotes.map(function (q) {
          return '<div class="m3-quote-pill">“' + esc(q) + '”</div>';
        }).join("") + '</div>'
      : '';
    var kwHtml = (ca.contentKeywords && ca.contentKeywords.length)
      ? '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;">' + ca.contentKeywords.map(function (k) {
          return '<span class="tag">' + esc(k) + '</span>';
        }).join("") + '</div>'
      : '';
    var fillBodyBtn = !ca.hasSourceText
      ? '<button type="button" id="btnFocusScriptInput" class="text-link-btn" style="margin-top:2px;">补充作品正文以生成 L3 知识卡片与完整 L4 清单 →</button>'
      : '';

    var l3Cards = Array.isArray(deep.l3KnowledgeCards) ? deep.l3KnowledgeCards : [];
    var l3SectionHtml = l3Cards.length
      ? (
        '<div class="m3-layer-block">' +
        '  <div class="m3-layer-head"><span class="m3-layer-badge is-l3">L3</span><strong>可沉淀知识卡片（可直接入库复用）</strong><span class="m3-layer-sub">共 ' + l3Cards.length + ' 张 · 通用跨领域框架</span></div>' +
        '  <div class="m3-kcard-grid">' + l3Cards.map(function (kc, idx) {
            var saved = isCardSaved(kc);
            var kcTags = (kc.tags || []).slice(0, 5).map(function (t) { return '<span class="tag">#' + esc(t) + '</span>'; }).join("");
            return (
              '<div class="m3-kcard">' +
              '  <div class="m3-kcard-head">' +
              '    <div style="min-width:0;flex:1;">' +
              '      <span class="tag tag-blue" style="margin-bottom:4px;">' + esc(kc.category || "通用方法论") + '</span>' +
              '      <div class="m3-kcard-title">' + esc(kc.title) + '</div>' +
              '    </div>' +
              '    <div style="display:flex;gap:6px;flex-shrink:0;">' +
              '      <button type="button" class="btn btn-sm ' + (saved ? "btn-green" : "btn-primary") + '" data-save-kcard="' + idx + '"' + (saved ? " disabled" : "") + '>' + (saved ? "已入库 ✓" : "存入知识库") + '</button>' +
              '      <button type="button" class="btn btn-ghost btn-sm" data-export-kcard="' + idx + '">导出 MD</button>' +
              '    </div>' +
              '  </div>' +
              '  <div class="m3-kv-line"><strong>核心原理：</strong>' + esc(kc.principle) + '</div>' +
              '  <div class="m3-kv-line"><strong>可复用框架：</strong>' + esc(kc.framework) + '</div>' +
              '  <div class="m3-kv-line"><strong>避坑红线：</strong>' + esc(kc.pitfall) + '</div>' +
              (kcTags ? '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;">' + kcTags + '</div>' : '') +
              '</div>'
            );
          }).join("") + '</div>' +
        '</div>'
      )
      : (
        '<div class="m3-layer-block is-muted">' +
        '  <div class="m3-layer-head"><span class="m3-layer-badge is-l3">L3</span><strong>可沉淀知识卡片（待补正文原文）</strong></div>' +
        '  <div style="font-size:12px;color:var(--ink-2);">遵循「零虚构」原则，未贴入正文/字幕原文时不凭标题杜撰知识卡片；贴入全文并点击「双视角分析」即可自动生成。</div>' +
        '</div>'
      );

    var l4List = Array.isArray(deep.l4ActionItems) ? deep.l4ActionItems : [];
    var l4SectionHtml = l4List.length ? (
      '<div class="m3-layer-block">' +
      '  <div class="m3-layer-head"><span class="m3-layer-badge is-l4">L4</span><strong>个人立即行动清单（附可验证验收标准）</strong></div>' +
      '  <ul class="m3-action-list">' + l4List.map(function (item) {
          return '<li><strong>' + esc(item.action) + '</strong>' + (item.checkCriteria ? '<span class="m3-check-pill">验收：' + esc(item.checkCriteria) + '</span>' : '') + '</li>';
        }).join("") + '</ul>' +
      '</div>'
    ) : '';

    var beatsHtml = (res.beatOutline || []).map(function (b, idx) {
      return '<div class="m3-beat-card"><span class="m3-beat-num">STEP ' + (idx + 1) + '</span><div>' + esc(b) + '</div></div>';
    }).join("");

    var flowStripHtml =
      '<div class="m3-flow-strip">' +
      '  <span class="m3-flow-node">L1 事实脉络</span><span class="m3-flow-arrow">→</span>' +
      '  <span class="m3-flow-node">L2 深层意图与规律</span><span class="m3-flow-arrow">→</span>' +
      '  <span class="m3-flow-node">L3 可沉淀知识卡</span><span class="m3-flow-arrow">→</span>' +
      '  <span class="m3-flow-node">L4 立即行动清单</span>' +
      '</div>';

    var dualGridHtml =
      '<div class="m3-dual-grid">' +
      '  <div class="m3-view-box is-craft">' +
      '    <div class="m3-view-title"><span>视角一 · 制作与呈现拆解</span><span class="tag tag-blue">' + esc(prod.reusabilityBadge || "结构参考") + '</span></div>' +
      '    <div class="m3-kv-line"><strong>载体与定位：</strong>' + esc(prod.mediaTypeLabel || res.mediaTypeLabel) + ' · ' + esc(prod.reusabilityNote || "") + '</div>' +
      '    <div class="m3-kv-line"><strong>风格特征：</strong>' + esc(prod.visualStyle || "") + '</div>' +
      '    <div class="m3-kv-line"><strong>整体节奏：</strong>' + esc(prod.pacingStructure || "") + '</div>' +
      '    <div class="m3-kv-line"><strong>可借鉴制作要点：</strong></div>' +
      '    <ul class="m3-point-list">' + craftListHtml + '</ul>' +
      '    <div class="m3-kv-line" style="margin-top:4px;"><strong>核心主旨速览：</strong>' + esc(ca.coreMessage || "") + '</div>' +
      kwHtml +
      '  </div>' +
      '  <div class="m3-view-box is-essence">' +
      '    <div class="m3-view-title">' +
      '      <span>视角二 · 内容四层深度理解（L1–L2）</span>' +
      '      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' + engineBadge +
      '        <button type="button" id="btnM3EnhanceAI" class="btn btn-cream btn-sm" style="padding:2px 9px;font-size:11px;"' + (localState.enhancingAI ? " disabled" : "") + '>' + esc(enhanceBtnText) + '</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="m3-sub-layer">' +
      '      <div class="m3-sub-head"><span class="m3-layer-badge is-l1">L1</span><strong>事实脉络还原</strong></div>' +
      '      <div class="m3-kv-line">' + esc(l1.summary || ca.coreMessage || "") + '</div>' +
      '      <div class="m3-stage-list">' + l1StagesHtml + '</div>' +
      '    </div>' +
      '    <div class="m3-sub-layer">' +
      '      <div class="m3-sub-head"><span class="m3-layer-badge is-l2">L2</span><strong>深层意图与隐含规律</strong></div>' +
      '      <div class="m3-intent-list">' + l2Html + '</div>' +
      '    </div>' +
      quotesHtml +
      fillBodyBtn +
      '  </div>' +
      '</div>';

    return (
      '<div class="m3-analyze-result">' +
      '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
      '    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' + pfTag + mediaTag + genreTag + modeTag + hookTag + '</div>' +
      '    <button type="button" id="btnM3AnalyzerSendM5" class="btn btn-door btn-sm">' + Chars.renderIcon("send", { size: 13 }) + '<span>转入 M5 仿写发散</span></button>' +
      '  </div>' +
      '  <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;">' +
      '    <h4 style="font-size:15.5px;font-weight:800;color:var(--ink);line-height:1.4;">' + esc(res.title) + '</h4>' +
      (res.authorName ? '<span style="font-size:12px;color:var(--ink-3);font-weight:600;">作者：' + esc(res.authorName) + '</span>' : '') +
      '  </div>' +
      (tagsHtml ? '<div style="display:flex;gap:5px;flex-wrap:wrap;">' + tagsHtml + '</div>' : '') +
      metricsHtml +
      ibHtml +
      flowStripHtml +
      dualGridHtml +
      l3SectionHtml +
      l4SectionHtml +
      '  <div class="m3-formula-box"><strong>可复用结构公式：</strong>' + esc(res.formula) + '</div>' +
      '  <div class="m3-beat-grid">' + beatsHtml + '</div>' +
      '  <div class="m3-boundary-note">' + Chars.renderIcon("info", { size: 14 }) + '<span><strong>数据边界说明：</strong>' + esc(res.boundaryNote) + '</span></div>' +
      '</div>'
    );
  }

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function pfLabel(id) {
    var hit = (Rules.PLATFORMS || []).find(function (p) { return p.id === id; });
    return hit ? hit.label : id;
  }

  function render(container) {
    if (!container) return;
    var works = Store.getFilteredWorks();
    var creators = Strategy.listCreators(works);

    if (!creators.length) {
      container.innerHTML =
        '<div class="comic-card is-cream" style="text-align:center;padding:40px 20px;">' +
        Chars.renderAvatar("shinchan-confused", { size: 64 }) +
        '<div style="font-weight:800;margin-top:10px;">当前平台筛选下暂无对标博主数据</div>' +
        '<div style="font-size:12.5px;color:var(--ink-soft);margin-top:4px;">请切换顶部平台胶囊或前往 M2 导入数据。</div>' +
        '</div>';
      return;
    }

    var activeCreator = creators.find(function (c) { return c.accountName === localState.selectedAccount; }) || creators[0];
    localState.selectedAccount = activeCreator.accountName;
    Store.getState().lastCreatorKey = activeCreator.accountName;

    var report = Strategy.evaluateCreator(activeCreator.works);

    var sortedWorks = activeCreator.works.slice().sort(function (a, b) {
      return localState.workSort === "views"
        ? (b.views || 0) - (a.views || 0)
        : (b.completionRate || 0) - (a.completionRate || 0);
    });

    var activeWork = sortedWorks.find(function (w) { return w.workId === localState.selectedWorkId; }) || sortedWorks[0];
    localState.selectedWorkId = activeWork ? activeWork.workId : null;
    var essence = activeWork ? Strategy.extractWorkEssence(activeWork, activeCreator.works) : null;

    var creatorsListHtml = creators.map(function (c) {
      var isOn = c.accountName === activeCreator.accountName;
      var smallTag = c.sampleCount < 3 ? '<span class="tag tag-cream" style="font-size:10px;">样本&lt;3</span>' : '';
      return (
        '<button type="button" class="creator-item' + (isOn ? " is-active" : "") + '" data-pick-creator="' + esc(c.accountName) + '">' +
        '  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">' +
        '    <strong style="font-size:13.5px;">' + esc(c.accountName) + '</strong>' +
        '    ' + smallTag +
        '  </div>' +
        '  <div class="muted-on-active" style="font-size:11.5px;color:var(--ink-soft);">' +
        '    ' + esc(pfLabel(c.primaryPlatform)) + ' · ' + esc(c.niche) + ' · ' + c.sampleCount + ' 条样本' +
        '  </div>' +
        '  <div class="tabular-nums muted-on-active" style="font-size:11.5px;font-weight:700;">' +
        '    中位完播 ' + c.medianCompletion + '% · 均涨粉 +' + c.avgFollowerGain +
        '  </div>' +
        '</button>'
      );
    }).join("");

    // 区 2：小样本保护 vs 完整白盒决策仪表盘
    var verdictHtml = "";
    if (report.insufficient) {
      verdictHtml =
        '<div class="comic-card" style="background:#FFF8D6;margin-bottom:18px;display:flex;align-items:center;gap:16px;">' +
        Chars.renderAvatar("shinchan-confused", { size: 70 }) +
        '  <div>' +
        '    <span class="tag tag-steady" style="margin-bottom:6px;">小样本保护已触发</span>' +
        '    <h3 style="font-size:16px;font-weight:800;">暂不强行判定「矩阵 vs 垂直」模式</h3>' +
        '    <p style="font-size:13px;color:var(--ink-soft);margin-top:4px;">' + esc(report.message) + ' 请直接查看下方「单条爆款作品精华拆解」，或在顶部切换「全部平台」查看该账号跨平台样本。</p>' +
        '  </div>' +
        '</div>';
    } else {
      var dimBars = report.dimensions.map(function (d) {
        var color = d.score >= 85 ? "#49B886" : d.score >= 70 ? "#2F8EE5" : d.score >= 55 ? "#E86658" : "#F5C451";
        return (
          '<div>' +
          '  <div class="dim-row-head"><span>' + esc(d.label) + '</span><span class="tabular-nums" style="color:var(--ink-2);">' + d.score + ' 分</span></div>' +
          '  <div class="energy-bar"><div class="energy-fill" style="width:' + d.score + '%;background-color:' + color + ';"></div></div>' +
          '</div>'
        );
      }).join("");

      var evidenceRows = report.dimensions.map(function (d) {
        return '<div style="margin-bottom:7px;"><strong>' + esc(d.label) + '（' + d.score + '分）：</strong><code>' + esc(d.formula) + '</code><div style="color:var(--ink-2);">实测输入：' + esc(d.rawText) + '</div></div>';
      }).join("");

      var checklistHtml = (report.playbookChecklist || []).map(function (it, idx) {
        return '<div class="act-item"><span class="act-dot">' + (idx + 1) + '</span><span>' + esc(it) + '</span></div>';
      }).join("");

      var vRatio = Math.max(15, Math.min(85, Math.round((report.verticalScore / ((report.verticalScore + report.matrixScore) || 1)) * 100)));

      verdictHtml =
        '<div class="verdict-hero is-' + report.verdict + '">' +
        '  <div style="display:flex;align-items:center;gap:16px;min-width:0;flex:1;">' +
        '    <div class="rank-stamp" title="流派等级">' + esc(report.rank) + '</div>' +
        '    <div>' +
        '      <h2 style="font-size:19px;font-weight:800;">' + esc(report.verdictLabel) + '</h2>' +
        '      <div style="font-size:12.5px;color:var(--ink-2);margin-top:3px;">' + esc(report.summary) + '</div>' +
        '      <div style="display:flex;align-items:center;gap:10px;margin-top:9px;font-size:12px;font-weight:700;flex-wrap:wrap;">' +
        '        <span style="color:var(--coral);">垂直倾向 ' + report.verticalScore + '</span>' +
        '        <span class="v-compare-bar"><span style="width:' + vRatio + '%;"></span></span>' +
        '        <span style="color:var(--blue-text);">矩阵倾向 ' + report.matrixScore + '</span>' +
        '        <span style="color:var(--ink-3);font-weight:500;">（差值 ' + report.diff + '，阈值 ±' + report.threshold + '）</span>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        Chars.renderAvatar("shinchan", { size: 78, alt: "蜡笔小新竖大拇指" }) +
        '</div>' +

        '<div class="kpi-strip">' +
        '  <div class="kpi-strip-item"><div class="kpi-label">粉丝总量（示例）</div><div class="kpi-value">' + (activeCreator.fansTotal >= 10000 ? (activeCreator.fansTotal / 10000).toFixed(1) + " 万" : activeCreator.fansTotal) + '</div><div class="kpi-sub">' + esc(activeCreator.niche) + '赛道</div></div>' +
        '  <div class="kpi-strip-item is-highlight"><div class="kpi-label">完播率中位数</div><div class="kpi-value tabular-nums" style="color:var(--blue-text);">' + activeCreator.medianCompletion + '%</div><div class="kpi-sub">抗极端爆款干扰</div></div>' +
        '  <div class="kpi-strip-item"><div class="kpi-label">单条平均涨粉</div><div class="kpi-value tabular-nums">+' + Number(activeCreator.avgFollowerGain).toLocaleString() + '</div><div class="kpi-sub">每千播转化 ' + report.stats.gainPer1k + ' 人</div></div>' +
        '  <div class="kpi-strip-item"><div class="kpi-label">入库分析样本</div><div class="kpi-value tabular-nums">' + activeCreator.sampleCount + ' 条</div><div class="kpi-sub">满足判定阈值 ≥ 3</div></div>' +
        '</div>' +

        '<div class="comic-card is-data" style="margin-bottom:16px;">' +
        '  <div class="grid-2" style="align-items:center;">' +
        '    <div id="m3RadarSlot" style="min-height:240px;"></div>' +
        '    <div>' +
        '      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">' +
        '        <span style="font-size:14px;font-weight:800;">五维白盒评分构成</span>' +
        '        <button type="button" id="btnToggleEvidence" class="text-link-btn">' + (localState.showEvidence ? "收起计算公式" : "查看计算公式 →") + '</button>' +
        '      </div>' +
        '      <div class="dim-bar-list">' + dimBars + '</div>' +
        '    </div>' +
        '  </div>' +
        '  <div id="m3EvidenceDrawer" class="evidence-drawer"' + (localState.showEvidence ? "" : " hidden") + '>' +
        '    <div style="font-weight:800;margin-bottom:6px;">计算公式与实测数值透明展开（差值阈值 ±' + report.threshold + '）</div>' +
        '    ' + evidenceRows +
        '  </div>' +
        '</div>' +

        '<div class="comic-card is-data" style="margin-bottom:16px;">' +
        '  <div style="font-weight:800;font-size:13.5px;">落地执行清单（' + esc(report.badge) + '模式）</div>' +
        '  <div class="act-grid">' + checklistHtml + '</div>' +
        '</div>';
    }

    // 区 3：单条爆款精华拆解卡
    var workListHtml = sortedWorks.map(function (w) {
      var on = activeWork && w.workId === activeWork.workId;
      return (
        '<button type="button" class="work-pick-btn' + (on ? " is-active" : "") + '" data-pick-work="' + esc(w.workId) + '">' +
        '  <div style="font-weight:700;line-height:1.35;">' + esc(w.title) + '</div>' +
        '  <div class="tabular-nums" style="font-size:11px;color:var(--ink-muted);">完播 ' + w.completionRate + '% · 播放 ' + Number(w.views).toLocaleString() + ' · ' + w.durationSec + 's</div>' +
        '</button>'
      );
    }).join("");

    var essenceHtml = essence ? (
      '<div style="display:flex;flex-direction:column;gap:12px;">' +
      '  <div>' +
      '    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
      '      <span class="tag tag-blue">' + esc(essence.hookType) + '</span>' +
      '      <span class="tag tag-mint">' + esc(essence.goldenDur) + '</span>' +
      essence.densityLabels.map(function (l) { return '<span class="tag tag-cream">' + esc(l) + '</span>'; }).join("") +
      '    </div>' +
      '    <h4 style="font-size:14.5px;line-height:1.4;">' + esc(essence.work.title) + '</h4>' +
      '    <div class="tabular-nums" style="font-size:12px;color:var(--ink-soft);margin-top:4px;">' +
      '      播放 ' + Number(essence.work.views).toLocaleString() + ' · 完播 ' + essence.work.completionRate + '%（较博主中位 ' + (essence.vsMedianDelta >= 0 ? "+" : "") + essence.vsMedianDelta + '%）· 前3秒留存 ' + essence.work.retention3s + '%' +
      '    </div>' +
      '  </div>' +
      '  <div>' +
      '    <div style="font-size:12px;font-weight:800;margin-bottom:5px;">互动触发点构成（点赞 / 评论 / 收藏 / 转发）</div>' +
      '    <div class="stacked-bar">' +
      '      <div class="stacked-seg" style="width:' + essence.interactionBreakdown.likePct + '%;background:#0095E8;" title="点赞 ' + essence.interactionBreakdown.likePct + '%"></div>' +
      '      <div class="stacked-seg" style="width:' + essence.interactionBreakdown.commentPct + '%;background:#FF4D4F;" title="评论 ' + essence.interactionBreakdown.commentPct + '%"></div>' +
      '      <div class="stacked-seg" style="width:' + essence.interactionBreakdown.collectPct + '%;background:#20C997;" title="收藏 ' + essence.interactionBreakdown.collectPct + '%"></div>' +
      '      <div class="stacked-seg" style="width:' + essence.interactionBreakdown.sharePct + '%;background:#FF922B;" title="转发 ' + essence.interactionBreakdown.sharePct + '%"></div>' +
      '    </div>' +
      '    <div class="tabular-nums" style="font-size:11.5px;color:var(--ink-soft);margin-top:5px;">' +
      '      点赞 ' + essence.interactionBreakdown.likePct + '% · 评论 ' + essence.interactionBreakdown.commentPct + '% · 收藏 ' + essence.interactionBreakdown.collectPct + '% · 转发 ' + essence.interactionBreakdown.sharePct + '%' +
      '    </div>' +
      '  </div>' +
      '  <div class="comic-card is-cream" style="box-shadow:none;padding:10px 12px;font-size:12.5px;">' +
      '    <strong>可复用结构公式：</strong>' + esc(essence.formula) +
      '  </div>' +
      '  <div style="display:flex;justify-content:flex-end;">' +
      '    <button type="button" id="btnM3SendWorkM5" class="btn btn-door btn-sm">' + Chars.renderAvatar("doraemon-door", { size: 17 }) + ' 一键送去 M5 仿写发散</button>' +
      '  </div>' +
      '</div>'
    ) : "";

    var pfTabs = global.SMW_APP && global.SMW_APP.buildPlatformTabsHtml ? global.SMW_APP.buildPlatformTabsHtml(Store.getState().globalPlatform, "data-m3-pf") : "";
    var analyzer = global.SMW_VideoAnalyzer;
    var demoChipsHtml = analyzer && analyzer.DEMO_LINKS ? analyzer.DEMO_LINKS.map(function (d) {
      return '<button type="button" class="m3-demo-chip" data-demo-url="' + esc(d.url) + '">' + esc(d.label) + '</button>';
    }).join("") : "";

    var kbListAll = (Store && Store.listKnowledgeCards) ? Store.listKnowledgeCards() : [];
    var analyzerCardHtml =
      '<section class="m3-analyzer-card">' +
      '  <div class="m3-analyzer-head">' +
      '    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
      Chars.renderAvatar("doraemon-bell", { size: 28, alt: "作品拆解" }) +
      '      <h3 style="font-size:15.5px;font-weight:800;color:var(--ink);">作品链接 & 四层深度分析台（现场演示）</h3>' +
      '      <span class="tag tag-blue">通用 L1→L4 推理 + 知识库</span>' +
      '    </div>' +
      '    <button type="button" id="btnToggleM3Extra" class="text-link-btn">' + (localState.showExtraInputs ? "收起互动数据 ▲" : "+ 补填赞/评/藏/转互动数（可选）") + '</button>' +
      '  </div>' +
      '  <div class="m3-analyzer-row">' +
      '    <input type="text" id="m3VideoUrlInput" class="input" value="' + esc(localState.urlInput) + '" placeholder="粘贴抖音 / 小红书 / B站 / 微博图文或视频链接、App 分享口令..." aria-label="作品链接或分享口令" />' +
      '    <button type="button" id="btnM3AnalyzeVideo" class="btn btn-primary btn-sm">' + Chars.renderIcon("spark", { size: 14 }) + '<span>深度分析</span></button>' +
      '  </div>' +
      '  <div class="m3-script-row">' +
      '    <textarea id="m3ExtraScript" class="textarea m3-script-input" placeholder="可选：直接粘贴任意领域正文（面经 / 测评 / 教程 / 复盘 / 字幕），系统将执行「L1 事实脉络 → L2 深层意图与规律 → L3 可沉淀知识卡 → L4 立即行动清单」四层拆解...">' + esc(localState.scriptText) + '</textarea>' +
      '  </div>' +
      '  <div class="m3-demo-chips">' +
      '    <span style="font-size:11.5px;color:var(--ink-3);font-weight:600;">现场一键试测：</span>' + demoChipsHtml +
      '  </div>' +
      '  <div id="m3ExtraInputsWrap" class="m3-extra-grid"' + (localState.showExtraInputs ? "" : " hidden") + '>' +
      '    <input type="text" id="m3ExtraTitle" class="input" value="' + esc(localState.customTitle) + '" placeholder="自定义标题（可选，覆盖自动提取）" />' +
      '    <input type="number" id="m3ExtraDur" class="input tabular-nums" value="' + esc(localState.durationSec) + '" placeholder="视频时长秒数（图文留空）" min="1" />' +
      '    <input type="number" id="m3ExtraLikes" class="input tabular-nums" value="' + esc(localState.likes) + '" placeholder="点赞数" min="0" />' +
      '    <input type="number" id="m3ExtraComments" class="input tabular-nums" value="' + esc(localState.comments) + '" placeholder="评论数" min="0" />' +
      '    <input type="number" id="m3ExtraCollects" class="input tabular-nums" value="' + esc(localState.collects) + '" placeholder="收藏数" min="0" />' +
      '    <input type="number" id="m3ExtraShares" class="input tabular-nums" value="' + esc(localState.shares) + '" placeholder="转发数" min="0" />' +
      '  </div>' +
      '  <div id="m3AnalyzeResultSlot">' + buildAnalyzeResultHtml(localState.urlResult) + '</div>' +
      '  <div id="m3KbPanel" class="m3-kb-panel">' +
      '    <div class="m3-kb-head">' +
      '      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '        <strong style="font-size:13.5px;color:var(--ink);">个人知识沉淀库</strong>' +
      '        <span id="m3KbCountBadge" class="tag tag-mint tabular-nums">' + kbListAll.length + ' 张卡片</span>' +
      '      </div>' +
      '      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '        <button type="button" id="btnExportAllKbMd" class="btn btn-ghost btn-sm">导出整库 Markdown</button>' +
      '        <button type="button" id="btnToggleM3Kb" class="text-link-btn">' + (localState.kbExpanded ? "收起 ▲" : "展开 ▼") + '</button>' +
      '      </div>' +
      '    </div>' +
      '    <div id="m3KbBody"' + (localState.kbExpanded ? "" : " hidden") + '>' +
      '      <div class="m3-kb-toolbar">' +
      '        <input type="search" id="m3KbSearchInput" class="input" value="' + esc(localState.kbQuery) + '" placeholder="按标题 / 原理 / 标签筛选已沉淀卡片..." aria-label="搜索个人知识沉淀库" />' +
      '      </div>' +
      '      <div id="m3KbList">' + buildKbListHtml(localState.kbQuery) + '</div>' +
      '      <div class="m3-kb-foot">本地持久存储（localStorage）· 预留全栈同步槽位：<code>/api/extract</code> · <code>/api/analyze</code> · <code>/api/knowledge</code></div>' +
      '    </div>' +
      '  </div>' +
      '</section>';

    container.innerHTML =
      analyzerCardHtml +
      '<div class="toolbar-row" style="margin-bottom:14px;">' +
      '  <span style="font-size:13px;color:var(--ink-2);">基于白盒确定性公式评估账号稳定性与转化效率，判断「垂直深耕单号」还是「1 主号 + N 矩阵赛马」。</span>' +
      pfTabs +
      '</div>' +
      '<div class="split-m3">' +
      '  <div class="comic-card is-data" style="padding:14px 12px;">' +
      '    <div class="card-head" style="padding:0 6px 8px;border-bottom:1px solid #ECEEF3;margin-bottom:8px;">' +
      '      <h3 class="card-title" style="font-size:14px;">对标博主</h3>' +
      '      <span style="font-size:11.5px;color:var(--ink-3);">共 ' + creators.length + ' 位</span>' +
      '    </div>' +
      '    <div class="creator-list">' + creatorsListHtml + '</div>' +
      '  </div>' +

      '  <div style="min-width:0;">' +
      verdictHtml +

      '    <div class="comic-card is-data">' +
      '      <div class="card-head">' +
      '        <h3 class="card-title">单条爆款作品精华提炼卡</h3>' +
      '        <select id="m3WorkSort" class="select" aria-label="排序爆款作品">' +
      '          <option value="completion"' + (localState.workSort === "completion" ? " selected" : "") + '>按完播率 Top</option>' +
      '          <option value="views"' + (localState.workSort === "views" ? " selected" : "") + '>按播放量 Top</option>' +
      '        </select>' +
      '      </div>' +
      '      <div class="grid-2" style="align-items:start;">' +
      '        <div style="display:flex;flex-direction:column;gap:8px;max-height:310px;overflow-y:auto;padding-right:4px;">' + workListHtml + '</div>' +
      '        <div>' + essenceHtml + '</div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    if (!report.insufficient) {
      Charts.renderRadarChart(container.querySelector("#m3RadarSlot"), report.dimensions);
      container.querySelector("#btnToggleEvidence").addEventListener("click", function () {
        localState.showEvidence = !localState.showEvidence;
        var dr = container.querySelector("#m3EvidenceDrawer");
        dr.hidden = !localState.showEvidence;
        this.textContent = localState.showEvidence ? "收起白盒判定依据 ▲" : "展开白盒判定依据 ▼";
      });
    }

    container.querySelectorAll("[data-m3-pf]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        Store.setGlobalPlatform(btn.getAttribute("data-m3-pf"));
      });
    });

    container.querySelectorAll("[data-pick-creator]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        localState.selectedAccount = btn.getAttribute("data-pick-creator");
        localState.selectedWorkId = null;
        render(container);
      });
    });

    container.querySelectorAll("[data-pick-work]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        localState.selectedWorkId = btn.getAttribute("data-pick-work");
        render(container);
      });
    });

    container.querySelector("#m3WorkSort").addEventListener("change", function (e) {
      localState.workSort = e.target.value;
      render(container);
    });

    var sendBtn = container.querySelector("#btnM3SendWorkM5");
    if (sendBtn && activeWork) {
      sendBtn.addEventListener("click", function () {
        Store.sendWorkToM5(activeWork.workId);
        Modules.switchTo("m5");
        global.SMW_APP.toast("任意门已将该爆款送至 M5 仿写发散", "ok");
      });
    }

    // -------------------- 视频链接即时分析台 & 个人知识沉淀库事件 --------------------
    function refreshKbListPartial() {
      var listEl = container.querySelector("#m3KbList");
      var badgeEl = container.querySelector("#m3KbCountBadge");
      var all = (Store && Store.listKnowledgeCards) ? Store.listKnowledgeCards() : [];
      if (badgeEl) badgeEl.textContent = all.length + " 张卡片";
      if (!listEl) return;
      listEl.innerHTML = buildKbListHtml(localState.kbQuery);
      listEl.querySelectorAll("[data-kb-del]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var cid = btn.getAttribute("data-kb-del");
          if (Store.removeKnowledgeCard(cid)) {
            global.SMW_APP.toast("已从知识库移除卡片", "ok");
            refreshKbListPartial();
            syncL3SaveButtonStates();
          }
        });
      });
      listEl.querySelectorAll("[data-kb-export]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var cid = btn.getAttribute("data-kb-export");
          var hit = Store.listKnowledgeCards().find(function (c) { return c.id === cid; });
          if (hit) {
            var md = Store.exportKnowledgeMarkdown(hit);
            downloadMarkdownFile(safeFilename(hit.title) + ".md", md);
            global.SMW_APP.toast("已导出单张知识卡片 Markdown", "ok");
          }
        });
      });
    }

    function syncL3SaveButtonStates() {
      var slotEl = container.querySelector("#m3AnalyzeResultSlot");
      if (!slotEl || !localState.urlResult || !localState.urlResult.deepAnalysis) return;
      var cards = localState.urlResult.deepAnalysis.l3KnowledgeCards || [];
      slotEl.querySelectorAll("[data-save-kcard]").forEach(function (btn) {
        var idx = Number(btn.getAttribute("data-save-kcard"));
        var card = cards[idx];
        var saved = card ? isCardSaved(card) : false;
        btn.disabled = saved;
        btn.textContent = saved ? "已入库 ✓" : "存入知识库";
        btn.classList.toggle("btn-green", saved);
        btn.classList.toggle("btn-primary", !saved);
      });
    }

    function bindResultSendBtn() {
      var focusBtn = container.querySelector("#btnFocusScriptInput");
      if (focusBtn) {
        focusBtn.addEventListener("click", function () {
          var sEl = container.querySelector("#m3ExtraScript");
          if (sEl) {
            sEl.focus();
            sEl.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        });
      }

      var aiBtn = container.querySelector("#btnM3EnhanceAI");
      if (aiBtn && localState.urlResult && localState.urlResult.ok) {
        aiBtn.addEventListener("click", async function () {
          var Adapter = global.SMW_ModelAdapter;
          var cfg = Adapter && Adapter.getConfig ? Adapter.getConfig() : null;
          if (!cfg || cfg.mode !== "openai_compatible" || !cfg.hasApiKeyInMemory) {
            global.SMW_APP.toast("请先配置外接模型与临时内存 API Key，再启用 AI 深度推理", "warn");
            if (global.SMW_APP && global.SMW_APP.openAiModal) global.SMW_APP.openAiModal();
            return;
          }
          var mySeq = Store.nextSeq();
          localState.enhancingAI = true;
          var slotEl = container.querySelector("#m3AnalyzeResultSlot");
          if (slotEl) slotEl.innerHTML = buildAnalyzeResultHtml(localState.urlResult);
          bindResultSendBtn();

          var activeText = localState.scriptText || (localState.urlResult.parsed && localState.urlResult.parsed.demoHit ? localState.urlResult.parsed.demoHit.sampleScript : "");
          var aiRes = await global.SMW_VideoAnalyzer.enhanceWithAI(localState.urlResult, activeText);
          if (Store.getState().buildSeq !== mySeq) return; // 递增序号锁防旧结果覆盖新结果
          localState.enhancingAI = false;
          if (aiRes && aiRes.ok && aiRes.result) {
            localState.urlResult = aiRes.result;
            global.SMW_APP.toast("已完成 AI 四层深度推理（" + (aiRes.model || "外部模型") + "）", "ok");
          } else {
            global.SMW_APP.toast((aiRes && aiRes.message) || "AI 推理未完成，已保留本地规则结果", "warn");
          }
          var curSlot = container.querySelector("#m3AnalyzeResultSlot");
          if (curSlot) curSlot.innerHTML = buildAnalyzeResultHtml(localState.urlResult);
          bindResultSendBtn();
        });
      }

      var slotNow = container.querySelector("#m3AnalyzeResultSlot");
      if (slotNow && localState.urlResult && localState.urlResult.deepAnalysis) {
        var kcList = localState.urlResult.deepAnalysis.l3KnowledgeCards || [];
        slotNow.querySelectorAll("[data-save-kcard]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var idx = Number(btn.getAttribute("data-save-kcard"));
            var card = kcList[idx];
            if (!card) return;
            var saveRes = Store.saveKnowledgeCard(card);
            if (saveRes.saved) {
              localState.kbExpanded = true;
              var kbBody = container.querySelector("#m3KbBody");
              var kbToggle = container.querySelector("#btnToggleM3Kb");
              if (kbBody) kbBody.hidden = false;
              if (kbToggle) kbToggle.textContent = "收起 ▲";
              global.SMW_APP.toast("已存入个人知识沉淀库", "ok");
            } else if (saveRes.duplicate) {
              global.SMW_APP.toast("该卡片已在知识库中（已自动去重）", "warn");
            }
            syncL3SaveButtonStates();
            refreshKbListPartial();
          });
        });
        slotNow.querySelectorAll("[data-export-kcard]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var idx = Number(btn.getAttribute("data-export-kcard"));
            var card = kcList[idx];
            if (!card) return;
            var md = Store.exportKnowledgeMarkdown(card);
            downloadMarkdownFile(safeFilename(card.title) + ".md", md);
            global.SMW_APP.toast("已导出知识卡片 Markdown", "ok");
          });
        });
      }

      var resSendBtn = container.querySelector("#btnM3AnalyzerSendM5");
      if (!resSendBtn || !localState.urlResult || !localState.urlResult.ok) return;
      resSendBtn.addEventListener("click", function () {
        var r = localState.urlResult;
        if (r.matchedWorkId) {
          Store.sendWorkToM5(r.matchedWorkId);
        } else {
          var created = Store.addHotspot({
            platform: r.parsed.platform === "unknown" ? "douyin" : r.parsed.platform,
            title: r.title,
            heatScore: 84,
            level: "新晋",
            niche: (r.genre && r.genre.id === "interview_exp") ? "职场效率" : "综合",
            angleHint: r.formula,
            summary: r.contentAnalysis ? r.contentAnalysis.coreMessage : "",
            tags: r.tags && r.tags.length ? r.tags : ["链接解析"],
            hookScript: r.scriptBeats ? r.scriptBeats.opening : "",
            beatOutline: r.beatOutline,
            origin: "manual"
          });
          if (created) Store.sendHotspotToM5(created.id);
        }
        Modules.switchTo("m5");
        global.SMW_APP.toast("已将该作品深度拆解结果送入 M5 仿写发散", "ok");
      });
    }

    var kbToggleBtn = container.querySelector("#btnToggleM3Kb");
    if (kbToggleBtn) {
      kbToggleBtn.addEventListener("click", function () {
        localState.kbExpanded = !localState.kbExpanded;
        var kbBody = container.querySelector("#m3KbBody");
        if (kbBody) kbBody.hidden = !localState.kbExpanded;
        kbToggleBtn.textContent = localState.kbExpanded ? "收起 ▲" : "展开 ▼";
      });
    }

    var kbSearchEl = container.querySelector("#m3KbSearchInput");
    if (kbSearchEl) {
      kbSearchEl.addEventListener("input", function (e) {
        localState.kbQuery = e.target.value;
        refreshKbListPartial();
      });
    }

    var kbExportAllBtn = container.querySelector("#btnExportAllKbMd");
    if (kbExportAllBtn) {
      kbExportAllBtn.addEventListener("click", function () {
        var all = Store.listKnowledgeCards();
        if (!all.length) {
          global.SMW_APP.toast("知识库为空，请先存入至少 1 张 L3 卡片", "warn");
          return;
        }
        var md = Store.exportKnowledgeMarkdown(all);
        downloadMarkdownFile("个人知识沉淀库_" + all.length + "张.md", md);
        global.SMW_APP.toast("已导出整库 Markdown（" + all.length + " 张卡片）", "ok");
      });
    }

    refreshKbListPartial();

    function runAnalyzerNow() {
      if (!global.SMW_VideoAnalyzer) return;
      var urlEl = container.querySelector("#m3VideoUrlInput");
      localState.urlInput = urlEl ? urlEl.value : "";
      var tEl = container.querySelector("#m3ExtraTitle");
      var dEl = container.querySelector("#m3ExtraDur");
      var sEl = container.querySelector("#m3ExtraScript");
      var lEl = container.querySelector("#m3ExtraLikes");
      var cEl = container.querySelector("#m3ExtraComments");
      var colEl = container.querySelector("#m3ExtraCollects");
      var shEl = container.querySelector("#m3ExtraShares");
      if (tEl) localState.customTitle = tEl.value;
      if (dEl) localState.durationSec = dEl.value;
      if (sEl) localState.scriptText = sEl.value;
      if (lEl) localState.likes = lEl.value;
      if (cEl) localState.comments = cEl.value;
      if (colEl) localState.collects = colEl.value;
      if (shEl) localState.shares = shEl.value;

      localState.urlResult = global.SMW_VideoAnalyzer.analyzeVideo({
        urlOrText: localState.urlInput,
        customTitle: localState.customTitle,
        durationSec: localState.durationSec,
        scriptText: localState.scriptText,
        metrics: {
          likes: localState.likes,
          comments: localState.comments,
          collects: localState.collects,
          shares: localState.shares
        }
      });
      var slotEl = container.querySelector("#m3AnalyzeResultSlot");
      if (slotEl) slotEl.innerHTML = buildAnalyzeResultHtml(localState.urlResult);
      bindResultSendBtn();
      if (localState.urlResult && localState.urlResult.ok) {
        global.SMW_APP.toast("解析完成：" + localState.urlResult.modeBadge, "ok");
      }
    }

    var analyzeBtn = container.querySelector("#btnM3AnalyzeVideo");
    if (analyzeBtn) analyzeBtn.addEventListener("click", runAnalyzerNow);

    var urlInputEl = container.querySelector("#m3VideoUrlInput");
    if (urlInputEl) {
      urlInputEl.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          runAnalyzerNow();
        }
      });
    }

    var extraBtn = container.querySelector("#btnToggleM3Extra");
    if (extraBtn) {
      extraBtn.addEventListener("click", function () {
        localState.showExtraInputs = !localState.showExtraInputs;
        var extraWrap = container.querySelector("#m3ExtraInputsWrap");
        if (extraWrap) extraWrap.hidden = !localState.showExtraInputs;
        extraBtn.textContent = localState.showExtraInputs ? "收起互动数据 ▲" : "+ 补填赞/评/藏/转互动数（可选）";
      });
    }

    container.querySelectorAll("[data-demo-url]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        var u = chip.getAttribute("data-demo-url");
        var inp = container.querySelector("#m3VideoUrlInput");
        if (inp) inp.value = u;
        localState.urlInput = u;
        localState.customTitle = "";
        localState.scriptText = "";
        runAnalyzerNow();
      });
    });

    bindResultSendBtn();

    if (global.SMW_M3_FOCUS_ANALYZER && urlInputEl) {
      global.SMW_M3_FOCUS_ANALYZER = false;
      setTimeout(function () { urlInputEl.focus(); }, 60);
    }
  }

  Modules.register({
    id: "m3",
    viewId: "view-m3",
    topbarTitle: "拆解与模式决策",
    topbarSubtitle: "M3 · 垂直深耕 vs 矩阵赛马 · 核心亮点",
    onEnter: render
  });

  Store.subscribe(function (_, reason) {
    if (Modules.getActiveId() === "m3" && (reason === "platform" || reason === "works")) {
      render(document.getElementById("view-m3"));
    }
  });
})(window);
