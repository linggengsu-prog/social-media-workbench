/* ==========================================================================
   00 工作台总览（modules/m0-overview.js）
   1:1 复刻定稿图 2 卡通动漫手账版首屏：
   - Hero 欢迎横幅（蓝斜胶带 + 立体晴空蓝/暖奶油按钮 + 蓝天三人欢呼插画）
   - 四步闭环四色手账卡片（晴空蓝 / 樱花粉+破框金皇冠 / 鹅蛋黄 / 薄荷绿+门禁锁）
   - 下方两栏：高完播样本 Top 3（蓝斜胶带） + 今日高潜热点（黄斜胶带 + 丝带勋章）
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var Chars = global.SMW_Characters;
  var Strategy = global.SMW_StrategyEngine;
  var Analytics = global.SMW_AnalyticsEngine;
  var Modules = global.SMW_Modules;

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function pfBadge(pfId) {
    var map = {
      douyin: { label: "抖音", cls: "" },
      xiaohongshu: { label: "小红书", cls: "is-xhs" },
      bilibili: { label: "B站", cls: "is-bili" },
      weibo: { label: "微博", cls: "is-wb" }
    };
    var info = map[pfId] || { label: pfId, cls: "" };
    return '<span class="pf-badge-round ' + info.cls + '">' + esc(info.label) + '</span>';
  }

  function render(container) {
    if (!container) return;
    var st = Store.getState();
    var works = st.works || [];
    var hotspots = (st.hotspots || []).slice().sort(function (a, b) {
      return (b.heatScore || 0) - (a.heatScore || 0);
    });
    var creators = Strategy.listCreators(works);
    var dash = Analytics.computeDashboard(works, { platform: "all" });
    var goldenLabel = dash.goldenBucket ? dash.goldenBucket.label : "30-60s";
    var dirtyCount = (st.dirtyRows || []).length;
    var unlocked = Store.isReviewUnlocked();

    var topWorks = works.slice().sort(function (a, b) {
      return (b.completionRate || 0) - (a.completionRate || 0);
    }).slice(0, 3);

    var topHotspots = hotspots.slice(0, 3);
    var testText = (global.SMW_APP && global.SMW_APP.lastSelfTestSummary) || "50/50 通过";
    var kbCards = (typeof Store.listKnowledgeCards === "function") ? Store.listKnowledgeCards() : [];
    var kbCount = kbCards.length;
    var pendingActions = kbCards.reduce(function (sum, card) {
      var items = Array.isArray(card.actionItems) ? card.actionItems : [];
      return sum + items.filter(function (it) { return !it || !it.done; }).length;
    }, 0);
    var curSkinId = st.skin || "allstar";
    var skinMeta = ((Rules && Rules.SKINS) || []).find(function (s) { return s.id === curSkinId; }) || {};
    var heroBannerSrc = skinMeta.heroBanner || "assets/characters/hero-banner.png";
    var heroBannerAlt = skinMeta.heroAlt || "哆啦A梦、大雄与伙伴欢呼插画";

    var wfStickerMap = {
      maruko: [
        "assets/characters/stickers/wf-maruko-1.png",
        "assets/characters/stickers/wf-maruko-2.png",
        "assets/characters/stickers/wf-maruko-3.png",
        "assets/characters/stickers/wf-maruko-4.png"
      ],
      shinchan: [
        "assets/characters/stickers/wf-shinchan-1.png",
        "assets/characters/stickers/wf-shinchan-2.png",
        "assets/characters/stickers/wf-shinchan-3.png",
        "assets/characters/stickers/wf-shinchan-4.png"
      ]
    };
    var wfStickers = wfStickerMap[curSkinId] || null;
    function wfStickerImg(i) {
      return wfStickers ? '<img class="wf-sticker" src="' + wfStickers[i] + '" alt="" aria-hidden="true" />' : "";
    }
    var sakuraTopRight = (curSkinId === "maruko" && Chars.renderSakuraDecor)
      ? '<span class="m0-sakura-corner" aria-hidden="true">' + Chars.renderSakuraDecor(22) + '</span>'
      : "";

    var samplesHtml = topWorks.map(function (w) {
      var essence = Strategy.extractWorkEssence(w, works);
      var hookShort = essence ? essence.hookType.replace("钩子", "") : "高完播样本";
      return (
        '<div class="m0-sample-row" data-m0-work="' + esc(w.workId) + '">' +
        pfBadge(w.platform) +
        '  <div style="min-width:0;">' +
        '    <div style="font-size:13px;font-weight:700;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(w.title) + '</div>' +
        '    <div style="font-size:11.5px;color:var(--ink-3);margin-top:2px;">' + esc(w.accountName) + ' · ' + w.durationSec + 's · ' + esc(hookShort) + '</div>' +
        '  </div>' +
        '  <div class="tabular-nums" style="text-align:right;font-weight:800;font-size:13.5px;color:var(--ink);">' + w.completionRate + '%<div style="font-size:10.5px;font-weight:500;color:var(--ink-3);">完播率</div></div>' +
        '  <div class="tabular-nums hide-mob-col" style="text-align:right;font-weight:800;font-size:13.5px;color:var(--ink);">+' + Number(w.followerGain).toLocaleString() + '<div style="font-size:10.5px;font-weight:500;color:var(--ink-3);">涨粉</div></div>' +
        '</div>'
      );
    }).join("");

    var hotsHtml = topHotspots.map(function (hs, idx) {
      var pfObj = (Rules.PLATFORMS || []).find(function (p) { return p.id === hs.platform; });
      var pfName = pfObj ? pfObj.label : hs.platform;
      return (
        '<div class="m0-hot-row" data-m0-hs="' + esc(hs.id) + '">' +
        Chars.renderRibbonMedal(hs.heatScore, idx) +
        '  <div style="min-width:0;flex:1;">' +
        '    <div style="font-size:13px;font-weight:700;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(hs.title) + '</div>' +
        '    <div style="font-size:11.5px;color:var(--ink-3);margin-top:2px;">' + esc(pfName) + ' · ' + esc(hs.lifecycle || "爬坡期") + ' · ' + esc((hs.angleHint || "").slice(0, 22)) + '</div>' +
        '  </div>' +
        '</div>'
      );
    }).join("");

    container.innerHTML =
      '<!-- 欢迎横幅（全幅嵌入式天空渐变 + 手绘白云层 + 无缝羽化插画 + 破框和纸胶带） -->' +
      '<section class="m0-hero">' +
      '  <span class="washi-tape is-blue" aria-hidden="true"></span>' +
      '  <div class="m0-hero-bg" aria-hidden="true">' +
      '    <svg class="m0-hero-clouds" viewBox="0 0 1160 210" preserveAspectRatio="xMidYMax slice" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '      <path d="M-20 185C8 148 56 144 86 168C118 134 176 140 198 176C228 158 272 166 286 196H-20V185Z" fill="rgba(255,255,255,0.68)"/>' +
      '      <path d="M360 215C382 156 446 144 486 172C510 118 588 104 636 148C676 126 738 142 758 188C788 170 834 180 850 215H360Z" fill="rgba(255,255,255,0.88)" stroke="rgba(125,175,218,0.34)" stroke-width="1.6"/>' +
      '      <path d="M476 42C492 22 528 20 546 38C568 18 614 22 628 48C648 44 670 56 672 74H454C456 58 466 48 476 42Z" fill="rgba(255,255,255,0.82)" stroke="rgba(125,175,218,0.28)" stroke-width="1.4"/>' +
      '      <path d="M726 30C742 12 778 12 794 28C814 14 848 18 860 40H708C710 34 718 30 726 30Z" fill="rgba(255,255,255,0.72)"/>' +
      '      <path d="M910 215C935 162 1002 146 1054 174C1086 128 1142 126 1185 156V215H910Z" fill="rgba(255,255,255,0.82)"/>' +
      '    </svg>' +
      '    <div class="m0-hero-art">' +
      '      <img src="' + esc(heroBannerSrc) + '" alt="' + esc(heroBannerAlt) + '" />' +
      '    </div>' +
      '  </div>' +
      '  <div class="m0-hero-content">' +
      '    <h2 class="m0-hero-title">把社媒数据变成「该做什么号 + 下周拍什么题」</h2>' +
      '    <p class="m0-hero-desc">无需后端、数据不出本机。只需按下方 4 步走通：导入表格体检 → 白盒判定垂直还是矩阵 → 定位黄金完播时段 → 人工复核后一键导出排期表。</p>' +
      '    <div class="m0-hero-actions">' +
      '      <button type="button" class="btn btn-primary" id="btnM0GoM3">进入核心决策台（M3）</button>' +
      '      <button type="button" class="btn btn-blue" id="btnM0TryVideoLink">贴链接测视频</button>' +
      '      <button type="button" class="btn btn-cream" id="btnM0OpenSelfTest">查看规则自检（' + esc(testText) + '）</button>' +
      '    </div>' +
      '  </div>' +
      '</section>' +

      '<!-- 四步闭环工作流 -->' +
      '<div class="m0-section-head">' +
      '  <h3 class="m0-section-title">四步闭环工作流</h3>' +
      '  <span class="m0-section-hint">按顺序点击卡片即可完成每周一次的复盘与选题会</span>' +
      '</div>' +

      '<section class="m0-wf-grid">' +
      '  <button type="button" class="m0-wf-card tone-blue" data-m0-nav="m2">' +
      '    <div class="wf-top">' +
      '      <span class="wf-num">1</span>' +
      '      <span class="tag tag-mint">' + (dirtyCount > 0 ? dirtyCount + " 待修" : "已就绪") + '</span>' +
      '    </div>' +
      '    <div class="wf-head-row"><div class="wf-title">导入与数据体检</div>' + wfStickerImg(0) + '</div>' +
      '    <div class="wf-desc">本地拖入 Excel / CSV / JSON，自动映射 19 列字段并隔离完播率超界等脏数据。</div>' +
      '    <div class="wf-foot">' +
      '      <span class="tabular-nums">' + works.length + ' 条有效 · ' + dirtyCount + ' 异常</span>' +
      '      <span class="wf-link">进入 ' + Chars.renderIcon("arrow-right", { size: 13 }) + '</span>' +
      '    </div>' +
      '  </button>' +

      '  <button type="button" class="m0-wf-card tone-pink" data-m0-nav="m3">' +
      Chars.renderCrown() +
      '    <div class="wf-top">' +
      '      <span class="wf-num">2</span>' +
      '      <span class="tag tag-new">核心亮点</span>' +
      '    </div>' +
      '    <div class="wf-head-row"><div class="wf-title">拆解与模式决策</div>' + wfStickerImg(1) + '</div>' +
      '    <div class="wf-desc">白盒五维评分算清该做「垂直深耕」还是「矩阵赛马」，并提炼单条爆款结构公式。</div>' +
      '    <div class="wf-foot">' +
      '      <span class="tabular-nums">' + creators.length + ' 位对标博主</span>' +
      '      <span class="wf-link">立即诊断 ' + Chars.renderIcon("arrow-right", { size: 13 }) + '</span>' +
      '    </div>' +
      '  </button>' +

      '  <button type="button" class="m0-wf-card tone-yellow" data-m0-nav="m4">' +
      '    <div class="wf-top">' +
      '      <span class="wf-num">3</span>' +
      '      <span class="tag tag-mint">已汇总</span>' +
      '    </div>' +
      '    <div class="wf-head-row"><div class="wf-title">完播与时段复盘</div>' + wfStickerImg(2) + '</div>' +
      '    <div class="wf-desc">可一键剔除极端爆款看真实基准线，四张图定位黄金秒数、四象限与最优发布时段。</div>' +
      '    <div class="wf-foot">' +
      '      <span class="tabular-nums">黄金段 ' + esc(goldenLabel) + '</span>' +
      '      <span class="wf-link">看图表 ' + Chars.renderIcon("arrow-right", { size: 13 }) + '</span>' +
      '    </div>' +
      '  </button>' +

      '  <button type="button" class="m0-wf-card tone-mint" data-m0-nav="m5">' +
      '    <div class="wf-top">' +
      '      <span class="wf-num">4</span>' +
      '      <span class="tag ' + (unlocked ? "tag-mint" : "") + '">' + Chars.renderIcon(unlocked ? "unlock" : "lock", { size: 11 }) + ' ' + (unlocked ? "已解锁" : "门禁锁定") + '</span>' +
      '    </div>' +
      '    <div class="wf-head-row"><div class="wf-title">选题发散与导出</div>' + wfStickerImg(3) + '</div>' +
      '    <div class="wf-desc">拖动权重滑块实时重排选题，一次发散 5 角度脚本；人工勾选 3 项后导出排期表。</div>' +
      '    <div class="wf-foot">' +
      '      <span class="tabular-nums">' + hotspots.length + ' 条热点待排</span>' +
      '      <span class="wf-link">去排期 ' + Chars.renderIcon("arrow-right", { size: 13 }) + '</span>' +
      '    </div>' +
      '  </button>' +
      '</section>' +

      '<!-- 下方两栏业务速览 -->' +
      '<section class="m0-bottom-grid">' +
      '  <div class="m0-panel">' +
      '    <span class="washi-tape is-blue" aria-hidden="true"></span>' + sakuraTopRight +
      '    <div class="card-head" style="margin-bottom:8px;">' +
      '      <h3 class="card-title">最值得复用的高完播样本（Top 3）</h3>' +
      '      <button type="button" class="text-link-btn" id="btnM0GoM4">查看全部复盘 ' + Chars.renderIcon("arrow-right", { size: 13 }) + '</button>' +
      '    </div>' +
      '    <div>' + samplesHtml + '</div>' +
      '  </div>' +

      '  <div class="m0-panel">' +
      '    <span class="washi-tape is-yellow" aria-hidden="true"></span>' +
      '    <div class="card-head" style="margin-bottom:8px;">' +
      '      <h3 class="card-title">今日高潜热点（Top 3 · 共 ' + hotspots.length + ' 条）</h3>' +
      '      <button type="button" class="text-link-btn" id="btnM0GoM1">打开热点池 ' + Chars.renderIcon("arrow-right", { size: 13 }) + '</button>' +
      '    </div>' +
      '    <div>' + hotsHtml + '</div>' +
      '  </div>' +
      '</section>' +

      '<!-- 个人知识资产快捷条（联动 M6） -->' +
      '<section class="m0-kb-strip" aria-label="个人知识资产沉淀">' +
      '  <div class="m0-kb-left">' +
      '    <span class="m0-kb-icon">' + Chars.renderIcon("book", { size: 16 }) + '</span>' +
      '    <div class="m0-kb-text">' +
      '      <span class="m0-kb-title">个人知识资产沉淀（M6）</span>' +
      '      <span class="m0-kb-summary tabular-nums">已沉淀 ' + kbCount + ' 张方法卡 · ' + pendingActions + ' 项 L4 行动待勾</span>' +
      '    </div>' +
      '  </div>' +
      '  <button type="button" class="text-link-btn m0-kb-cta" id="btnM0GoM6">进入个人知识库 ' + Chars.renderIcon("arrow-right", { size: 13 }) + '</button>' +
      '</section>';

    container.querySelector("#btnM0GoM3").addEventListener("click", function () { Modules.switchTo("m3"); });
    var tryLinkBtn = container.querySelector("#btnM0TryVideoLink");
    if (tryLinkBtn) {
      tryLinkBtn.addEventListener("click", function () {
        global.SMW_M3_FOCUS_ANALYZER = true;
        Modules.switchTo("m3");
      });
    }
    container.querySelector("#btnM0GoM4").addEventListener("click", function () { Modules.switchTo("m4"); });
    container.querySelector("#btnM0GoM1").addEventListener("click", function () { Modules.switchTo("m1"); });
    var goM6Btn = container.querySelector("#btnM0GoM6");
    if (goM6Btn) {
      goM6Btn.addEventListener("click", function () { Modules.switchTo("m6"); });
    }
    container.querySelector("#btnM0OpenSelfTest").addEventListener("click", function () {
      global.SMW_APP.runAndShowSelfTest(true);
    });

    container.querySelectorAll("[data-m0-nav]").forEach(function (card) {
      card.addEventListener("click", function () {
        Modules.switchTo(card.getAttribute("data-m0-nav"));
      });
    });

    container.querySelectorAll("[data-m0-work]").forEach(function (row) {
      row.addEventListener("click", function () {
        global.SMW_APP.openWorkDrawer(row.getAttribute("data-m0-work"));
      });
    });

    container.querySelectorAll("[data-m0-hs]").forEach(function (row) {
      row.addEventListener("click", function () {
        Store.sendHotspotToM5(row.getAttribute("data-m0-hs"));
        Modules.switchTo("m5");
        global.SMW_APP.toast("已将该热点带入 M5 发散选题", "ok");
      });
    });
  }

  Modules.register({
    id: "m0",
    viewId: "view-m0",
    topbarTitle: "工作台总览",
    topbarSubtitle: "从零散社媒数据到下周爆款选题",
    onEnter: render
  });

  Store.subscribe(function (_, reason) {
    if (Modules.getActiveId() === "m0" && (reason === "works" || reason === "hotspots" || reason === "dirty" || reason === "reviewChecks" || reason === "skin" || reason === "knowledge" || reason === "pool")) {
      render(document.getElementById("view-m0"));
    }
  });
})(window);
