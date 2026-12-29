/* ==========================================================================
   M4 多平台复盘看板（modules/m4-dashboard.js）
   遵循「装饰在壳、数据在芯」：
   - 2×2 图表区与明细表强制纯白高对比底色、等宽对齐数字
   - 支持平台 / 时间范围 / 时长段 / 剔除极端爆款 口径开关
   - 点击任意行或散点打开右侧复盘抽屉，保存后行内显示小红花标记
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var Analytics = global.SMW_AnalyticsEngine;
  var Charts = global.SMW_Charts;
  var Chars = global.SMW_Characters;
  var Modules = global.SMW_Modules;

  var localState = {
    timeRange: "all",
    durationBucket: "all",
    excludeOutliers: false,
    sortField: "completionRate", // completionRate | views | followerGain
    sortDir: "desc",
    openFormulaId: null
  };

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
    var st = Store.getState();
    var pf = st.globalPlatform || "all";
    var dash = Analytics.computeDashboard(st.works || [], {
      platform: pf,
      timeRange: localState.timeRange,
      durationBucket: localState.durationBucket,
      excludeOutliers: localState.excludeOutliers
    });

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

    var excludedBanner = dash.excludedWorks.length ? (
      '<div class="notice-banner">' +
      Chars.renderAvatar("maruko", { size: 30 }) +
      '  <div><strong>已按口径剔除极端爆款：</strong>' +
      dash.excludedWorks.map(function (w) { return '「' + esc(w.title.slice(0, 18)) + '…」（' + Number(w.views).toLocaleString() + ' 播放）'; }).join("、") +
      '，当前 5 项 KPI 与 4 组图表均基于剩余 ' + dash.usedCount + ' 条常规样本重算。</div>' +
      '</div>'
    ) : "";

    // 明细排序
    var rows = dash.tableRows.slice().sort(function (a, b) {
      var av = Number(a[localState.sortField]) || 0;
      var bv = Number(b[localState.sortField]) || 0;
      return localState.sortDir === "desc" ? bv - av : av - bv;
    });

    var tableRowsHtml = rows.length ? rows.map(function (w) {
      var attrTags = Store.getWorkTags(w.workId);
      var flowerHtml = attrTags.length
        ? '<span class="tag tag-pink" title="' + esc(attrTags.join("、")) + '">' + esc(attrTags[0]) + (attrTags.length > 1 ? " +" + (attrTags.length - 1) : "") + '</span>'
        : '<span style="font-size:11px;color:var(--ink-3);">点击打标</span>';
      return (
        '<tr class="is-clickable" data-open-work="' + esc(w.workId) + '">' +
        '  <td><span class="tag tag-blue">' + esc(pfLabel(w.platform)) + '</span></td>' +
        '  <td style="min-width:210px;"><strong>' + esc(w.title) + '</strong><div style="font-size:11px;color:var(--ink-muted);">' + esc(w.accountName) + ' · ' + esc(w.publishedAt.slice(0, 10)) + '</div></td>' +
        '  <td class="num-col">' + w.durationSec + 's</td>' +
        '  <td class="num-col">' + Number(w.views).toLocaleString() + '</td>' +
        '  <td class="num-col" style="font-weight:700;">' + w.completionRate + '%</td>' +
        '  <td class="num-col">' + w.retention3s + '%</td>' +
        '  <td class="num-col">+' + w.followerGain + '</td>' +
        '  <td>' + flowerHtml + '</td>' +
        '</tr>'
      );
    }).join("") : '<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--ink-muted);">当前筛选条件下无匹配作品</td></tr>';

    function sortArrow(field) {
      if (localState.sortField !== field) return "↕";
      return localState.sortDir === "desc" ? "↓" : "↑";
    }

    var pfTabs = global.SMW_APP && global.SMW_APP.buildPlatformTabsHtml ? global.SMW_APP.buildPlatformTabsHtml(pf, "data-m4-pf") : "";

    container.innerHTML =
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
      '  <label style="display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;cursor:pointer;background:#FFFFFF;border:1.2px solid rgba(99,121,148,0.3);padding:6px 12px;border-radius:10px;max-width:100%;flex-wrap:wrap;line-height:1.35;">' +
      '    <input id="m4OutlierToggle" type="checkbox"' + (localState.excludeOutliers ? " checked" : "") + ' style="accent-color:#2F8EE5;" />' +
      '    剔除单条极端爆款再算基准线' +
      '  </label>' +
      '</div>' +

      excludedBanner +

      '<div class="kpi-strip cols-5">' + kpisHtml + '</div>' +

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
      Chars.renderAvatar("maruko-flower", { size: 28 }) +
      '      <h3 class="card-title">作品复盘明细表（' + rows.length + ' 条）</h3>' +
      '    </div>' +
      '    <span class="card-sub">点击任意行滑出右侧抽屉打归因标签，保存后自动盖小红花标记</span>' +
      '  </div>' +
      '  <div class="table-wrap" style="max-height:380px;">' +
      '    <table class="data-table">' +
      '      <thead><tr>' +
      '        <th>平台</th>' +
      '        <th>标题 / 账号</th>' +
      '        <th class="num-col">时长</th>' +
      '        <th class="num-col is-sortable" data-sort="views">播放量 ' + sortArrow("views") + '</th>' +
      '        <th class="num-col is-sortable" data-sort="completionRate">完播率 ' + sortArrow("completionRate") + '</th>' +
      '        <th class="num-col">3s留存</th>' +
      '        <th class="num-col is-sortable" data-sort="followerGain">涨粉 ' + sortArrow("followerGain") + '</th>' +
      '        <th>归因标签</th>' +
      '      </tr></thead>' +
      '      <tbody>' + tableRowsHtml + '</tbody>' +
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

    container.querySelectorAll("[data-open-work]").forEach(function (tr) {
      tr.addEventListener("click", function () {
        global.SMW_APP.openWorkDrawer(tr.getAttribute("data-open-work"));
      });
    });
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
