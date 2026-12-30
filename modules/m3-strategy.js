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
    workSort: "completion", // completion | views | gain
    showEvidence: false,
    creatorSearch: "",
    creatorSort: "samples", // samples | completion | gain
    compareAccount: "",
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

  function creatorBadgeHtml(c) {
    if (!c || c.insufficient || c.verdict === "insufficient") {
      return '<span class="tag tag-cream" style="font-size:10px;padding:0 6px;">样本&lt;3</span>';
    }
    if (c.verdict === "vertical") {
      return '<span class="tag tag-pink" style="font-size:10px;padding:0 6px;">垂直</span>';
    }
    if (c.verdict === "matrix") {
      return '<span class="tag tag-blue" style="font-size:10px;padding:0 6px;">矩阵</span>';
    }
    return '<span class="tag tag-steady" style="font-size:10px;padding:0 6px;">混合</span>';
  }

  function filterAndSortCreators(creators) {
    var q = String(localState.creatorSearch || "").trim().toLowerCase();
    var list = (creators || []).filter(function (c) {
      if (!q) return true;
      var hay = [c.accountName, c.niche, pfLabel(c.primaryPlatform), c.verdictBadge].join(" ").toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    return list.slice().sort(function (a, b) {
      if (localState.creatorSort === "completion") {
        return (b.medianCompletion || 0) - (a.medianCompletion || 0) || b.sampleCount - a.sampleCount;
      }
      if (localState.creatorSort === "gain") {
        return (b.avgFollowerGain || 0) - (a.avgFollowerGain || 0) || b.sampleCount - a.sampleCount;
      }
      return b.sampleCount - a.sampleCount || b.totalViews - a.totalViews;
    });
  }

  function buildCreatorListHtml(creators, activeAccount) {
    var visible = filterAndSortCreators(creators);
    if (!visible.length) {
      return '<div style="text-align:center;color:var(--ink-3);font-size:12px;padding:18px 8px;">未找到匹配的博主，试试清空搜索词。</div>';
    }
    return visible.map(function (c) {
      var isOn = c.accountName === activeAccount;
      return (
        '<button type="button" class="creator-item' + (isOn ? " is-active" : "") + '" data-pick-creator="' + esc(c.accountName) + '">' +
        '  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">' +
        '    <strong style="font-size:13.2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(c.accountName) + '</strong>' +
        '    ' + creatorBadgeHtml(c) +
        '  </div>' +
        '  <div style="font-size:11.3px;color:var(--ink-2);">' +
        '    ' + esc(pfLabel(c.primaryPlatform)) + ' · ' + esc(c.niche) + ' · ' + c.sampleCount + ' 条样本' +
        '  </div>' +
        '  <div class="tabular-nums" style="font-size:11.2px;color:var(--ink-3);font-weight:700;">' +
        '    中位完播 ' + c.medianCompletion + '% · 均涨粉 +' + c.avgFollowerGain +
        '  </div>' +
        '</button>'
      );
    }).join("");
  }

  function render(container) {
    if (!container) return;
    var works = Store.getFilteredWorks();
    var creators = Strategy.listCreators(works);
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
      '  <div id="m3KbBar" class="m3-kb-bar">' +
      '    <div class="m3-kb-bar-left">' +
      Chars.renderIcon("book", { size: 15 }) +
      '      <span>个人知识库已沉淀</span>' +
      '      <span id="m3KbCountBadge" class="tag tag-mint tabular-nums">' + kbListAll.length + ' 张卡片</span>' +
      '    </div>' +
      '    <div class="m3-kb-bar-right">' +
      '      <button type="button" id="btnExportAllKbMd" class="btn btn-ghost btn-sm">导出整库 MD</button>' +
      '      <button type="button" id="btnM3GotoM6" class="btn btn-cream btn-sm">前往 06 个人知识库管理 →</button>' +
      '    </div>' +
      '  </div>' +
      '</section>';

    var toolbarHtml =
      '<div class="toolbar-row" style="margin-bottom:14px;">' +
      '  <span style="font-size:13px;color:var(--ink-2);">基于白盒确定性公式评估账号稳定性与转化效率，判断「垂直深耕单号」还是「1 主号 + N 矩阵赛马」。</span>' +
      pfTabs +
      '</div>';

    var activeCreator = null;
    var activeWork = null;
    var report = null;
    var compareCreator = null;
    var compareReport = null;
    var essence = null;
    var lowerHtml = "";

    if (!creators.length) {
      lowerHtml =
        '<div class="comic-card is-cream m3-empty-box">' +
        Chars.renderAvatar("shinchan-confused", { size: 68, alt: "暂无样本" }) +
        '  <div style="font-weight:800;font-size:15px;margin-top:8px;">当前平台筛选下暂无对标博主数据</div>' +
        '  <div style="font-size:12.5px;color:var(--ink-2);margin-top:4px;">上半区「作品链接 & 四层深度分析台」仍可正常使用；如需查看博主诊断，请切回全部平台或前往 M2 导入数据。</div>' +
        '  <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px;">' +
        '    <button type="button" id="btnM3ResetPlatform" class="btn btn-primary btn-sm">切回全部平台</button>' +
        '    <button type="button" id="btnM3EmptyGotoM2" class="btn btn-ghost btn-sm">前往 M2 导入数据</button>' +
        '  </div>' +
        '</div>';
    } else {
      activeCreator = creators.find(function (c) { return c.accountName === localState.selectedAccount; }) || creators[0];
      localState.selectedAccount = activeCreator.accountName;
      Store.getState().lastCreatorKey = activeCreator.accountName;

      report = Strategy.evaluateCreator(activeCreator.works);

      var comparableCreators = creators.filter(function (c) {
        return c.accountName !== activeCreator.accountName && !c.insufficient && c.sampleCount >= 3;
      });
      compareCreator = comparableCreators.find(function (c) { return c.accountName === localState.compareAccount; }) || null;
      if (!compareCreator && localState.compareAccount) localState.compareAccount = "";
      compareReport = compareCreator ? Strategy.evaluateCreator(compareCreator.works) : null;
      if (compareReport && compareReport.insufficient) {
        compareCreator = null;
        compareReport = null;
      }

      var sortedWorks = activeCreator.works.slice().sort(function (a, b) {
        if (localState.workSort === "views") return (b.views || 0) - (a.views || 0);
        if (localState.workSort === "gain") return (b.followerGain || 0) - (a.followerGain || 0);
        return (b.completionRate || 0) - (a.completionRate || 0);
      });

      activeWork = sortedWorks.find(function (w) { return w.workId === localState.selectedWorkId; }) || sortedWorks[0];
      localState.selectedWorkId = activeWork ? activeWork.workId : null;
      essence = activeWork ? Strategy.extractWorkEssence(activeWork, activeCreator.works) : null;

      var creatorsListHtml = buildCreatorListHtml(creators, activeCreator.accountName);

      // 区 2：小样本保护 vs 完整白盒决策仪表盘
      var verdictHtml = "";
      if (report.insufficient) {
        verdictHtml =
          '<div class="comic-card m3-small-sample-card">' +
          Chars.renderAvatar("shinchan-confused", { size: 70, alt: "小样本保护" }) +
          '  <div style="flex:1;min-width:220px;">' +
          '    <span class="tag tag-steady" style="margin-bottom:6px;">小样本保护已触发</span>' +
          '    <h3 style="font-size:16px;font-weight:800;">暂不强行判定「矩阵 vs 垂直」模式</h3>' +
          '    <p style="font-size:12.8px;color:var(--ink-2);margin-top:4px;line-height:1.55;">' + esc(report.message) + ' 可直接查看下方「单条爆款作品精华拆解」，或切回全部平台汇总跨平台样本。</p>' +
          (Store.getState().globalPlatform !== "all"
            ? '<button type="button" id="btnM3ResetPlatformSmall" class="btn btn-cream btn-sm" style="margin-top:10px;">切回全部平台查看跨平台样本</button>'
            : '') +
          '  </div>' +
          '</div>';
      } else {
        var creatorKbCard = Strategy.buildCreatorKnowledgeCard ? Strategy.buildCreatorKnowledgeCard(report, activeCreator) : null;
        var creatorCardSaved = creatorKbCard ? isCardSaved(creatorKbCard) : false;

        var dimBars = report.dimensions.map(function (d, i) {
          var color = d.score >= 85 ? "#49B886" : d.score >= 70 ? "#2F8EE5" : d.score >= 55 ? "#E86658" : "#F5C451";
          var deltaHtml = "";
          if (compareReport && compareReport.dimensions && compareReport.dimensions[i]) {
            var cd = compareReport.dimensions[i];
            var diff = (d.score || 0) - (cd.score || 0);
            var cls = diff > 0 ? "is-pos" : (diff < 0 ? "is-neg" : "is-flat");
            deltaHtml = '<span class="m3-delta-pill ' + cls + '" title="对比 ' + esc(compareCreator.accountName) + '（' + cd.score + '分）">' + (diff > 0 ? "+" : "") + diff + '</span>';
          }
          return (
            '<div>' +
            '  <div class="dim-row-head">' +
            '    <span>' + esc(d.label) + '</span>' +
            '    <span class="tabular-nums" style="display:inline-flex;align-items:center;gap:6px;color:var(--ink-2);">' + d.score + ' 分' + deltaHtml + '</span>' +
            '  </div>' +
            '  <div class="energy-bar"><div class="energy-fill" style="width:' + d.score + '%;background-color:' + color + ';"></div></div>' +
            '</div>'
          );
        }).join("");

        var compareOptionsHtml =
          '<option value="">对比另一位博主（单人模式）</option>' +
          comparableCreators.map(function (c) {
            return '<option value="' + esc(c.accountName) + '"' + (localState.compareAccount === c.accountName ? " selected" : "") + '>vs ' + esc(c.accountName) + '（' + esc(c.verdictBadge) + '）</option>';
          }).join("");

        var compareStripHtml = (compareReport && compareCreator) ? (
          '<div class="m3-compare-strip">' +
          '  <span><strong>双博主对照：</strong>' + esc(activeCreator.accountName) + '（' + esc(report.badge) + ' · 中位完播 ' + report.stats.medianCompletion + '%）' +
          '  <strong style="color:var(--pink-text);margin:0 4px;">vs</strong>' +
          esc(compareCreator.accountName) + '（' + esc(compareReport.badge) + ' · 中位完播 ' + compareReport.stats.medianCompletion + '%）</span>' +
          '  <span class="tabular-nums" style="font-size:11.5px;color:var(--ink-2);">千播涨粉：' + report.stats.gainPer1k + ' vs ' + compareReport.stats.gainPer1k + '</span>' +
          '</div>'
        ) : '';

        var evidenceRows = report.dimensions.map(function (d) {
          return '<div style="margin-bottom:7px;"><strong>' + esc(d.label) + '（' + d.score + '分）：</strong><code>' + esc(d.formula) + '</code><div style="color:var(--ink-2);">实测输入：' + esc(d.rawText) + '</div></div>';
        }).join("");

        var checklistHtml = (report.playbookChecklist || []).map(function (it, idx) {
          return '<div class="act-item"><span class="act-dot">' + (idx + 1) + '</span><span>' + esc(it) + '</span></div>';
        }).join("");

        var vRatio = Math.max(15, Math.min(85, Math.round((report.verticalScore / ((report.verticalScore + report.matrixScore) || 1)) * 100)));

        verdictHtml =
          '<div class="verdict-hero is-' + report.verdict + '">' +
          '  <span class="washi-tape ' + (report.verdict === "vertical" ? "is-pink" : (report.verdict === "matrix" ? "is-blue" : "is-yellow")) + ' m3-verdict-tape" aria-hidden="true"></span>' +
          '  <div style="display:flex;align-items:center;gap:16px;min-width:0;flex:1;">' +
          '    <div class="rank-stamp is-' + report.verdict + '" title="流派等级">' + esc(report.rank) + '</div>' +
          '    <div style="min-width:0;flex:1;">' +
          '      <h2 style="font-size:19px;font-weight:800;">' + esc(report.verdictLabel) + '</h2>' +
          '      <div style="font-size:12.5px;color:var(--ink-2);margin-top:3px;line-height:1.5;">' + esc(report.summary) + '</div>' +
          '      <div style="display:flex;align-items:center;gap:10px;margin-top:9px;font-size:12px;font-weight:700;flex-wrap:wrap;">' +
          '        <span style="color:var(--pink-text);">垂直倾向 ' + report.verticalScore + '</span>' +
          '        <span class="v-compare-bar"><span style="width:' + vRatio + '%;"></span></span>' +
          '        <span style="color:var(--blue-text);">矩阵倾向 ' + report.matrixScore + '</span>' +
          '        <span style="color:var(--ink-3);font-weight:500;">（差值 ' + report.diff + '，阈值 ±' + report.threshold + '）</span>' +
          '      </div>' +
          '      <div class="m3-verdict-actions">' +
          '        <button type="button" id="btnM3SaveCreatorKb" class="btn btn-sm ' + (creatorCardSaved ? "btn-green" : "btn-primary") + '"' + (creatorCardSaved ? " disabled" : "") + '>' + Chars.renderIcon("book", { size: 13 }) + '<span>' + (creatorCardSaved ? "已存入 M6 ✓" : "存入 M6 知识库") + '</span></button>' +
          '        <button type="button" id="btnM3ExportStrategyMd" class="btn btn-ghost btn-sm">' + Chars.renderIcon("download", { size: 13 }) + '<span>导出诊断书 MD</span></button>' +
          '      </div>' +
          '    </div>' +
          '  </div>' +
          Chars.renderAvatar("shinchan", { size: 78, alt: "蜡笔小新竖大拇指" }) +
          '</div>' +

          '<div class="kpi-strip m3-kpi-strip">' +
          '  <div class="kpi-strip-item"><div class="kpi-label">粉丝总量（示例）</div><div class="kpi-value">' + (activeCreator.fansTotal >= 10000 ? (activeCreator.fansTotal / 10000).toFixed(1) + " 万" : activeCreator.fansTotal) + '</div><div class="kpi-sub">' + esc(activeCreator.niche) + '赛道</div></div>' +
          '  <div class="kpi-strip-item is-highlight"><div class="kpi-label">完播率中位数</div><div class="kpi-value tabular-nums" style="color:var(--blue-text);">' + activeCreator.medianCompletion + '%</div><div class="kpi-sub">抗极端爆款干扰</div></div>' +
          '  <div class="kpi-strip-item"><div class="kpi-label">单条平均涨粉</div><div class="kpi-value tabular-nums">+' + Number(activeCreator.avgFollowerGain).toLocaleString() + '</div><div class="kpi-sub">每千播转化 ' + report.stats.gainPer1k + ' 人</div></div>' +
          '  <div class="kpi-strip-item"><div class="kpi-label">入库分析样本</div><div class="kpi-value tabular-nums">' + activeCreator.sampleCount + ' 条</div><div class="kpi-sub">满足判定阈值 ≥ 3</div></div>' +
          '</div>' +

          '<div class="comic-card is-data" style="margin-bottom:16px;">' +
          '  <div class="card-head" style="margin-bottom:10px;">' +
          '    <div class="card-title-group"><h3 class="card-title">五维白盒评分构成</h3><span class="tag tag-blue">确定性公式</span></div>' +
          '    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '      <select id="m3CompareSelect" class="select" aria-label="对比另一位博主"' + (comparableCreators.length ? "" : " disabled") + ' style="font-size:12px;padding:4px 9px;">' + compareOptionsHtml + '</select>' +
          '      <button type="button" id="btnToggleEvidence" class="text-link-btn">' + (localState.showEvidence ? "收起白盒计算依据 ▲" : "展开白盒计算依据 ▼") + '</button>' +
          '    </div>' +
          '  </div>' +
          compareStripHtml +
          '  <div class="grid-2" style="align-items:center;">' +
          '    <div id="m3RadarSlot" style="min-height:240px;"></div>' +
          '    <div class="dim-bar-list">' + dimBars + '</div>' +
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
          '  <div class="tabular-nums" style="font-size:11px;color:var(--ink-3);">完播 ' + w.completionRate + '% · 播放 ' + Number(w.views).toLocaleString() + ' · 涨粉 +' + (w.followerGain || 0) + ' · ' + w.durationSec + 's</div>' +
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
        '    <div class="tabular-nums" style="font-size:12px;color:var(--ink-2);margin-top:4px;">' +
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
        '    <div class="tabular-nums" style="font-size:11.5px;color:var(--ink-2);margin-top:5px;">' +
        '      点赞 ' + essence.interactionBreakdown.likePct + '% · 评论 ' + essence.interactionBreakdown.commentPct + '% · 收藏 ' + essence.interactionBreakdown.collectPct + '% · 转发 ' + essence.interactionBreakdown.sharePct + '%' +
        '    </div>' +
        '  </div>' +
        '  <div class="comic-card is-cream" style="box-shadow:none;padding:10px 12px;font-size:12.5px;">' +
        '    <strong>可复用结构公式：</strong>' + esc(essence.formula) +
        '  </div>' +
        '  <div class="m3-work-actions">' +
        '    <button type="button" id="btnM3OpenWorkDrawer" class="btn btn-ghost btn-sm">' + Chars.renderIcon("edit", { size: 13 }) + '<span>复盘抽屉打标签</span></button>' +
        '    <button type="button" id="btnM3ExportWorkMd" class="btn btn-ghost btn-sm">' + Chars.renderIcon("download", { size: 13 }) + '<span>导出拆解 MD</span></button>' +
        '    <button type="button" id="btnM3SendWorkM5" class="btn btn-door btn-sm">' + Chars.renderAvatar("doraemon-door", { size: 17 }) + ' 一键送去 M5 仿写发散</button>' +
        '  </div>' +
        '</div>'
      ) : "";

      lowerHtml =
        '<div class="split-m3">' +
        '  <div class="comic-card is-data m3-creator-panel">' +
        '    <div class="card-head" style="padding:0 4px 8px;border-bottom:1px solid #ECEEF3;margin-bottom:8px;">' +
        '      <h3 class="card-title" style="font-size:14px;">对标博主</h3>' +
        '      <span id="m3CreatorCount" style="font-size:11.5px;color:var(--ink-3);">共 ' + creators.length + ' 位</span>' +
        '    </div>' +
        '    <div class="m3-creator-controls">' +
        '      <div class="m1-search-box" style="width:100%;">' +
        Chars.renderIcon("search", { size: 13 }) +
        '        <input id="m3CreatorSearch" class="m1-search-input" type="search" value="' + esc(localState.creatorSearch) + '" placeholder="搜博主 / 赛道 / 流派…" aria-label="搜索对标博主" style="width:100%;padding:5px 8px 5px 28px;font-size:12px;" />' +
        '      </div>' +
        '      <select id="m3CreatorSort" class="select" aria-label="排序对标博主" style="width:100%;font-size:12px;padding:4px 8px;">' +
        '        <option value="samples"' + (localState.creatorSort === "samples" ? " selected" : "") + '>排序：按样本数</option>' +
        '        <option value="completion"' + (localState.creatorSort === "completion" ? " selected" : "") + '>排序：按中位完播率</option>' +
        '        <option value="gain"' + (localState.creatorSort === "gain" ? " selected" : "") + '>排序：按单条均涨粉</option>' +
        '      </select>' +
        '    </div>' +
        '    <div id="m3CreatorList" class="creator-list">' + creatorsListHtml + '</div>' +
        '  </div>' +

        '  <div style="min-width:0;">' +
        verdictHtml +

        '    <div class="comic-card is-data">' +
        '      <div class="card-head">' +
        '        <h3 class="card-title">单条爆款作品精华提炼卡</h3>' +
        '        <select id="m3WorkSort" class="select" aria-label="排序爆款作品">' +
        '          <option value="completion"' + (localState.workSort === "completion" ? " selected" : "") + '>按完播率 Top</option>' +
        '          <option value="views"' + (localState.workSort === "views" ? " selected" : "") + '>按播放量 Top</option>' +
        '          <option value="gain"' + (localState.workSort === "gain" ? " selected" : "") + '>按涨粉 Top</option>' +
        '        </select>' +
        '      </div>' +
        '      <div class="grid-2" style="align-items:start;">' +
        '        <div style="display:flex;flex-direction:column;gap:8px;max-height:310px;overflow-y:auto;padding-right:4px;">' + workListHtml + '</div>' +
        '        <div>' + essenceHtml + '</div>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '</div>';
    }

    container.innerHTML = analyzerCardHtml + toolbarHtml + lowerHtml;

    /* -------------------- 事件绑定 -------------------- */
    container.querySelectorAll("[data-m3-pf]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        Store.setGlobalPlatform(btn.getAttribute("data-m3-pf"));
      });
    });

    var resetPfBtn = container.querySelector("#btnM3ResetPlatform");
    if (resetPfBtn) {
      resetPfBtn.addEventListener("click", function () {
        Store.setGlobalPlatform("all");
      });
    }
    var resetPfSmallBtn = container.querySelector("#btnM3ResetPlatformSmall");
    if (resetPfSmallBtn) {
      resetPfSmallBtn.addEventListener("click", function () {
        Store.setGlobalPlatform("all");
      });
    }
    var emptyGotoM2 = container.querySelector("#btnM3EmptyGotoM2");
    if (emptyGotoM2) {
      emptyGotoM2.addEventListener("click", function () {
        Modules.switchTo("m2");
      });
    }

    function bindCreatorClicks() {
      container.querySelectorAll("[data-pick-creator]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          localState.selectedAccount = btn.getAttribute("data-pick-creator");
          localState.selectedWorkId = null;
          if (localState.compareAccount === localState.selectedAccount) {
            localState.compareAccount = "";
          }
          render(container);
        });
      });
    }

    if (creators.length) {
      bindCreatorClicks();

      var creatorSearchEl = container.querySelector("#m3CreatorSearch");
      if (creatorSearchEl) {
        creatorSearchEl.addEventListener("input", function () {
          localState.creatorSearch = creatorSearchEl.value;
          var listEl = container.querySelector("#m3CreatorList");
          var cntEl = container.querySelector("#m3CreatorCount");
          var visible = filterAndSortCreators(creators);
          if (listEl) listEl.innerHTML = buildCreatorListHtml(creators, localState.selectedAccount);
          if (cntEl) cntEl.textContent = "显示 " + visible.length + " / " + creators.length + " 位";
          bindCreatorClicks();
        });
      }

      var creatorSortEl = container.querySelector("#m3CreatorSort");
      if (creatorSortEl) {
        creatorSortEl.addEventListener("change", function () {
          localState.creatorSort = creatorSortEl.value;
          var listEl = container.querySelector("#m3CreatorList");
          if (listEl) listEl.innerHTML = buildCreatorListHtml(creators, localState.selectedAccount);
          bindCreatorClicks();
        });
      }

      if (report && !report.insufficient) {
        var radarCompareOpts = (compareCreator && compareReport) ? {
          primaryLabel: activeCreator.accountName,
          label: compareCreator.accountName,
          dimensions: compareReport.dimensions
        } : null;
        Charts.renderRadarChart(container.querySelector("#m3RadarSlot"), report.dimensions, radarCompareOpts);

        var cmpSelect = container.querySelector("#m3CompareSelect");
        if (cmpSelect) {
          cmpSelect.addEventListener("change", function () {
            localState.compareAccount = cmpSelect.value;
            render(container);
          });
        }

        container.querySelector("#btnToggleEvidence").addEventListener("click", function () {
          localState.showEvidence = !localState.showEvidence;
          var dr = container.querySelector("#m3EvidenceDrawer");
          dr.hidden = !localState.showEvidence;
          this.textContent = localState.showEvidence ? "收起白盒计算依据 ▲" : "展开白盒计算依据 ▼";
        });

        var saveCreatorBtn = container.querySelector("#btnM3SaveCreatorKb");
        if (saveCreatorBtn) {
          saveCreatorBtn.addEventListener("click", function () {
            var card = Strategy.buildCreatorKnowledgeCard ? Strategy.buildCreatorKnowledgeCard(report, activeCreator) : null;
            if (!card) return;
            var res = Store.saveKnowledgeCard(card);
            if (res.saved) {
              global.SMW_APP.toast("已将博主诊断打法卡存入「06 个人知识库」", "ok");
            } else if (res.duplicate) {
              global.SMW_APP.toast("该博主诊断打法卡已在知识库中（已去重）", "warn");
            }
            saveCreatorBtn.disabled = true;
            saveCreatorBtn.classList.remove("btn-primary");
            saveCreatorBtn.classList.add("btn-green");
            saveCreatorBtn.innerHTML = Chars.renderIcon("book", { size: 13 }) + '<span>已存入 M6 ✓</span>';
            refreshKbBadge();
          });
        }

        var exportStrategyBtn = container.querySelector("#btnM3ExportStrategyMd");
        if (exportStrategyBtn) {
          exportStrategyBtn.addEventListener("click", function () {
            var md = global.SMW_TopicEngine && global.SMW_TopicEngine.exportStrategyMarkdown
              ? global.SMW_TopicEngine.exportStrategyMarkdown(report)
              : "";
            if (!md) return;
            downloadMarkdownFile(safeFilename(activeCreator.accountName + "_五维诊断书") + ".md", md);
            global.SMW_APP.toast("已导出博主五维白盒诊断书 Markdown", "ok");
          });
        }
      }

      container.querySelectorAll("[data-pick-work]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          localState.selectedWorkId = btn.getAttribute("data-pick-work");
          render(container);
        });
      });

      var workSortEl = container.querySelector("#m3WorkSort");
      if (workSortEl) {
        workSortEl.addEventListener("change", function (e) {
          localState.workSort = e.target.value;
          render(container);
        });
      }

      var openDrawerBtn = container.querySelector("#btnM3OpenWorkDrawer");
      if (openDrawerBtn && activeWork) {
        openDrawerBtn.addEventListener("click", function () {
          if (global.SMW_APP && global.SMW_APP.openWorkDrawer) {
            global.SMW_APP.openWorkDrawer(activeWork.workId);
          }
        });
      }

      var exportWorkBtn = container.querySelector("#btnM3ExportWorkMd");
      if (exportWorkBtn && essence) {
        exportWorkBtn.addEventListener("click", function () {
          var md = global.SMW_TopicEngine && global.SMW_TopicEngine.exportBreakdownMarkdown
            ? global.SMW_TopicEngine.exportBreakdownMarkdown(report, essence)
            : "";
          if (!md) return;
          downloadMarkdownFile(safeFilename(activeWork.workId + "_爆款拆解") + ".md", md);
          global.SMW_APP.toast("已导出单条爆款拆解 Markdown", "ok");
        });
      }

      var sendBtn = container.querySelector("#btnM3SendWorkM5");
      if (sendBtn && activeWork) {
        sendBtn.addEventListener("click", function () {
          Store.sendWorkToM5(activeWork.workId);
          Modules.switchTo("m5");
          global.SMW_APP.toast("任意门已将该爆款送至 M5 仿写发散", "ok");
        });
      }
    }

    // -------------------- 视频链接即时分析台 & 个人知识库快捷入口事件 --------------------
    function refreshKbBadge() {
      var badgeEl = container.querySelector("#m3KbCountBadge");
      var all = (Store && Store.listKnowledgeCards) ? Store.listKnowledgeCards() : [];
      if (badgeEl) badgeEl.textContent = all.length + " 张卡片";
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
              global.SMW_APP.toast("已存入「06 个人知识库」，可前往编辑与打钩复盘", "ok");
            } else if (saveRes.duplicate) {
              global.SMW_APP.toast("该卡片已在「06 个人知识库」中（已自动去重）", "warn");
            }
            syncL3SaveButtonStates();
            refreshKbBadge();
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

    var gotoM6Btn = container.querySelector("#btnM3GotoM6");
    if (gotoM6Btn) {
      gotoM6Btn.addEventListener("click", function () {
        Modules.switchTo("m6");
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

    refreshKbBadge();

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
