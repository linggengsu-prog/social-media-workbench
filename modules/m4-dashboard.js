/* ==========================================================================
   M4 多平台复盘看板（modules/m4-dashboard.js）
   遵循「装饰在壳、数据在芯」：
   - 顶部轻量复盘概览条：展示筛选口径、归因打标进度、存入 M6 复盘卡与导出复盘报告 MD
   - 2×2 图表区与明细表强制纯白高对比底色、等宽对齐数字，零装饰干扰
   - 极端爆款剔除开关：命中显示「剔除前 → 剔除后」对照，未命中/样本不足给出温和说明
   - 明细表支持 4 象限一键联动筛选、仅看已打标、不失焦搜索框、排序与抽屉归因打标
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var Analytics = global.SMW_AnalyticsEngine;
  var Charts = global.SMW_Charts;
  var Chars = global.SMW_Characters;
  var Modules = global.SMW_Modules;
  var TopicEngine = global.SMW_TopicEngine;

  var localState = {
    timeRange: "all",
    durationBucket: "all",
    excludeOutliers: false,
    sortField: "completionRate", // completionRate | views | followerGain
    sortDir: "desc",
    openFormulaId: null,
    quadrantFilter: "all", // all | high_high | low_high | high_low | low_low
    onlyTagged: false,
    searchQuery: ""
  };

  var QUAD_META = {
    all: { label: "全部", cls: "" },
    high_high: { label: "核心复用", cls: "is-hh" },
    low_high: { label: "优开头", cls: "is-lh" },
    high_low: { label: "补引导", cls: "is-hl" },
    low_low: { label: "双低淘汰", cls: "is-ll" }
  };

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function pfLabel(id) {
    var hit = (Rules.PLATFORMS || []).find(function (p) { return p.id === id; });
    return hit ? hit.label : id;
  }

  function timeLabel(val) {
    var map = { all: "全部时间", "7d": "近 7 天", "14d": "近 14 天", "30d": "近 30 天" };
    return map[val] || val;
  }

  function durLabel(val) {
    var map = { all: "全部时长", lt15: "<15s", "15to30": "15-30s", "30to60": "30-60s", gt60: ">60s" };
    return map[val] || val;
  }

  function isCardSaved(card) {
    if (!card || !Store || typeof Store.listKnowledgeCards !== "function") return false;
    var key = (String(card.title || "").trim() + "|" + String(card.sourceTitle || "").trim()).toLowerCase();
    return Store.listKnowledgeCards().some(function (it) {
      return (String(it.title || "").trim() + "|" + String(it.sourceTitle || "").trim()).toLowerCase() === key;
    });
  }

  function getVisibleTableRows(dash) {
    var q = String(localState.searchQuery || "").trim().toLowerCase();
    var rows = ((dash && dash.tableRows) || []).filter(function (w) {
      if (localState.quadrantFilter !== "all" && w._quadrant !== localState.quadrantFilter) return false;
      var tags = Store.getWorkTags(w.workId);
      if (localState.onlyTagged && !tags.length) return false;
      if (q) {
        var hay = [w.workId, w.title, w.accountName, w.niche, tags.join(" ")].join(" ").toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    return rows.sort(function (a, b) {
      var av = Number(a[localState.sortField]) || 0;
      var bv = Number(b[localState.sortField]) || 0;
      return localState.sortDir === "desc" ? bv - av : av - bv;
    });
  }

  function renderTableBodyHtml(rows) {
    if (!rows.length) {
      return '<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--ink-3);">当前筛选条件下无匹配作品</td></tr>';
    }
    return rows.map(function (w) {
      var qInfo = QUAD_META[w._quadrant] || QUAD_META.low_low;
      var attrTags = Store.getWorkTags(w.workId);
      var flowerHtml = attrTags.length
        ? '<span class="tag tag-pink" title="' + esc(attrTags.join("、")) + '">' + esc(attrTags[0]) + (attrTags.length > 1 ? " +" + (attrTags.length - 1) : "") + '</span>'
        : '<span style="font-size:11px;color:var(--ink-3);">点击打标</span>';
      return (
        '<tr class="is-clickable" data-open-work="' + esc(w.workId) + '">' +
        '  <td><span class="tag tag-blue">' + esc(pfLabel(w.platform)) + '</span></td>' +
        '  <td style="min-width:205px;"><strong>' + esc(w.title) + '</strong><div style="font-size:11px;color:var(--ink-3);">' + esc(w.accountName) + ' · ' + esc(String(w.publishedAt || "").slice(0, 10)) + '</div></td>' +
        '  <td><span class="m4-quad-pill ' + qInfo.cls + '">' + esc(qInfo.label) + '</span></td>' +
        '  <td class="num-col">' + w.durationSec + 's</td>' +
        '  <td class="num-col">' + Number(w.views || 0).toLocaleString() + '</td>' +
        '  <td class="num-col" style="font-weight:700;">' + w.completionRate + '%</td>' +
        '  <td class="num-col">' + w.retention3s + '%</td>' +
        '  <td class="num-col">+' + (w.followerGain || 0) + '</td>' +
        '  <td>' + flowerHtml + '</td>' +
        '</tr>'
      );
    }).join("");
  }

  function bindTableRowClicks(container) {
    container.querySelectorAll("[data-open-work]").forEach(function (tr) {
      tr.addEventListener("click", function () {
        global.SMW_APP.openWorkDrawer(tr.getAttribute("data-open-work"));
      });
    });
  }

  function refreshTableOnly(container, dash) {
    var rows = getVisibleTableRows(dash);
    var tbody = container.querySelector("#m4TableBody");
    var cntEl = container.querySelector("#m4TableCount");
    if (tbody) {
      tbody.innerHTML = renderTableBodyHtml(rows);
      bindTableRowClicks(container);
    }
    if (cntEl) cntEl.textContent = rows.length + " 条";
  }

  function render(container) {
    if (!container) return;
    var st = Store.getState();
    var pf = st.globalPlatform || "all";
    var dash = Analytics.computeDashboard(st.works || [], {
      platform: pf,
      timeRange: localState.timeRange,
      durationBucket: localState.durationBucket,
      excludeOutliers: localState.excludeOutliers
    });

    var reportOpts = {
      platformLabel: pfLabel(pf),
      timeLabel: timeLabel(localState.timeRange),
      durationLabel: durLabel(localState.durationBucket)
    };
    var attrSum = Analytics.summarizeAttributions(dash.tableRows, st.attributions || {});
    var kbCard = Analytics.buildReviewKnowledgeCard(dash, st.attributions || {}, reportOpts);
    var kbSaved = kbCard ? isCardSaved(kbCard) : false;

    var kpisHtml = dash.kpis.map(function (k) {
      var showF = localState.openFormulaId === k.id;
      return (
        '<div class="kpi-strip-item' + (k.highlight ? " is-highlight" : "") + '" data-kpi-id="' + esc(k.id) + '" style="cursor:pointer;" title="' + esc(k.formula) + '">' +
        '  <div class="kpi-label"><span>' + esc(k.label) + '</span>' + Chars.renderIcon("info", { size: 13 }) + '</div>' +
        '  <div class="kpi-value"' + (k.highlight ? ' style="color:var(--blue-text);"' : '') + '>' + esc(k.value) + '</div>' +
        '  <div class="kpi-sub">' + esc(k.sub) + '</div>' +
        '  <div class="kpi-formula-box"' + (showF ? "" : " hidden") + '>公式：' + esc(k.formula) + '</div>' +
        '</div>'
      );
    }).join("");

    var om = dash.outlierMeta || {};
    var outlierBanner = "";
    if (om.applied) {
      outlierBanner =
        '<div class="notice-banner m4-outlier-banner">' +
        Chars.renderAvatar("maruko", { size: 30, alt: "剔除提示" }) +
        '  <div style="flex:1;min-width:220px;">' +
        '    <strong>已按口径剔除极端爆款：</strong>' +
        dash.excludedWorks.map(function (w) {
          return '「' + esc(String(w.title || "").slice(0, 18)) + '…」（' + Number(w.views || 0).toLocaleString() + ' 播放，占总播放 ' + om.excludedSharePct + '%）';
        }).join("、") +
        '    <div class="tabular-nums" style="font-size:12px;color:var(--ink-2);margin-top:3px;">' +
        '      口径对照：总播放 <strong>' + om.beforeTotalViews.toLocaleString() + ' → ' + om.afterTotalViews.toLocaleString() + '</strong> · 平均完播 <strong>' + om.beforeAvgComp + '% → ' + om.afterAvgComp + '%</strong>（基于剩余 ' + dash.usedCount + ' 条常规样本重算）' +
        '    </div>' +
        '  </div>' +
        '</div>';
    } else if (om.requested && om.reason) {
      outlierBanner =
        '<div class="notice-banner is-info">' +
        Chars.renderIcon("info", { size: 16 }) +
        '  <div><strong>极端爆款剔除提示：</strong>' + esc(om.reason) + '</div>' +
        '</div>';
    }

    var rows = getVisibleTableRows(dash);
    var qc = dash.quadrantCounts || { all: 0, high_high: 0, low_high: 0, high_low: 0, low_low: 0 };

    function sortArrow(field) {
      if (localState.sortField !== field) return "↕";
      return localState.sortDir === "desc" ? "↓" : "↑";
    }

    var quadTabsHtml = ["all", "high_high", "low_high", "high_low", "low_low"].map(function (qid) {
      var meta = QUAD_META[qid];
      var cnt = qc[qid] || 0;
      return '<button type="button" class="pill-btn' + (localState.quadrantFilter === qid ? " is-active" : "") + '" data-m4-quad="' + qid + '">' + esc(meta.label) + ' (' + cnt + ')</button>';
    }).join("");

    var pfTabs = global.SMW_APP && global.SMW_APP.buildPlatformTabsHtml ? global.SMW_APP.buildPlatformTabsHtml(pf, "data-m4-pf") : "";

    container.innerHTML =
      /* 顶部轻量复盘概览与导出条 */
      '<div class="m4-head-bar">' +
      '  <div class="m4-head-left">' +
      '    <span class="tag tag-blue">' + esc(reportOpts.platformLabel) + ' · ' + esc(reportOpts.timeLabel) + ' · ' + esc(reportOpts.durationLabel) + '</span>' +
      '    <span class="tag ' + (attrSum.taggedCount > 0 ? "tag-pink" : "tag-cream") + ' tabular-nums">已归因打标 ' + attrSum.taggedCount + ' / ' + attrSum.totalCount + ' 条（' + attrSum.coveragePct + '%）</span>' +
      (dash.goldenBucket ? '<span class="tag tag-mint">黄金时长 ' + esc(dash.goldenBucket.label) + '</span>' : '') +
      '  </div>' +
      '  <div class="m4-head-actions">' +
      '    <button type="button" id="btnM4SaveKb" class="btn btn-sm ' + (kbSaved ? "btn-green" : "btn-primary") + '"' + (kbSaved || !kbCard ? " disabled" : "") + '>' + Chars.renderIcon("book", { size: 13 }) + '<span>' + (kbSaved ? "已存入 M6 ✓" : "存入 M6 复盘卡") + '</span></button>' +
      '    <button type="button" id="btnM4ExportMd" class="btn btn-ghost btn-sm">' + Chars.renderIcon("download", { size: 13 }) + '<span>导出复盘报告 MD</span></button>' +
      '  </div>' +
      '</div>' +

      /* 筛选与口径控制条 */
      '<div class="toolbar-row" style="margin-bottom:14px;">' +
      '  <div class="toolbar-group">' +
      pfTabs +
      '    <select id="m4TimeRange" class="select" aria-label="时间范围筛选">' +
      '      <option value="all"' + (localState.timeRange === "all" ? " selected" : "") + '>全部时间</option>' +
      '      <option value="7d"' + (localState.timeRange === "7d" ? " selected" : "") + '>近 7 天</option>' +
      '      <option value="14d"' + (localState.timeRange === "14d" ? " selected" : "") + '>近 14 天</option>' +
      '      <option value="30d"' + (localState.timeRange === "30d" ? " selected" : "") + '>近 30 天</option>' +
      '    </select>' +
      '    <select id="m4Duration" class="select" aria-label="时长段筛选">' +
      '      <option value="all"' + (localState.durationBucket === "all" ? " selected" : "") + '>全部时长</option>' +
      '      <option value="lt15"' + (localState.durationBucket === "lt15" ? " selected" : "") + '>&lt;15s 超短</option>' +
      '      <option value="15to30"' + (localState.durationBucket === "15to30" ? " selected" : "") + '>15-30s</option>' +
      '      <option value="30to60"' + (localState.durationBucket === "30to60" ? " selected" : "") + '>30-60s</option>' +
      '      <option value="gt60"' + (localState.durationBucket === "gt60" ? " selected" : "") + '>&gt;60s 长内容</option>' +
      '    </select>' +
      '  </div>' +
      '  <label class="m4-outlier-toggle">' +
      '    <input id="m4OutlierToggle" type="checkbox"' + (localState.excludeOutliers ? " checked" : "") + ' style="accent-color:#2F8EE5;" />' +
      '    剔除单条极端爆款再算基准线' +
      '  </label>' +
      '</div>' +

      outlierBanner +

      '<div class="kpi-strip cols-5 m4-kpi-strip">' + kpisHtml + '</div>' +

      '<div class="grid-2" style="margin-bottom:18px;">' +
      '  <div class="comic-card is-data">' +
      '    <div class="card-head"><h3 class="card-title">① 时长 vs 完播率曲线图</h3><span class="tag tag-cream">定位黄金秒数</span></div>' +
      '    <div id="m4ChartDuration"></div>' +
      '  </div>' +
      '  <div class="comic-card is-data">' +
      '    <div class="card-head"><h3 class="card-title">② 完播率 × 涨粉率四象限散点图</h3><span class="tag tag-mint">点击节点复盘</span></div>' +
      '    <div id="m4ChartQuadrant"></div>' +
      '  </div>' +
      '  <div class="comic-card is-data">' +
      '    <div class="card-head"><h3 class="card-title">③ 发布时段表现热力图</h3><span class="tag tag-steady">Top 时段高亮</span></div>' +
      '    <div id="m4ChartHeatmap"></div>' +
      '  </div>' +
      '  <div class="comic-card is-data">' +
      '    <div class="card-head"><h3 class="card-title">④ ' + esc(dash.compare.title) + '</h3><span class="tag tag-blue">' + esc(dash.compare.metricLabel) + '</span></div>' +
      '    <div id="m4ChartCompare"></div>' +
      '  </div>' +
      '</div>' +

      '<div class="comic-card is-data">' +
      '  <div class="card-head">' +
      '    <div class="card-title-group">' +
      Chars.renderAvatar("maruko-flower", { size: 28, alt: "归因复盘" }) +
      '      <h3 class="card-title">作品复盘明细表（<span id="m4TableCount">' + rows.length + ' 条</span>）</h3>' +
      '    </div>' +
      '    <span class="card-sub">点击任意行滑出右侧抽屉打归因标签，保存后自动盖标记并同步进度</span>' +
      '  </div>' +
      '  <div class="m4-table-controls">' +
      '    <div class="seg-tabs m4-quad-tabs" role="group" aria-label="四象限筛选">' + quadTabsHtml + '</div>' +
      '    <div class="m4-table-right">' +
      '      <label class="m4-tagged-check"><input id="m4OnlyTaggedToggle" type="checkbox"' + (localState.onlyTagged ? " checked" : "") + ' style="accent-color:#E86F8E;" /> 仅看已打标</label>' +
      '      <div class="m1-search-box m4-search-box">' +
      Chars.renderIcon("search", { size: 13 }) +
      '        <input id="m4TableSearch" class="m1-search-input" type="search" value="' + esc(localState.searchQuery) + '" placeholder="搜标题 / 账号 / 归因标签…" aria-label="搜索复盘明细" />' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="table-wrap" style="max-height:420px;">' +
      '    <table class="data-table">' +
      '      <thead><tr>' +
      '        <th>平台</th>' +
      '        <th>标题 / 账号</th>' +
      '        <th>象限</th>' +
      '        <th class="num-col">时长</th>' +
      '        <th class="num-col is-sortable" data-sort="views">播放量 ' + sortArrow("views") + '</th>' +
      '        <th class="num-col is-sortable" data-sort="completionRate">完播率 ' + sortArrow("completionRate") + '</th>' +
      '        <th class="num-col">3s留存</th>' +
      '        <th class="num-col is-sortable" data-sort="followerGain">涨粉 ' + sortArrow("followerGain") + '</th>' +
      '        <th>归因标签</th>' +
      '      </tr></thead>' +
      '      <tbody id="m4TableBody">' + renderTableBodyHtml(rows) + '</tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    // 渲染 4 张纯原生离线 SVG / 网格图表
    Charts.renderDurationCurve(container.querySelector("#m4ChartDuration"), dash.durationCurve);
    Charts.renderQuadrantScatter(container.querySelector("#m4ChartQuadrant"), dash.quadrant, function (workId) {
      global.SMW_APP.openWorkDrawer(workId);
    });
    Charts.renderPublishHeatmap(container.querySelector("#m4ChartHeatmap"), dash.heatmap);
    Charts.renderCompareBars(container.querySelector("#m4ChartCompare"), dash.compare);

    // 绑定事件
    var saveKbBtn = container.querySelector("#btnM4SaveKb");
    if (saveKbBtn && kbCard) {
      saveKbBtn.addEventListener("click", function () {
        var res = Store.saveKnowledgeCard(kbCard);
        if (res.saved) {
          global.SMW_APP.toast("已将周期复盘洞察卡存入「06 个人知识库」", "ok");
        } else if (res.duplicate) {
          global.SMW_APP.toast("该周期复盘卡已在知识库中（已去重）", "warn");
        }
        saveKbBtn.disabled = true;
        saveKbBtn.classList.remove("btn-primary");
        saveKbBtn.classList.add("btn-green");
        saveKbBtn.innerHTML = Chars.renderIcon("book", { size: 13 }) + '<span>已存入 M6 ✓</span>';
      });
    }

    var exportMdBtn = container.querySelector("#btnM4ExportMd");
    if (exportMdBtn) {
      exportMdBtn.addEventListener("click", function () {
        var md = Analytics.buildReviewReportMarkdown(dash, st.attributions || {}, reportOpts);
        TopicEngine.triggerDownload(
          "多平台复盘报告_" + reportOpts.platformLabel + ".md",
          "\uFEFF" + md,
          "text/markdown;charset=utf-8"
        );
        global.SMW_APP.toast("已导出复盘报告 Markdown", "ok");
      });
    }

    container.querySelectorAll("[data-m4-pf]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        Store.setGlobalPlatform(btn.getAttribute("data-m4-pf"));
      });
    });

    container.querySelector("#m4TimeRange").addEventListener("change", function (e) {
      localState.timeRange = e.target.value;
      render(container);
    });
    container.querySelector("#m4Duration").addEventListener("change", function (e) {
      localState.durationBucket = e.target.value;
      render(container);
    });
    container.querySelector("#m4OutlierToggle").addEventListener("change", function (e) {
      localState.excludeOutliers = e.target.checked;
      render(container);
    });

    container.querySelectorAll("[data-kpi-id]").forEach(function (tile) {
      tile.addEventListener("click", function () {
        var id = tile.getAttribute("data-kpi-id");
        localState.openFormulaId = localState.openFormulaId === id ? null : id;
        render(container);
      });
    });

    container.querySelectorAll("[data-m4-quad]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        localState.quadrantFilter = btn.getAttribute("data-m4-quad");
        container.querySelectorAll("[data-m4-quad]").forEach(function (b) {
          b.classList.toggle("is-active", b.getAttribute("data-m4-quad") === localState.quadrantFilter);
        });
        refreshTableOnly(container, dash);
      });
    });

    var onlyTagEl = container.querySelector("#m4OnlyTaggedToggle");
    if (onlyTagEl) {
      onlyTagEl.addEventListener("change", function () {
        localState.onlyTagged = onlyTagEl.checked;
        refreshTableOnly(container, dash);
      });
    }

    var searchEl = container.querySelector("#m4TableSearch");
    if (searchEl) {
      searchEl.addEventListener("input", function () {
        localState.searchQuery = searchEl.value;
        refreshTableOnly(container, dash);
      });
    }

    container.querySelectorAll("[data-sort]").forEach(function (th) {
      th.addEventListener("click", function () {
        var f = th.getAttribute("data-sort");
        if (localState.sortField === f) {
          localState.sortDir = localState.sortDir === "desc" ? "asc" : "desc";
        } else {
          localState.sortField = f;
          localState.sortDir = "desc";
        }
        render(container);
      });
    });

    bindTableRowClicks(container);
  }

  Modules.register({
    id: "m4",
    viewId: "view-m4",
    topbarTitle: "多平台复盘看板",
    topbarSubtitle: "M4 · 抖音完播深挖 · 2×2 纯本地离线图表",
    onEnter: render
  });

  Store.subscribe(function (_, reason) {
    if (Modules.getActiveId() === "m4" && (reason === "platform" || reason === "works" || reason === "attributions")) {
      render(document.getElementById("view-m4"));
    }
  });
})(window);
