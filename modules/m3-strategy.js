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
    urlResult: null
  };

  function buildAnalyzeResultHtml(res) {
    if (!res) return "";
    if (!res.ok) {
      return '<div class="notice-banner" style="margin-top:12px;margin-bottom:0;"><strong>提示：</strong>' + esc(res.error || "请输入有效链接") + '</div>';
    }
    var pfTag = '<span class="tag tag-blue">' + esc(res.platformLabel) + (res.parsed && res.parsed.workId ? " · " + esc(res.parsed.workId) : "") + '</span>';
    var modeTag = res.mode === "demo_matched"
      ? '<span class="tag tag-mint">' + esc(res.modeBadge) + '</span>'
      : '<span class="tag tag-cream">' + esc(res.modeBadge) + '</span>';
    var hookTag = '<span class="tag tag-pink">' + esc(res.hookInfo.type) + '</span>';
    var durTag = '<span class="tag">' + esc(res.goldenDuration) + '</span>';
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
      '<div style="margin-top:8px;">' +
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

    var beatsHtml = (res.beatOutline || []).map(function (b, idx) {
      return '<div class="m3-beat-card"><span class="m3-beat-num">STEP ' + (idx + 1) + '</span><div>' + esc(b) + '</div></div>';
    }).join("");

    return (
      '<div class="m3-analyze-result">' +
      '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
      '    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' + pfTag + modeTag + hookTag + durTag + '</div>' +
      '    <button type="button" id="btnM3AnalyzerSendM5" class="btn btn-door btn-sm">' + Chars.renderIcon("send", { size: 13 }) + '<span>转入 M5 仿写发散</span></button>' +
      '  </div>' +
      '  <h4 style="font-size:15px;font-weight:800;color:var(--ink);line-height:1.4;">' + esc(res.title) + '</h4>' +
      (tagsHtml ? '<div style="display:flex;gap:5px;flex-wrap:wrap;">' + tagsHtml + '</div>' : '') +
      metricsHtml +
      ibHtml +
      '  <div class="m3-formula-box"><strong>可复用爆款结构公式：</strong>' + esc(res.formula) + '</div>' +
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

    var analyzerCardHtml =
      '<section class="m3-analyzer-card">' +
      '  <div class="m3-analyzer-head">' +
      '    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
      Chars.renderAvatar("doraemon-bell", { size: 28, alt: "视频解析" }) +
      '      <h3 style="font-size:15.5px;font-weight:800;color:var(--ink);">视频链接即时分析台（现场演示）</h3>' +
      '      <span class="tag tag-blue">支持链接 / App 分享口令</span>' +
      '    </div>' +
      '    <button type="button" id="btnToggleM3Extra" class="text-link-btn">' + (localState.showExtraInputs ? "收起补填项 ▲" : "+ 补填公开互动 / 口播字幕（可选）") + '</button>' +
      '  </div>' +
      '  <div class="m3-analyzer-row">' +
      '    <input type="text" id="m3VideoUrlInput" class="input" value="' + esc(localState.urlInput) + '" placeholder="粘贴抖音 / 小红书 / B站 / 微博视频链接或分享口令（例如：复制打开抖音【...】 https://v.douyin.com/...）" aria-label="视频链接或分享口令" />' +
      '    <button type="button" id="btnM3AnalyzeVideo" class="btn btn-primary btn-sm">' + Chars.renderIcon("spark", { size: 14 }) + '<span>立即分析</span></button>' +
      '  </div>' +
      '  <div class="m3-demo-chips">' +
      '    <span style="font-size:11.5px;color:var(--ink-3);font-weight:600;">现场一键试测：</span>' + demoChipsHtml +
      '  </div>' +
      '  <div id="m3ExtraInputsWrap" class="m3-extra-grid"' + (localState.showExtraInputs ? "" : " hidden") + '>' +
      '    <input type="text" id="m3ExtraTitle" class="input" value="' + esc(localState.customTitle) + '" placeholder="自定义标题（可选，覆盖自动提取）" />' +
      '    <input type="number" id="m3ExtraDur" class="input tabular-nums" value="' + esc(localState.durationSec) + '" placeholder="时长秒数" min="1" />' +
      '    <input type="number" id="m3ExtraLikes" class="input tabular-nums" value="' + esc(localState.likes) + '" placeholder="点赞数" min="0" />' +
      '    <input type="number" id="m3ExtraComments" class="input tabular-nums" value="' + esc(localState.comments) + '" placeholder="评论数" min="0" />' +
      '    <input type="number" id="m3ExtraCollects" class="input tabular-nums" value="' + esc(localState.collects) + '" placeholder="收藏数" min="0" />' +
      '    <input type="number" id="m3ExtraShares" class="input tabular-nums" value="' + esc(localState.shares) + '" placeholder="转发数" min="0" />' +
      '    <textarea id="m3ExtraScript" class="textarea" style="grid-column:1/-1;min-height:60px;" placeholder="可选粘贴视频口播文案或字幕，将自动拆解首句钩子、中段论据与结尾引导...">' + esc(localState.scriptText) + '</textarea>' +
      '  </div>' +
      '  <div id="m3AnalyzeResultSlot">' + buildAnalyzeResultHtml(localState.urlResult) + '</div>' +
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

    // -------------------- 视频链接即时分析台事件 --------------------
    function bindResultSendBtn() {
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
            niche: "综合",
            angleHint: r.formula,
            tags: r.tags && r.tags.length ? r.tags : ["链接解析"],
            hookScript: r.scriptBeats ? r.scriptBeats.opening : "",
            beatOutline: r.beatOutline,
            origin: "manual"
          });
          if (created) Store.sendHotspotToM5(created.id);
        }
        Modules.switchTo("m5");
        global.SMW_APP.toast("已将该视频拆解结果送入 M5 仿写发散", "ok");
      });
    }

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
        extraBtn.textContent = localState.showExtraInputs ? "收起补填项 ▲" : "+ 补填公开互动 / 口播字幕（可选）";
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
