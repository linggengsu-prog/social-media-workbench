/* ==========================================================================
   M5 完播+热度发散选题台 & 受众特色塑形 + 审核导出（modules/m5-topics.js）
   包含 4 大分区：
   - 区 1：4 根权重滑块实时重排高潜选题评分卡
   - 区 2：无约束 5 角度发散创意池（离线即用 / 可选 AI API + buildSeq 锁 + 直接编辑）
   - 区 3：目标受众 → 动态账号特色塑形与锁定锚点卡
   - 区 4：3 项人工复核门禁全部勾选后解锁 4 类本地文件导出（CSV 带 UTF-8 BOM）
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

  function getActiveTopicContext(rankedItems) {
    var st = Store.getState();
    var draft = st.m5Draft;
    if (draft.sourceType === "work" && draft.selectedWorkId) {
      var w = (st.works || []).find(function (x) { return x.workId === draft.selectedWorkId; });
      if (w) {
        return {
          type: "work",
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
        label: "热点灵感：" + hs.id,
        topicTitle: hs.title,
        topicHint: hs.angleHint || ""
      };
    }
    return { type: "custom", label: "自定义选题", topicTitle: "本周内容策划选题", topicHint: "" };
  }

  function render(container) {
    if (!container) return;
    var st = Store.getState();
    var draft = st.m5Draft;
    var topicRules = (Rules && Rules.TOPIC_RULES) || {};
    var weightMeta = topicRules.weightMeta || [];
    var rankedRes = TopicEngine.rankTopics(st.hotspots || [], st.works || [], draft.weights);
    var rankedItems = rankedRes.items;
    var normPct = rankedRes.weights.pct;
    var ctx = getActiveTopicContext(rankedItems);

    if (!draft.angles || !draft.angles.length) {
      draft.angles = TopicEngine.buildOfflineAngles({
        topicTitle: ctx.topicTitle,
        topicHint: ctx.topicHint,
        audienceLabel: draft.audienceLabel
      });
    }

    var anchor = draft.lockedAnchor && draft.lockedAnchor.audienceLabel === draft.audienceLabel
      ? draft.lockedAnchor
      : TopicEngine.buildAudienceAnchor(draft.audienceLabel, st.works || []);
    var isAnchorLocked = Boolean(draft.lockedAnchor);
    var unlocked = Store.isReviewUnlocked();

    // 区 1：滑块 + 排行列表
    var slidersHtml = weightMeta.map(function (wm) {
      var val = draft.weights[wm.key] !== undefined ? draft.weights[wm.key] : 0;
      return (
        '<div class="slider-row" title="' + esc(wm.hint) + '">' +
        '  <span style="font-size:12px;font-weight:700;">' + esc(wm.label) + '</span>' +
        '  <input class="comic-range" type="range" min="0" max="100" step="5" value="' + val + '" data-weight-key="' + esc(wm.key) + '" style="accent-color:' + wm.color + ';" />' +
        '  <span class="tabular-nums" style="font-size:12px;font-weight:800;text-align:right;">' + val + ' (' + normPct[wm.key] + '%)</span>' +
        '</div>'
      );
    }).join("");

    var rankedHtml = rankedItems.slice(0, 6).map(function (item, idx) {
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
        '  <div style="font-size:11.5px;color:var(--ink-soft);">' + esc(item.evidenceText) + '</div>' +
        '</div>'
      );
    }).join("");

    // 区 2：5 角度发散卡片（可编辑）
    var anglesHtml = draft.angles.map(function (ang, idx) {
      return (
        '<div class="angle-card">' +
        '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
        '    <span class="tag" style="background:' + esc(ang.badgeColor || "#0095E8") + ';color:#FFFFFF;">' + esc(ang.angleName) + '</span>' +
        '    <span style="font-size:11px;color:var(--ink-muted);">可直接点击编辑微调</span>' +
        '  </div>' +
        '  <label style="font-size:11.5px;font-weight:700;">前 3 秒钩子' +
        '    <textarea class="textarea" rows="2" data-ang-idx="' + idx + '" data-ang-field="hook" style="width:100%;margin-top:3px;">' + esc(ang.hook) + '</textarea>' +
        '  </label>' +
        '  <label style="font-size:11.5px;font-weight:700;">节奏大纲' +
        '    <textarea class="textarea" rows="2" data-ang-idx="' + idx + '" data-ang-field="outline" style="width:100%;margin-top:3px;">' + esc(ang.outline) + '</textarea>' +
        '  </label>' +
        '  <div style="font-size:12px;color:var(--ink-soft);"><strong>结尾引导：</strong>' + esc(ang.cta) + '</div>' +
        '</div>'
      );
    }).join("");

    // 区 3：目标受众预设与特色锚点
    var presetBtns = (topicRules.audiencePresets || []).map(function (p) {
      return '<button type="button" class="pill-btn' + (draft.audienceLabel === p.label ? " is-active" : "") + '" data-aud-preset="' + esc(p.label) + '">' + esc(p.label) + '</button>';
    }).join("");

    // 区 4：3 项人工复核门禁
    var gatesHtml = (topicRules.reviewGates || []).map(function (g) {
      var chk = Boolean(draft.reviewChecks[g.id]);
      return (
        '<label class="gate-item' + (chk ? " is-checked" : "") + '">' +
        '  <input type="checkbox" data-gate-id="' + esc(g.id) + '"' + (chk ? " checked" : "") + ' />' +
        '  <div>' +
        '    <div style="font-weight:800;font-size:13px;">' + (chk ? "🌸 " : "") + esc(g.label) + '</div>' +
        '    <div style="font-size:11.5px;color:var(--ink-soft);">' + esc(g.desc) + '</div>' +
        '  </div>' +
        '</label>'
      );
    }).join("");

    container.innerHTML =
      '<div class="split-m5">' +
      '  <div style="display:flex;flex-direction:column;gap:18px;min-width:0;">' +
      '    <div class="comic-card is-data">' +
      '      <div class="card-head">' +
      '        <div class="card-title-group">' + Chars.renderAvatar("shinchan-chocobi", { size: 30 }) + '<h3 class="card-title">区 1 · 完播 + 热度权重实时排序</h3></div>' +
      '        <button type="button" id="btnResetWeights" class="btn btn-sm btn-ghost">恢复 40/35/15/10</button>' +
      '      </div>' +
      '      <div>' + slidersHtml + '</div>' +
      '      <div style="font-size:11.5px;color:var(--ink-muted);margin-bottom:10px;">原始权重合计：<strong class="tabular-nums">' + rankedRes.weights.rawSum + '</strong>（系统自动归一化至 100% 计算，防除零）· 点击下方选题切换发散对象</div>' +
      '      <div>' + rankedHtml + '</div>' +
      '    </div>' +

      '    <div class="comic-card is-data">' +
      '      <div class="card-head">' +
      '        <div class="card-title-group">' + Chars.renderAvatar("shinchan", { size: 30 }) + '<div><h3 class="card-title">区 2 · 无约束 5 角度发散创意池</h3><div class="card-sub">' + esc(ctx.label + " — " + ctx.topicTitle.slice(0, 26)) + '</div></div></div>' +
      '        <button type="button" id="btnGenerateAngles" class="btn btn-sm btn-primary"' + (isGenerating ? " disabled" : "") + '>' + (isGenerating ? "发散生成中…" : "↻ 重新发散 5 角度") + '</button>' +
      '      </div>' +
      (lastGenNote ? '<div class="notice-banner is-info" style="padding:8px 12px;margin-bottom:12px;">' + esc(lastGenNote) + '</div>' : "") +
      '      <div style="display:flex;flex-direction:column;gap:10px;">' + anglesHtml + '</div>' +
      '    </div>' +
      '  </div>' +

      '  <div style="display:flex;flex-direction:column;gap:18px;min-width:0;">' +
      '    <div class="comic-card is-flat">' +
      '      <div class="card-head">' +
      '        <div class="card-title-group">' + Chars.renderAvatar("maruko-hat", { size: 30 }) + '<h3 class="card-title">区 3 · 受众特色锚点塑形</h3></div>' +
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
      '        <div><strong>系列栏目建议：</strong>' + (anchor.seriesNames || []).map(function (s) { return '<span class="tag tag-cream" style="margin-right:4px;">' + esc(s) + '</span>'; }).join("") + '</div>' +
      '      </div>' +
      '    </div>' +

      '    <div class="comic-card export-panel' + (unlocked ? " is-unlocked" : "") + '">' +
      '      <div class="card-head">' +
      '        <div class="card-title-group">' +
      Chars.renderAvatar(unlocked ? "doraemon-bell" : "maruko-flower", { size: 34 }) +
      '          <div>' +
      '            <h3 class="card-title">区 4 · 人工确认门禁 & 多格式导出</h3>' +
      '            <div class="card-sub">' + (unlocked ? "门禁已解锁！可一键下载 4 类本地交付物" : "默认锁定：须勾满下方 3 项人工复核后解锁") + '</div>' +
      '          </div>' +
      '        </div>' +
      '        <span class="tag ' + (unlocked ? "tag-mint" : "tag-cream") + '">' + (unlocked ? "已解锁 3/3" : "待复核") + '</span>' +
      '      </div>' +
      '      <div>' + gatesHtml + '</div>' +
      '      <div class="export-grid">' +
      '        <button type="button" class="btn btn-sm" id="btnExpBreakdown"' + (unlocked ? "" : " disabled") + '>📄 拆解报告 .md</button>' +
      '        <button type="button" class="btn btn-sm" id="btnExpStrategy"' + (unlocked ? "" : " disabled") + '>🧭 决策建议书 .md</button>' +
      '        <button type="button" class="btn btn-sm btn-blue" id="btnExpScheduleCsv"' + (unlocked ? "" : " disabled") + '>📊 周排期表 .csv</button>' +
      '        <button type="button" class="btn btn-sm btn-yellow" id="btnExpSnapshotJson"' + (unlocked ? "" : " disabled") + '>🗂 数据快照 .json</button>' +
      '      </div>' +
      '      <div style="font-size:11px;color:var(--ink-soft);margin-top:8px;">提示：<code>周度内容排期表.csv</code> 强制前置 <code>UTF-8 BOM</code>，Excel 双击打开不乱码。</div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    // 滑块事件
    container.querySelectorAll("[data-weight-key]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        draft.weights[inp.getAttribute("data-weight-key")] = Number(inp.value) || 0;
        render(container);
      });
    });

    container.querySelector("#btnResetWeights").addEventListener("click", function () {
      draft.weights = Object.assign({}, topicRules.defaultWeights);
      render(container);
    });

    // 选择选题
    container.querySelectorAll("[data-pick-hs]").forEach(function (el) {
      el.addEventListener("click", function () {
        draft.selectedHotspotId = el.getAttribute("data-pick-hs");
        draft.sourceType = "hotspot";
        draft.angles = TopicEngine.buildOfflineAngles({
          topicTitle: getActiveTopicContext(rankedItems).topicTitle,
          audienceLabel: draft.audienceLabel
        });
        lastGenNote = "已切换热点并实时刷新 5 角度离线草稿。";
        render(container);
      });
    });

    // 触发发散（带 buildSeq 异步防覆盖锁）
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
      lastGenNote = res.fallbackReason
        ? res.fallbackReason
        : ("生成完成 · 来源：" + (res.source === "openai_compatible" ? "外接模型 " + res.meta.model : "离线发散模板"));
      global.SMW_APP.toast(res.fallbackReason ? "已自动降级为离线模板" : "已生成 5 张切入角度创意卡", res.fallbackReason ? "warn" : "ok");
      render(container);
    });

    // 行内编辑角度卡
    container.querySelectorAll("[data-ang-idx]").forEach(function (ta) {
      ta.addEventListener("input", function () {
        var i = Number(ta.getAttribute("data-ang-idx"));
        var f = ta.getAttribute("data-ang-field");
        if (draft.angles[i]) draft.angles[i][f] = ta.value;
      });
    });

    // 受众预设与自定义
    container.querySelectorAll("[data-aud-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        draft.audienceLabel = btn.getAttribute("data-aud-preset");
        if (draft.lockedAnchor && draft.lockedAnchor.audienceLabel !== draft.audienceLabel) {
          Store.setLockedAnchor(null);
        }
        render(container);
      });
    });

    container.querySelector("#btnApplyCustomAud").addEventListener("click", function () {
      var v = String(container.querySelector("#m5CustomAudience").value || "").trim();
      if (!v) return;
      draft.audienceLabel = v;
      Store.setLockedAnchor(null);
      render(container);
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
          global.SMW_APP.toast("3 项人工复核已完成，哆啦A梦导出区已解锁！", "ok");
        }
        render(container);
      });
    });

    // 4 类导出（带双重门禁守卫）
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

    container.querySelector("#btnExpBreakdown").addEventListener("click", function () {
      guardExport(function () {
        var rep = getCurrentCreatorReport();
        var w = (draft.selectedWorkId && st.works.find(function (x) { return x.workId === draft.selectedWorkId; })) || st.works[0];
        var ess = Strategy.extractWorkEssence(w, st.works);
        TopicEngine.triggerDownload("博主作品拆解报告.md", TopicEngine.exportBreakdownMarkdown(rep, ess), "text/markdown;charset=utf-8");
        global.SMW_APP.toast("已导出：博主作品拆解报告.md", "ok");
      });
    });

    container.querySelector("#btnExpStrategy").addEventListener("click", function () {
      guardExport(function () {
        var rep = getCurrentCreatorReport();
        TopicEngine.triggerDownload("矩阵垂直决策建议书.md", TopicEngine.exportStrategyMarkdown(rep), "text/markdown;charset=utf-8");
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
    topbarTitle: "M5 · 发散选题台与导出门禁",
    topbarSubtitle: "权重实时排序 · 无约束 5 角度发散 · 3 项人工复核解锁导出",
    onEnter: function (el) {
      // 每次通过任意门切入时同步刷新发散草稿
      var st = Store.getState();
      var ranked = TopicEngine.rankTopics(st.hotspots || [], st.works || [], st.m5Draft.weights).items;
      var ctx = getActiveTopicContext(ranked);
      st.m5Draft.angles = TopicEngine.buildOfflineAngles({
        topicTitle: ctx.topicTitle,
        topicHint: ctx.topicHint,
        audienceLabel: st.m5Draft.audienceLabel
      });
      render(el);
    }
  });
})(window);
