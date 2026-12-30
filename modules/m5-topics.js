/* ==========================================================================
   M5 完播+热度发散选题台 & 受众特色塑形 + 审核导出（modules/m5-topics.js）
   阶段 6 精修版特性：
   - 顶部轻量工作流状态条（选题来源 / 切回热点池 / 锚点锁定 / 门禁 X/3 进度）
   - 区 1：4 枚权重场景预设 + 局部刷新防脱手滑块 + 全 0 权重安全回退提示
   - 区 2：5 角度发散创意池（钩子/大纲/CTA 全可编辑 + Context Key 防切页丢稿 + 单卡复制/存入 M6）
   - 区 3：目标受众 → 动态账号特色塑形与锁定锚点卡（Enter 快捷套用）
   - 区 4：严守 3 项逐条人工复核门禁（细线 SVG 图标 + X/3 进度条），解锁 5 类本地文件导出
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var TopicEngine = global.SMW_TopicEngine;
  var Strategy = global.SMW_StrategyEngine;
  var Adapter = global.SMW_ModelAdapter;
  var Chars = global.SMW_Characters;
  var Modules = global.SMW_Modules;

  var isGenerating = false;
  var lastGenNote = "";

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function isCardSaved(card) {
    if (!card || !Store || typeof Store.listKnowledgeCards !== "function") return false;
    var key = (String(card.title || "").trim() + "|" + String(card.sourceTitle || "").trim()).toLowerCase();
    return Store.listKnowledgeCards().some(function (it) {
      return (String(it.title || "").trim() + "|" + String(it.sourceTitle || "").trim()).toLowerCase() === key;
    });
  }

  function getActiveTopicContext(rankedItems) {
    var st = Store.getState();
    var draft = st.m5Draft;
    if (draft.sourceType === "work" && draft.selectedWorkId) {
      var w = (st.works || []).find(function (x) { return x.workId === draft.selectedWorkId; });
      if (w) {
        return {
          type: "work",
          id: w.workId,
          label: "对标爆款仿写：" + w.workId,
          topicTitle: w.title,
          topicHint: "完播 " + w.completionRate + "% · 前3秒留存 " + w.retention3s + "% · 标签 " + (w.tags || []).join(" ")
        };
      }
    }
    var hs = (st.hotspots || []).find(function (h) { return h.id === draft.selectedHotspotId; }) || (rankedItems[0] && rankedItems[0].hotspot);
    if (hs) {
      return {
        type: "hotspot",
        id: hs.id,
        label: "热点灵感：" + hs.id,
        topicTitle: hs.title,
        topicHint: hs.angleHint || ""
      };
    }
    return { type: "custom", id: "default", label: "自定义选题", topicTitle: "本周内容策划选题", topicHint: "" };
  }

  function buildContextKey(ctx) {
    return [ctx.type || "custom", ctx.id || "", ctx.topicTitle || ""].join("|");
  }

  function ensureAnglesForContext(ctx, forceRefresh) {
    var draft = Store.getState().m5Draft;
    var curKey = buildContextKey(ctx);
    if (forceRefresh || !Array.isArray(draft.angles) || !draft.angles.length || draft.anglesContextKey !== curKey) {
      draft.angles = TopicEngine.buildOfflineAngles({
        topicTitle: ctx.topicTitle,
        topicHint: ctx.topicHint,
        audienceLabel: draft.audienceLabel
      });
      draft.anglesContextKey = curKey;
    }
  }

  function buildRankedListHtml(rankedItems, draft) {
    if (!rankedItems.length) {
      return '<div style="text-align:center;color:var(--ink-3);padding:18px;font-size:12.5px;">暂无热点候选，可前往 M1 热点池添加。</div>';
    }
    return rankedItems.slice(0, 6).map(function (item, idx) {
      var isSel = draft.sourceType === "hotspot" && item.hotspot.id === draft.selectedHotspotId;
      var p = item.weightedParts;
      var tot = item.totalScore || 1;
      return (
        '<div class="topic-rank-item' + (isSel ? " is-selected" : "") + '" data-pick-hs="' + esc(item.hotspot.id) + '">' +
        '  <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">' +
        '    <div style="font-weight:800;font-size:13px;line-height:1.35;">#' + (idx + 1) + ' ' + esc(item.hotspot.title) + '</div>' +
        '    <span class="tag tag-surge tabular-nums">' + item.totalScore + ' 分</span>' +
        '  </div>' +
        '  <div class="stacked-bar" style="height:10px;margin:8px 0 6px;">' +
        '    <div class="stacked-seg" style="width:' + Math.round((p.completion / tot) * 100) + '%;background:#0095E8;" title="完播特征 ' + p.completion + '"></div>' +
        '    <div class="stacked-seg" style="width:' + Math.round((p.heat / tot) * 100) + '%;background:#FF4D4F;" title="热点热度 ' + p.heat + '"></div>' +
        '    <div class="stacked-seg" style="width:' + Math.round((p.growth / tot) * 100) + '%;background:#20C997;" title="涨粉潜力 ' + p.growth + '"></div>' +
        '    <div class="stacked-seg" style="width:' + Math.round((p.efficiency / tot) * 100) + '%;background:#FFD43B;" title="制作效率 ' + p.efficiency + '"></div>' +
        '  </div>' +
        '  <div style="font-size:11.5px;color:var(--ink-2);">' + esc(item.evidenceText) + '</div>' +
        '</div>'
      );
    }).join("");
  }

  function buildWeightSumNoteHtml(wInfo) {
    if (wInfo.usedDefaultFallback) {
      return '<span style="color:#B83D32;font-weight:700;">原始权重合计为 0：已安全回退默认 40% / 35% / 15% / 10%（防除零错误）</span> · 点击下方选题切换发散对象';
    }
    return '原始权重合计：<strong class="tabular-nums">' + wInfo.rawSum + '</strong>（系统自动归一化至 100% 计算，防除零）· 点击下方选题切换发散对象';
  }

  function isPresetActive(weights, presetWeights) {
    return ["completion", "heat", "growth", "efficiency"].every(function (k) {
      return Number(weights[k] || 0) === Number(presetWeights[k] || 0);
    });
  }

  function copyTextToClipboard(text, okMsg) {
    function fallbackCopy() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;left:-9999px;top:0;";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      global.SMW_APP.toast(okMsg, "ok");
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        global.SMW_APP.toast(okMsg, "ok");
      }).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  function bindRankedClicks(container) {
    var st = Store.getState();
    var draft = st.m5Draft;
    container.querySelectorAll("[data-pick-hs]").forEach(function (el) {
      el.addEventListener("click", function () {
        draft.selectedHotspotId = el.getAttribute("data-pick-hs");
        draft.sourceType = "hotspot";
        var ranked = TopicEngine.rankTopics(st.hotspots || [], st.works || [], draft.weights).items;
        var ctx = getActiveTopicContext(ranked);
        ensureAnglesForContext(ctx, true);
        lastGenNote = "已切换热点并实时刷新 5 角度离线草稿。";
        render(container);
      });
    });
  }

  function updateWeightsAndRankingOnly(container) {
    var st = Store.getState();
    var draft = st.m5Draft;
    var rankedRes = TopicEngine.rankTopics(st.hotspots || [], st.works || [], draft.weights);
    var normPct = rankedRes.weights.pct;
    var presets = TopicEngine.WEIGHT_PRESETS || [];

    ["completion", "heat", "growth", "efficiency"].forEach(function (k) {
      var valEl = container.querySelector('[data-weight-val="' + k + '"]');
      if (valEl) {
        var v = draft.weights[k] !== undefined ? draft.weights[k] : 0;
        valEl.textContent = v + " (" + normPct[k] + "%)";
      }
    });

    container.querySelectorAll("[data-weight-preset]").forEach(function (btn) {
      var pid = btn.getAttribute("data-weight-preset");
      var hit = presets.find(function (p) { return p.id === pid; });
      btn.classList.toggle("is-active", Boolean(hit && isPresetActive(draft.weights, hit.weights)));
    });

    var noteEl = container.querySelector("#m5WeightSumNote");
    if (noteEl) noteEl.innerHTML = buildWeightSumNoteHtml(rankedRes.weights);

    var listEl = container.querySelector("#m5RankedList");
    if (listEl) {
      listEl.innerHTML = buildRankedListHtml(rankedRes.items, draft);
      bindRankedClicks(container);
    }
  }

  function render(container) {
    if (!container) return;
    var st = Store.getState();
    var draft = st.m5Draft;
    var topicRules = (Rules && Rules.TOPIC_RULES) || {};
    var weightMeta = topicRules.weightMeta || [];
    var presets = TopicEngine.WEIGHT_PRESETS || [];
    var rankedRes = TopicEngine.rankTopics(st.hotspots || [], st.works || [], draft.weights);
    var rankedItems = rankedRes.items;
    var normPct = rankedRes.weights.pct;
    var ctx = getActiveTopicContext(rankedItems);

    ensureAnglesForContext(ctx, false);

    var anchor = draft.lockedAnchor && draft.lockedAnchor.audienceLabel === draft.audienceLabel
      ? draft.lockedAnchor
      : TopicEngine.buildAudienceAnchor(draft.audienceLabel, st.works || []);
    var isAnchorLocked = Boolean(draft.lockedAnchor);
    var gates = topicRules.reviewGates || [];
    var checkedCount = gates.filter(function (g) { return Boolean(draft.reviewChecks[g.id]); }).length;
    var unlocked = Store.isReviewUnlocked();

    // 区 1：预设胶囊 + 滑块 + 排行列表
    var presetBtnsHtml = presets.map(function (p) {
      var on = isPresetActive(draft.weights, p.weights);
      return '<button type="button" class="pill-btn' + (on ? " is-active" : "") + '" data-weight-preset="' + esc(p.id) + '" title="' + esc(p.desc) + '">' + esc(p.label) + '</button>';
    }).join("");

    var slidersHtml = weightMeta.map(function (wm) {
      var val = draft.weights[wm.key] !== undefined ? draft.weights[wm.key] : 0;
      return (
        '<div class="slider-row" title="' + esc(wm.hint) + '">' +
        '  <span style="font-size:12px;font-weight:700;">' + esc(wm.label) + '</span>' +
        '  <input class="comic-range" type="range" min="0" max="100" step="5" value="' + val + '" data-weight-key="' + esc(wm.key) + '" style="accent-color:' + wm.color + ';" />' +
        '  <span class="tabular-nums m5-weight-val" data-weight-val="' + esc(wm.key) + '">' + val + ' (' + normPct[wm.key] + '%)</span>' +
        '</div>'
      );
    }).join("");

    // 区 2：5 角度发散卡片（钩子 / 大纲 / CTA 全可编辑 + 单卡复制 & 存入 M6）
    var anglesHtml = draft.angles.map(function (ang, idx) {
      var angCard = TopicEngine.buildAngleKnowledgeCard(ctx, ang, anchor);
      var angSaved = angCard ? isCardSaved(angCard) : false;
      return (
        '<div class="angle-card">' +
        '  <div class="m5-angle-head">' +
        '    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
        '      <span class="tag" style="background:' + esc(ang.badgeColor || "#0095E8") + ';border-color:transparent;color:#FFFFFF;">' + esc(ang.angleName) + '</span>' +
        '      <span style="font-size:11px;color:var(--ink-3);">编辑后切页不丢失</span>' +
        '    </div>' +
        '    <div class="m5-angle-actions">' +
        '      <button type="button" class="btn btn-sm btn-ghost m5-mini-btn" data-copy-ang="' + idx + '">' + Chars.renderIcon("copy", { size: 12 }) + ' 复制脚本</button>' +
        '      <button type="button" class="btn btn-sm ' + (angSaved ? "btn-green" : "btn-cream") + ' m5-mini-btn" data-save-ang="' + idx + '"' + (angSaved ? " disabled" : "") + '>' + (angSaved ? "已存 M6 ✓" : "存入 M6") + '</button>' +
        '    </div>' +
        '  </div>' +
        '  <label class="m5-field-label">前 3 秒钩子' +
        '    <textarea class="textarea" rows="2" data-ang-idx="' + idx + '" data-ang-field="hook" style="width:100%;margin-top:3px;">' + esc(ang.hook) + '</textarea>' +
        '  </label>' +
        '  <label class="m5-field-label">节奏大纲' +
        '    <textarea class="textarea" rows="2" data-ang-idx="' + idx + '" data-ang-field="outline" style="width:100%;margin-top:3px;">' + esc(ang.outline) + '</textarea>' +
        '  </label>' +
        '  <label class="m5-field-label">结尾引导（CTA）' +
        '    <input class="input" type="text" data-ang-idx="' + idx + '" data-ang-field="cta" value="' + esc(ang.cta) + '" style="width:100%;margin-top:3px;font-size:12.5px;" />' +
        '  </label>' +
        '</div>'
      );
    }).join("");

    // 区 3：目标受众预设与特色锚点
    var presetBtns = (topicRules.audiencePresets || []).map(function (p) {
      return '<button type="button" class="pill-btn' + (draft.audienceLabel === p.label ? " is-active" : "") + '" data-aud-preset="' + esc(p.label) + '">' + esc(p.label) + '</button>';
    }).join("");

    // 区 4：3 项逐条人工复核门禁（绝不提供一键全选绕过）
    var gatesHtml = gates.map(function (g) {
      var chk = Boolean(draft.reviewChecks[g.id]);
      return (
        '<label class="gate-item' + (chk ? " is-checked" : "") + '">' +
        '  <input type="checkbox" data-gate-id="' + esc(g.id) + '"' + (chk ? " checked" : "") + ' />' +
        '  <div style="flex:1;min-width:0;">' +
        '    <div class="m5-gate-title">' +
        (chk ? '<span class="m5-gate-icon">' + Chars.renderIcon("check", { size: 12 }) + '</span>' : '') +
        '      <span>' + esc(g.label) + '</span>' +
        '    </div>' +
        '    <div style="font-size:11.5px;color:var(--ink-2);margin-top:2px;">' + esc(g.desc) + '</div>' +
        '  </div>' +
        '</label>'
      );
    }).join("");

    var gatePct = gates.length ? Math.round((checkedCount / gates.length) * 100) : 0;

    container.innerHTML =
      /* 顶部轻量工作流状态条 */
      '<div class="m5-head-bar">' +
      '  <div class="m5-head-left">' +
      '    <span class="tag tag-blue">当前来源：' + esc(ctx.label) + '</span>' +
      (ctx.type === "work" ? '<button type="button" id="btnM5SwitchHotspot" class="btn btn-sm btn-ghost m5-mini-btn">切回热点池</button>' : '') +
      '    <span class="tag ' + (isAnchorLocked ? "tag-mint" : "tag-cream") + '">' + (isAnchorLocked ? "已锁定受众：" + esc(anchor.audienceLabel) : "受众锚点未锁定") + '</span>' +
      '    <span class="tag ' + (unlocked ? "tag-mint" : "tag-steady") + ' tabular-nums">人工门禁：' + checkedCount + ' / ' + gates.length + (unlocked ? " 已解锁" : "") + '</span>' +
      '  </div>' +
      '  <div class="m5-head-right">' +
      '    <button type="button" id="btnM5GotoM6" class="btn btn-sm btn-ghost">' + Chars.renderIcon("book", { size: 13 }) + ' 管理 M6 知识库</button>' +
      '  </div>' +
      '</div>' +

      '<div class="split-m5">' +
      '  <div style="display:flex;flex-direction:column;gap:18px;min-width:0;">' +
      '    <div class="comic-card is-data">' +
      '      <div class="card-head">' +
      '        <div class="card-title-group">' + Chars.renderAvatar("shinchan-chocobi", { size: 30, alt: "权重排序" }) + '<h3 class="card-title">区 1 · 完播 + 热度权重实时排序</h3></div>' +
      '        <button type="button" id="btnResetWeights" class="btn btn-sm btn-ghost">恢复 40/35/15/10</button>' +
      '      </div>' +
      '      <div class="m5-preset-row">' +
      '        <span style="font-size:11.5px;color:var(--ink-3);font-weight:700;">场景预设：</span>' +
      '        <div class="seg-tabs">' + presetBtnsHtml + '</div>' +
      '      </div>' +
      '      <div>' + slidersHtml + '</div>' +
      '      <div id="m5WeightSumNote" style="font-size:11.5px;color:var(--ink-3);margin:4px 0 10px;">' + buildWeightSumNoteHtml(rankedRes.weights) + '</div>' +
      '      <div id="m5RankedList">' + buildRankedListHtml(rankedItems, draft) + '</div>' +
      '    </div>' +

      '    <div class="comic-card is-data">' +
      '      <div class="card-head">' +
      '        <div class="card-title-group">' + Chars.renderAvatar("shinchan", { size: 30, alt: "发散创意" }) + '<div><h3 class="card-title">区 2 · 无约束 5 角度发散创意池</h3><div class="card-sub">' + esc(ctx.label + " — " + ctx.topicTitle.slice(0, 26)) + '</div></div></div>' +
      '        <button type="button" id="btnGenerateAngles" class="btn btn-sm btn-primary"' + (isGenerating ? " disabled" : "") + '>' + (isGenerating ? "发散生成中…" : "↻ 重新发散 5 角度") + '</button>' +
      '      </div>' +
      (lastGenNote ? '<div class="notice-banner is-info" style="padding:8px 12px;margin-bottom:12px;">' + esc(lastGenNote) + '</div>' : "") +
      '      <div style="display:flex;flex-direction:column;gap:10px;">' + anglesHtml + '</div>' +
      '    </div>' +
      '  </div>' +

      '  <div style="display:flex;flex-direction:column;gap:18px;min-width:0;">' +
      '    <div class="comic-card is-flat">' +
      '      <div class="card-head">' +
      '        <div class="card-title-group">' + Chars.renderAvatar("maruko-hat", { size: 30, alt: "受众锚点" }) + '<h3 class="card-title">区 3 · 受众特色锚点塑形</h3></div>' +
      '        <button type="button" id="btnLockAnchor" class="btn btn-sm ' + (isAnchorLocked ? "btn-green" : "btn-yellow") + '">' + (isAnchorLocked ? "已锁定锚点 ✓" : "锁定此锚点") + '</button>' +
      '      </div>' +
      '      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' + presetBtns + '</div>' +
      '      <div style="display:flex;gap:8px;margin-bottom:12px;">' +
      '        <input id="m5CustomAudience" class="input" type="text" placeholder="输入自定义受众标签（如：新手宝妈）" style="flex:1;" />' +
      '        <button type="button" id="btnApplyCustomAud" class="btn btn-sm">套用</button>' +
      '      </div>' +
      '      <div class="comic-card is-cream" style="box-shadow:none;padding:12px;font-size:12.5px;display:flex;flex-direction:column;gap:7px;">' +
      '        <div><span class="tag tag-blue">目标受众：' + esc(anchor.audienceLabel) + '</span></div>' +
      '        <div><strong>核心痛点：</strong>' + esc(anchor.painPoint) + '</div>' +
      '        <div><strong>记忆钩子：</strong>' + esc(anchor.hookStyle) + '</div>' +
      '        <div><strong>视觉/剪辑节奏：</strong>' + esc(anchor.rhythm) + '</div>' +
      '        <div><strong>系列栏目建议：</strong>' + (anchor.seriesNames || []).map(function (s) { return '<span class="tag tag-cream" style="margin-right:4px;margin-top:3px;">' + esc(s) + '</span>'; }).join("") + '</div>' +
      '      </div>' +
      '    </div>' +

      '    <div class="comic-card export-panel' + (unlocked ? " is-unlocked" : "") + '">' +
      '      <div class="card-head">' +
      '        <div class="card-title-group">' +
      Chars.renderAvatar(unlocked ? "doraemon-bell" : "maruko-flower", { size: 34, alt: "门禁状态" }) +
      '          <div>' +
      '            <h3 class="card-title">区 4 · 人工确认门禁 & 多格式导出</h3>' +
      '            <div class="card-sub">' + (unlocked ? "门禁已解锁！可下载 5 类本地交付物" : "默认锁定：请逐项勾满下方 3 项人工复核后解锁") + '</div>' +
      '          </div>' +
      '        </div>' +
      '        <span class="tag ' + (unlocked ? "tag-mint" : "tag-cream") + ' tabular-nums">' + (unlocked ? "已解锁 3/3" : ("已核 " + checkedCount + "/" + gates.length)) + '</span>' +
      '      </div>' +
      '      <div class="m5-gate-bar"><span style="width:' + gatePct + '%;"></span></div>' +
      '      <div>' + gatesHtml + '</div>' +
      '      <div class="export-grid">' +
      '        <button type="button" class="btn btn-sm btn-primary m5-export-wide" id="btnExpAnglesMd"' + (unlocked ? "" : " disabled") + '>' + Chars.renderIcon("download", { size: 13 }) + ' 5 角度脚本创意包 .md</button>' +
      '        <button type="button" class="btn btn-sm btn-blue" id="btnExpScheduleCsv"' + (unlocked ? "" : " disabled") + '>周排期表 .csv</button>' +
      '        <button type="button" class="btn btn-sm btn-yellow" id="btnExpSnapshotJson"' + (unlocked ? "" : " disabled") + '>数据快照 .json</button>' +
      '        <button type="button" class="btn btn-sm" id="btnExpBreakdown"' + (unlocked ? "" : " disabled") + '>拆解报告 .md</button>' +
      '        <button type="button" class="btn btn-sm" id="btnExpStrategy"' + (unlocked ? "" : " disabled") + '>决策建议书 .md</button>' +
      '      </div>' +
      '      <div style="font-size:11px;color:var(--ink-2);margin-top:8px;">提示：<code>周度内容排期表.csv</code> 与各 <code>.md</code> 均前置 <code>UTF-8 BOM</code>，Excel 与腾讯 ima 导入不乱码。</div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    /* -------------------- 事件绑定 -------------------- */
    var switchHsBtn = container.querySelector("#btnM5SwitchHotspot");
    if (switchHsBtn) {
      switchHsBtn.addEventListener("click", function () {
        draft.sourceType = "hotspot";
        if (!draft.selectedHotspotId && rankedItems[0]) {
          draft.selectedHotspotId = rankedItems[0].hotspot.id;
        }
        var nextCtx = getActiveTopicContext(rankedItems);
        ensureAnglesForContext(nextCtx, true);
        lastGenNote = "已切回热点池并刷新 5 角度创意草稿。";
        render(container);
      });
    }

    var gotoM6Btn = container.querySelector("#btnM5GotoM6");
    if (gotoM6Btn) {
      gotoM6Btn.addEventListener("click", function () {
        Modules.switchTo("m6");
      });
    }

    // 滑块事件：局部刷新，绝不销毁 DOM 导致脱手失焦
    container.querySelectorAll("[data-weight-key]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        draft.weights[inp.getAttribute("data-weight-key")] = Number(inp.value) || 0;
        updateWeightsAndRankingOnly(container);
      });
    });

    // 权重场景预设按钮
    container.querySelectorAll("[data-weight-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-weight-preset");
        var hit = presets.find(function (p) { return p.id === pid; });
        if (!hit) return;
        draft.weights = Object.assign({}, hit.weights);
        container.querySelectorAll("[data-weight-key]").forEach(function (inp) {
          var k = inp.getAttribute("data-weight-key");
          if (draft.weights[k] !== undefined) inp.value = draft.weights[k];
        });
        updateWeightsAndRankingOnly(container);
        global.SMW_APP.toast("已切换权重预设：" + hit.label + "（" + hit.desc + "）", "ok");
      });
    });

    container.querySelector("#btnResetWeights").addEventListener("click", function () {
      draft.weights = Object.assign({}, topicRules.defaultWeights);
      container.querySelectorAll("[data-weight-key]").forEach(function (inp) {
        var k = inp.getAttribute("data-weight-key");
        if (draft.weights[k] !== undefined) inp.value = draft.weights[k];
      });
      updateWeightsAndRankingOnly(container);
    });

    // 排行榜选题点击
    bindRankedClicks(container);

    // 触发重新发散（带 buildSeq 异步防覆盖锁）
    container.querySelector("#btnGenerateAngles").addEventListener("click", async function () {
      var seq = Store.nextSeq();
      isGenerating = true;
      render(container);
      var res = await Adapter.generateTopicAngles({
        topicTitle: ctx.topicTitle,
        topicHint: ctx.topicHint,
        audienceLabel: draft.audienceLabel
      });
      if (seq !== Store.getState().buildSeq) return;
      isGenerating = false;
      draft.angles = res.angles || [];
      draft.anglesContextKey = buildContextKey(ctx);
      lastGenNote = res.fallbackReason
        ? res.fallbackReason
        : ("生成完成 · 来源：" + (res.source === "openai_compatible" ? "外接模型 " + res.meta.model : "离线发散模板"));
      global.SMW_APP.toast(res.fallbackReason ? "已自动降级为离线模板" : "已重新生成 5 张切入角度创意卡", res.fallbackReason ? "warn" : "ok");
      render(container);
    });

    // 行内编辑角度卡（钩子 / 大纲 / CTA 全部实时回写草稿）
    container.querySelectorAll("[data-ang-idx]").forEach(function (el) {
      el.addEventListener("input", function () {
        var i = Number(el.getAttribute("data-ang-idx"));
        var f = el.getAttribute("data-ang-field");
        if (draft.angles[i]) draft.angles[i][f] = el.value;
      });
    });

    // 单卡复制脚本
    container.querySelectorAll("[data-copy-ang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-copy-ang"));
        var ang = draft.angles[idx];
        if (!ang) return;
        var text =
          "【" + ang.angleName + "】" + ctx.topicTitle + "\n" +
          "前3秒钩子：" + ang.hook + "\n" +
          "节奏大纲：" + ang.outline + "\n" +
          "结尾引导（CTA）：" + ang.cta;
        copyTextToClipboard(text, "已复制「" + ang.angleName + "」脚本");
      });
    });

    // 单卡存入 M6 个人知识库
    container.querySelectorAll("[data-save-ang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-save-ang"));
        var ang = draft.angles[idx];
        var card = TopicEngine.buildAngleKnowledgeCard(ctx, ang, anchor);
        if (!card) return;
        var res = Store.saveKnowledgeCard(card);
        if (res.saved) {
          global.SMW_APP.toast("已将「" + ang.angleName + "」脚本卡存入 06 个人知识库", "ok");
        } else if (res.duplicate) {
          global.SMW_APP.toast("该脚本卡已在个人知识库中（已去重）", "warn");
        }
        btn.disabled = true;
        btn.classList.remove("btn-cream");
        btn.classList.add("btn-green");
        btn.textContent = "已存 M6 ✓";
      });
    });

    // 受众预设与自定义（支持 Enter 快捷套用）
    container.querySelectorAll("[data-aud-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        draft.audienceLabel = btn.getAttribute("data-aud-preset");
        if (draft.lockedAnchor && draft.lockedAnchor.audienceLabel !== draft.audienceLabel) {
          Store.setLockedAnchor(null);
        }
        render(container);
      });
    });

    function applyCustomAudience() {
      var v = String(container.querySelector("#m5CustomAudience").value || "").trim();
      if (!v) return;
      draft.audienceLabel = v;
      Store.setLockedAnchor(null);
      render(container);
    }

    container.querySelector("#btnApplyCustomAud").addEventListener("click", applyCustomAudience);
    container.querySelector("#m5CustomAudience").addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        applyCustomAudience();
      }
    });

    container.querySelector("#btnLockAnchor").addEventListener("click", function () {
      if (isAnchorLocked) {
        Store.setLockedAnchor(null);
        global.SMW_APP.toast("已解除锚点锁定", "ok");
      } else {
        Store.setLockedAnchor(TopicEngine.buildAudienceAnchor(draft.audienceLabel, st.works || []));
        global.SMW_APP.toast("已锁定「" + draft.audienceLabel + "」账号特色锚点", "ok");
      }
      render(container);
    });

    // 门禁勾选
    container.querySelectorAll("[data-gate-id]").forEach(function (cb) {
      cb.addEventListener("change", function () {
        Store.setReviewCheck(cb.getAttribute("data-gate-id"), cb.checked);
        if (Store.isReviewUnlocked()) {
          global.SMW_APP.toast("3 项人工复核已完成，导出区已解锁！", "ok");
        }
        render(container);
      });
    });

    // 5 类导出（双重门禁守卫）
    function guardExport(fn) {
      if (!Store.isReviewUnlocked()) {
        global.SMW_APP.toast("请先勾选全部 3 项人工复核确认项", "warn");
        return;
      }
      fn();
    }

    function getCurrentCreatorReport() {
      var key = st.lastCreatorKey || (st.works[0] && st.works[0].accountName);
      var cWorks = (st.works || []).filter(function (w) { return w.accountName === key; });
      return Strategy.evaluateCreator(cWorks.length ? cWorks : st.works.slice(0, 5));
    }

    container.querySelector("#btnExpAnglesMd").addEventListener("click", function () {
      guardExport(function () {
        var md = TopicEngine.exportAnglesMarkdown(ctx, draft.angles, anchor);
        TopicEngine.triggerDownload("5角度脚本创意包.md", md, "text/markdown;charset=utf-8");
        global.SMW_APP.toast("已导出：5角度脚本创意包.md（带 UTF-8 BOM）", "ok");
      });
    });

    container.querySelector("#btnExpBreakdown").addEventListener("click", function () {
      guardExport(function () {
        var rep = getCurrentCreatorReport();
        var w = (draft.selectedWorkId && st.works.find(function (x) { return x.workId === draft.selectedWorkId; })) || st.works[0];
        var ess = Strategy.extractWorkEssence(w, st.works);
        TopicEngine.triggerDownload("博主作品拆解报告.md", "\uFEFF" + TopicEngine.exportBreakdownMarkdown(rep, ess), "text/markdown;charset=utf-8");
        global.SMW_APP.toast("已导出：博主作品拆解报告.md", "ok");
      });
    });

    container.querySelector("#btnExpStrategy").addEventListener("click", function () {
      guardExport(function () {
        var rep = getCurrentCreatorReport();
        TopicEngine.triggerDownload("矩阵垂直决策建议书.md", "\uFEFF" + TopicEngine.exportStrategyMarkdown(rep), "text/markdown;charset=utf-8");
        global.SMW_APP.toast("已导出：矩阵垂直决策建议书.md", "ok");
      });
    });

    container.querySelector("#btnExpScheduleCsv").addEventListener("click", function () {
      guardExport(function () {
        var csv = TopicEngine.exportScheduleCsv(rankedItems, draft.angles, anchor);
        TopicEngine.triggerDownload("周度内容排期表.csv", csv, "text/csv;charset=utf-8");
        global.SMW_APP.toast("已导出：周度内容排期表.csv（已带 UTF-8 BOM）", "ok");
      });
    });

    container.querySelector("#btnExpSnapshotJson").addEventListener("click", function () {
      guardExport(function () {
        var json = TopicEngine.exportSnapshotJson(st);
        TopicEngine.triggerDownload("项目数据快照.json", json, "application/json;charset=utf-8");
        global.SMW_APP.toast("已导出：项目数据快照.json", "ok");
      });
    });
  }

  Modules.register({
    id: "m5",
    viewId: "view-m5",
    topbarTitle: "选题发散与导出",
    topbarSubtitle: "M5 · 权重排序 · 5 角度发散 · 3 项人工复核解锁导出",
    onEnter: function (el) {
      // 仅当切换了新选题上下文时才刷新草稿，切页回来保留用户的手工编辑
      var st = Store.getState();
      var ranked = TopicEngine.rankTopics(st.hotspots || [], st.works || [], st.m5Draft.weights).items;
      var ctx = getActiveTopicContext(ranked);
      ensureAnglesForContext(ctx, false);
      render(el);
    }
  });
})(window);
