/* ==========================================================================
   M1 社媒热点灵感池（modules/m1-hotspots.js）
   v3.1 分类减负 + 深度详案抽屉版：
   - 一级赛道分类胶囊（带数量统计），默认「精选 6 条」杜绝首屏铺满杂乱
   - 快速速记面板默认收起（点击「+ 速记灵感」按需展开）
   - 每张卡片仅保留高可读核心信息（标题 + 2行爆点摘要 + 能量条 + 双按钮）
   - 点击「查看详案」或卡片展开右侧手账详案抽屉（背景/受众/可复制话术/3步分镜/避坑）
   - 对接 data/hotspots.json 快照槽位 + 严格交互四件套
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var Chars = global.SMW_Characters;
  var Modules = global.SMW_Modules;

  var FEATURED_LIMIT = 6;

  function parseHotspotsText(rawText) {
    var clean = String(rawText || "").replace(/^\uFEFF/, "").trim();
    if (!clean) throw new Error("文件内容为空");
    var data;
    try {
      data = JSON.parse(clean);
    } catch (e) {
      throw new Error("JSON 语法解析失败：" + (e.message || "格式不合法"));
    }
    var arr = Array.isArray(data) ? data : (data && Array.isArray(data.hotspots) ? data.hotspots : null);
    if (!arr) throw new Error("JSON 结构需为数组 [...] 或包含 hotspots 数组的对象");
    return arr;
  }

  function buildTemplateJson() {
    var tpl = {
      schemaVersion: "2.0",
      source: "自定义 hotspots.json 导入模板（含深度详案字段）",
      updatedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
      hotspots: [
        {
          id: "HS-CUSTOM-001",
          platform: "douyin",
          level: "飙升",
          heatScore: 90,
          title: "示例热点：3 分钟搞懂周报三段式汇报模板",
          lifecycle: "爆发期",
          niche: "职场效率",
          angleHint: "前 3 秒放「流水账 vs 结构化」左右对比画面，结尾留模板清单引导收藏",
          tags: ["职场提效", "汇报模板"],
          summary: "年终与周报节点，直接套用的结构化汇报对比内容收藏与转发需求高。",
          targetAudience: "22–35 岁职场打工人，痛点是做了很多事但汇报抓不住重点。",
          hookScript: "周报还在流水账记满一页？换成这三段结构，领导一眼看到你的产出。",
          beatOutline: [
            "0-3s 开场：流水账 vs 三段式结构化截图左右反差",
            "4-24s 展开：拆解「结论前置 / 量化数据 / 下周卡点」",
            "25-32s 转化：定格模板页引导收藏复制"
          ],
          pitfalls: "避免整段念概念，必须配一条真实改写前后对照。"
        }
      ]
    };
    return JSON.stringify(tpl, null, 2);
  }

  global.SMW_HOTSPOT_API_SLOT = {
    enabled: true,
    endpoint: "data/hotspots.json",
    lastStatus: "idle",
    lastMessage: "当前使用内置脱敏示例，点击「拉取快照」可同步最新 JSON 快照。",
    parseHotspotsText: parseHotspotsText,
    buildTemplateJson: buildTemplateJson,
    fetchSnapshot: async function (customUrl) {
      var targetUrl = customUrl || this.endpoint || "data/hotspots.json";
      var proto = (global.location && global.location.protocol) || "";
      if (proto === "file:") {
        var fileMsg = "当前为本地 file:// 打开，浏览器限制 fetch 本地 JSON，请点击「导入 JSON」手动选择 data/hotspots.json";
        this.lastStatus = "file_protocol";
        this.lastMessage = fileMsg;
        return { ok: false, reason: "file_protocol", message: fileMsg };
      }
      var seq = Store.nextSeq();
      try {
        var resp = await global.fetch(targetUrl, { cache: "no-cache" });
        if (!resp.ok) throw new Error("HTTP " + resp.status + "（未找到快照文件或服务未就绪）");
        var text = await resp.text();
        if (seq !== Store.getState().buildSeq) return { ok: false, reason: "stale", message: "已被更新请求替代" };
        var arr = parseHotspotsText(text);
        var added = Store.importHotspots(arr, "快照 " + targetUrl, "snapshot");
        var stats = Store.getLastHotspotImport() || { added: added, duplicated: 0, skipped: 0 };
        var okMsg = "快照同步成功：新增 " + stats.added + " 条，去重 " + stats.duplicated + " 条";
        this.lastStatus = "ok";
        this.lastMessage = okMsg;
        return { ok: true, added: stats.added, duplicated: stats.duplicated, skipped: stats.skipped, total: Store.getState().hotspots.length, message: okMsg };
      } catch (err) {
        var errMsg = "拉取快照失败：" + (err && err.message ? err.message : "网络异常");
        this.lastStatus = "error";
        this.lastMessage = errMsg;
        return { ok: false, reason: "fetch_error", message: errMsg };
      }
    }
  };

  var localState = {
    niche: "all",
    platform: "all",
    level: "all",
    keyword: "",
    sortBy: "heat", // heat | level | lifecycle
    showAll: false,
    showQuickAdd: false,
    activeDetailId: null
  };

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function pfLabel(id) {
    var hit = (Rules.PLATFORMS || []).find(function (p) { return p.id === id; });
    return hit ? hit.label : id;
  }

  function pfBadgeClass(id) {
    if (id === "xiaohongshu") return "pf-badge-round is-xhs";
    if (id === "bilibili") return "pf-badge-round is-bili";
    if (id === "weibo") return "pf-badge-round is-wb";
    return "pf-badge-round";
  }

  function levelTagClass(lvl) {
    if (lvl === "飙升") return "tag-surge";
    if (lvl === "新晋") return "tag-new";
    return "tag-steady";
  }

  function levelCardClass(lvl) {
    if (lvl === "飙升") return "is-surge";
    if (lvl === "新晋") return "is-new";
    return "is-steady";
  }

  function originBadgeHtml(origin) {
    if (origin === "manual") return '<span class="tag m1-origin-tag is-manual">手动</span>';
    if (origin === "snapshot") return '<span class="tag m1-origin-tag is-snapshot">快照</span>';
    if (origin === "json") return '<span class="tag m1-origin-tag is-json">导入</span>';
    return "";
  }

  function triggerDownload(filename, content, mime) {
    var blob = new Blob([content], { type: mime || "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function getNicheStats(allHotspots) {
    var counts = {};
    (allHotspots || []).forEach(function (h) {
      var n = String(h.niche || "综合").trim() || "综合";
      counts[n] = (counts[n] || 0) + 1;
    });
    return Object.keys(counts).sort(function (a, b) {
      return counts[b] - counts[a] || a.localeCompare(b, "zh-CN");
    }).map(function (n) { return { name: n, count: counts[n] }; });
  }

  function getFilteredHotspots(allHotspots) {
    var niche = localState.niche;
    var pf = localState.platform;
    var lv = localState.level;
    var kw = String(localState.keyword || "").trim().toLowerCase();

    var list = (allHotspots || []).filter(function (h) {
      if (niche !== "all" && (String(h.niche || "综合").trim() || "综合") !== niche) return false;
      if (pf !== "all" && h.platform !== pf) return false;
      if (lv !== "all" && h.level !== lv) return false;
      if (kw) {
        var eh = Store.enrichHotspot(h);
        var hay = [eh.title, eh.niche, eh.summary, eh.angleHint, eh.targetAudience, eh.hookScript].concat(eh.tags || []).join(" ").toLowerCase();
        if (hay.indexOf(kw) < 0) return false;
      }
      return true;
    });

    if (localState.sortBy === "level") {
      var lvOrder = { "飙升": 3, "新晋": 2, "持续": 1 };
      list.sort(function (a, b) { return (lvOrder[b.level] || 0) - (lvOrder[a.level] || 0) || (b.heatScore || 0) - (a.heatScore || 0); });
    } else if (localState.sortBy === "lifecycle") {
      var lcOrder = { "爆发期": 3, "爬坡期": 2, "长尾期": 1 };
      list.sort(function (a, b) { return (lcOrder[b.lifecycle] || 0) - (lcOrder[a.lifecycle] || 0) || (b.heatScore || 0) - (a.heatScore || 0); });
    } else {
      list.sort(function (a, b) { return (b.heatScore || 0) - (a.heatScore || 0); });
    }
    return list;
  }

  function getVisibleSlice(filtered) {
    var isFocused = localState.niche !== "all" || localState.platform !== "all" || localState.level !== "all" || Boolean(String(localState.keyword || "").trim());
    if (localState.showAll || isFocused || filtered.length <= FEATURED_LIMIT) {
      return { visible: filtered, hiddenCount: 0, isCapped: false };
    }
    return {
      visible: filtered.slice(0, FEATURED_LIMIT),
      hiddenCount: filtered.length - FEATURED_LIMIT,
      isCapped: true
    };
  }

  function buildCardsHtml(visible) {
    if (!visible.length) {
      return (
        '<div class="comic-card is-cream" style="grid-column:1/-1;text-align:center;padding:38px 20px;">' +
        Chars.renderAvatar("shinchan-confused", { size: 60, alt: "暂未匹配" }) +
        '<div style="margin-top:10px;font-weight:800;font-size:14.5px;">没有匹配的热点灵感卡片</div>' +
        '<div style="font-size:12.5px;color:var(--ink-soft);margin-top:4px;">可切换回「全部赛道」、清空搜索词，或点击「+ 速记灵感」新增一条。</div>' +
        '</div>'
      );
    }

    return visible.map(function (rawHs) {
      var hs = Store.enrichHotspot(rawHs);
      var barColor = hs.level === "飙升" ? "#E86658" : hs.level === "新晋" ? "#2F8EE5" : "#E5AE3A";
      var medalRank = hs.level === "飙升" ? 0 : hs.level === "新晋" ? 1 : 2;
      var isCustom = hs.origin && hs.origin !== "demo";
      var delBtn = isCustom
        ? '<button type="button" class="m1-del-btn" data-del-hs="' + esc(hs.id) + '" title="移除该热点" aria-label="移除该热点">' + Chars.renderIcon("trash", { size: 13 }) + '</button>'
        : "";

      return (
        '<article class="hotspot-card ' + levelCardClass(hs.level) + '" data-open-hs-card="' + esc(hs.id) + '">' +
        '  <div class="hs-top">' +
        '    <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">' +
        Chars.renderRibbonMedal(hs.heatScore, medalRank) +
        '      <div style="min-width:0;flex:1;display:flex;gap:5px;flex-wrap:wrap;align-items:center;">' +
        '        <span class="' + pfBadgeClass(hs.platform) + '">' + esc(pfLabel(hs.platform)) + '</span>' +
        '        <span class="tag tag-cream">' + esc(hs.niche) + '</span>' +
        '        <span class="tag ' + levelTagClass(hs.level) + '">' + esc(hs.level) + '</span>' +
        originBadgeHtml(hs.origin) +
        '      </div>' +
        '    </div>' +
        delBtn +
        '  </div>' +
        '  <h3 class="hs-title">' + esc(hs.title) + '</h3>' +
        '  <p class="m1-summary-text">' + esc(hs.summary) + '</p>' +
        '  <div class="hs-heat-row">' +
        '    <div class="energy-bar" style="flex:1;"><div class="energy-fill" style="width:' + Math.max(8, Math.min(100, hs.heatScore)) + '%;background-color:' + barColor + ';"></div></div>' +
        '    <span class="tabular-nums m1-heat-num">' + hs.heatScore + '</span>' +
        '  </div>' +
        '  <div class="hs-foot">' +
        '    <button type="button" class="btn btn-sm" data-open-hs="' + esc(hs.id) + '">' + Chars.renderIcon("file", { size: 13 }) + '<span>查看详案</span></button>' +
        '    <button type="button" class="btn btn-door btn-sm" data-send-hs="' + esc(hs.id) + '">' + Chars.renderIcon("send", { size: 13 }) + '<span>带入 M5</span></button>' +
        '  </div>' +
        '</article>'
      );
    }).join("");
  }

  function renderDetailDrawer(container, hotspotId) {
    var mask = container.querySelector("#m1DetailDrawerMask");
    var body = container.querySelector("#m1DetailDrawerBody");
    var titleEl = container.querySelector("#m1DetailDrawerTitle");
    if (!mask || !body) return;

    if (!hotspotId) {
      mask.hidden = true;
      localState.activeDetailId = null;
      return;
    }
    var raw = (Store.getState().hotspots || []).find(function (h) { return h.id === hotspotId; });
    if (!raw) {
      mask.hidden = true;
      localState.activeDetailId = null;
      return;
    }
    var hs = Store.enrichHotspot(raw);
    localState.activeDetailId = hs.id;
    if (titleEl) titleEl.textContent = "灵感详案 · " + hs.niche;

    var tagsHtml = (hs.tags || []).map(function (t) { return '<span class="tag">#' + esc(t) + '</span>'; }).join("");
    var beatsHtml = (hs.beatOutline || []).map(function (b, i) {
      return '<li class="m1-beat-item"><span class="act-dot">' + (i + 1) + '</span><span>' + esc(b) + '</span></li>';
    }).join("");

    body.innerHTML =
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
      '  <span class="' + pfBadgeClass(hs.platform) + '">' + esc(pfLabel(hs.platform)) + '</span>' +
      '  <span class="tag ' + levelTagClass(hs.level) + '">' + esc(hs.level) + ' · 热度 ' + hs.heatScore + '</span>' +
      '  <span class="tag tag-cream">' + esc(hs.lifecycle || "爬坡期") + '</span>' +
      originBadgeHtml(hs.origin) +
      '</div>' +
      '<h3 style="font-size:17px;line-height:1.4;color:var(--ink);">' + esc(hs.title) + '</h3>' +
      '<div style="display:flex;gap:5px;flex-wrap:wrap;">' + tagsHtml + '</div>' +
      '<div class="m1-detail-section">' +
      '  <div class="m1-detail-head">爆点背景与为什么火</div>' +
      '  <p>' + esc(hs.summary) + '</p>' +
      '</div>' +
      '<div class="m1-detail-section">' +
      '  <div class="m1-detail-head">核心受众与痛点</div>' +
      '  <p>' + esc(hs.targetAudience) + '</p>' +
      '</div>' +
      '<div class="m1-detail-section is-highlight">' +
      '  <div class="m1-detail-head" style="display:flex;justify-content:space-between;align-items:center;">' +
      '    <span>前 3 秒可直接开拍话术</span>' +
      '    <button type="button" class="text-link-btn" id="btnCopyM1Hook">复制话术</button>' +
      '  </div>' +
      '  <p id="m1HookScriptText" style="font-weight:700;color:var(--ink);">“' + esc(hs.hookScript) + '”</p>' +
      '</div>' +
      '<div class="m1-detail-section">' +
      '  <div class="m1-detail-head">三步拍摄 / 图文分镜骨架</div>' +
      '  <ul class="m1-beat-list">' + beatsHtml + '</ul>' +
      '</div>' +
      '<div class="m1-detail-section is-warn">' +
      '  <div class="m1-detail-head">实拍与选题避坑提醒</div>' +
      '  <p>' + esc(hs.pitfalls) + '</p>' +
      '</div>' +
      '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:4px;">' +
      '  <button type="button" class="btn btn-sm" id="btnM1DrawerClose2">关闭</button>' +
      '  <button type="button" class="btn btn-door btn-sm" id="btnM1DrawerSendM5">' + Chars.renderIcon("send", { size: 13 }) + '<span>一键带入 M5 发散</span></button>' +
      '</div>';

    mask.hidden = false;

    var copyBtn = body.querySelector("#btnCopyM1Hook");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(hs.hookScript).then(function () {
            global.SMW_APP.toast("已复制前 3 秒开场话术", "ok");
          }).catch(function () {
            global.SMW_APP.toast("请直接选中话术文字手动复制", "warn");
          });
        } else {
          global.SMW_APP.toast("当前环境不支持一键剪贴板，请直接选中文字复制", "warn");
        }
      });
    }
    var sendBtn = body.querySelector("#btnM1DrawerSendM5");
    if (sendBtn) {
      sendBtn.addEventListener("click", function () {
        mask.hidden = true;
        Store.sendHotspotToM5(hs.id);
        Modules.switchTo("m5");
        global.SMW_APP.toast("任意门已将该灵感详案传送至 M5 发散", "ok");
      });
    }
    var close2 = body.querySelector("#btnM1DrawerClose2");
    if (close2) close2.addEventListener("click", function () { renderDetailDrawer(container, null); });
  }

  function bindCardEvents(container, gridEl) {
    if (!gridEl) return;
    gridEl.querySelectorAll("[data-send-hs]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        Store.sendHotspotToM5(btn.getAttribute("data-send-hs"));
        Modules.switchTo("m5");
        global.SMW_APP.toast("任意门已将该热点传送至 M5 并预选发散", "ok");
      });
    });
    gridEl.querySelectorAll("[data-del-hs]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (Store.removeHotspot(btn.getAttribute("data-del-hs"))) {
          global.SMW_APP.toast("已从热点池移除该条记录", "ok");
        }
      });
    });
    gridEl.querySelectorAll("[data-open-hs]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        renderDetailDrawer(container, btn.getAttribute("data-open-hs"));
      });
    });
    gridEl.querySelectorAll("[data-open-hs-card]").forEach(function (card) {
      card.addEventListener("click", function () {
        renderDetailDrawer(container, card.getAttribute("data-open-hs-card"));
      });
    });
  }

  function renderCardsOnly(container) {
    if (!container) return;
    var allHotspots = Store.getState().hotspots || [];
    var filtered = getFilteredHotspots(allHotspots);
    var slice = getVisibleSlice(filtered);
    var gridEl = container.querySelector("#m1CardsGrid");
    if (gridEl) {
      gridEl.innerHTML = buildCardsHtml(slice.visible);
      bindCardEvents(container, gridEl);
    }
    var matchEl = container.querySelector("#m1MatchBadge");
    if (matchEl) {
      matchEl.textContent = slice.isCapped
        ? "精选 " + slice.visible.length + " / 共 " + filtered.length + " 条"
        : "匹配 " + filtered.length + " / " + allHotspots.length + " 条";
    }
    var kpiCount = container.querySelector("#m1KpiMatch");
    if (kpiCount) kpiCount.textContent = filtered.length + " / " + allHotspots.length;
    var moreWrap = container.querySelector("#m1MoreWrap");
    if (moreWrap) {
      if (slice.isCapped) {
        moreWrap.innerHTML = '<button type="button" id="btnM1ToggleShowAll" class="btn btn-sm">展开其余 ' + slice.hiddenCount + ' 条灵感 ▼</button>';
        moreWrap.querySelector("#btnM1ToggleShowAll").addEventListener("click", function () {
          localState.showAll = true;
          renderCardsOnly(container);
        });
      } else if (localState.showAll && filtered.length > FEATURED_LIMIT && localState.niche === "all" && !localState.keyword.trim()) {
        moreWrap.innerHTML = '<button type="button" id="btnM1ToggleShowAll" class="btn btn-sm">收起为精选前 ' + FEATURED_LIMIT + ' 条 ▲</button>';
        moreWrap.querySelector("#btnM1ToggleShowAll").addEventListener("click", function () {
          localState.showAll = false;
          renderCardsOnly(container);
        });
      } else {
        moreWrap.innerHTML = "";
      }
    }
  }

  function render(container) {
    if (!container) return;
    var st = Store.getState();
    var allHotspots = st.hotspots || [];
    var nicheStats = getNicheStats(allHotspots);
    var filtered = getFilteredHotspots(allHotspots);
    var slice = getVisibleSlice(filtered);

    var surgeCount = allHotspots.filter(function (h) { return h.level === "飙升"; }).length;
    var customCount = allHotspots.filter(function (h) { return h.origin && h.origin !== "demo"; }).length;

    var nicheTabsHtml =
      '<button type="button" class="m1-niche-pill' + (localState.niche === "all" ? " is-active" : "") + '" data-m1-niche="all">全部赛道 <span class="m1-niche-cnt">' + allHotspots.length + '</span></button>' +
      nicheStats.map(function (ns) {
        return '<button type="button" class="m1-niche-pill' + (localState.niche === ns.name ? " is-active" : "") + '" data-m1-niche="' + esc(ns.name) + '">' + esc(ns.name) + ' <span class="m1-niche-cnt">' + ns.count + '</span></button>';
      }).join("");

    var slot = global.SMW_HOTSPOT_API_SLOT;
    var slotLabel = slot && slot.lastStatus === "ok"
      ? "快照已同步"
      : slot && slot.lastStatus === "file_protocol"
        ? "离线导入模式"
        : "示例快照就绪";

    var resetBtnHtml = customCount > 0
      ? '<button type="button" id="btnM1ResetDemo" class="btn btn-sm">' + Chars.renderIcon("refresh", { size: 13 }) + '<span>重置示例</span></button>'
      : "";

    container.innerHTML =
      '<section class="m1-hero">' +
      '  <span class="washi-tape is-blue m1-hero-tape" aria-hidden="true"></span>' +
      '  <div class="m1-hero-inner">' +
      '    <div class="m1-hero-copy">' +
      '      <div class="m1-hero-title-row">' +
      '        <h2 class="m1-hero-title">社媒热点灵感池</h2>' +
      '        <span class="tag tag-cream">脱敏示例 · 按赛道分类 · 含拍摄详案</span>' +
      '      </div>' +
      '      <p class="m1-hero-desc">先选赛道缩小范围，默认精选热度 Top ' + FEATURED_LIMIT + ' 减少信息噪音；点击任意卡片可打开<strong>完整拍摄详案</strong>（爆点背景、受众、3 秒开场话术、3 步分镜与避坑），再一键送去 M5 发散。</p>' +
      '      <div class="m1-hero-actions">' +
      '        <button type="button" id="btnM1FetchSnapshot" class="btn btn-primary btn-sm">' + Chars.renderIcon("refresh", { size: 14 }) + '<span>拉取快照</span></button>' +
      '        <button type="button" id="btnM1ImportJson" class="btn btn-blue btn-sm">' + Chars.renderIcon("upload", { size: 14 }) + '<span>导入 JSON</span></button>' +
      '        <button type="button" id="btnM1DownloadTpl" class="btn btn-sm">' + Chars.renderIcon("file", { size: 14 }) + '<span>模板</span></button>' +
      '        <button type="button" id="btnM1ExportJson" class="btn btn-sm">' + Chars.renderIcon("download", { size: 14 }) + '<span>导出</span></button>' +
      resetBtnHtml +
      '        <input type="file" id="m1HotspotFileInput" accept=".json,application/json" hidden />' +
      '      </div>' +
      '    </div>' +
      '    <div class="m1-hero-mascot" aria-hidden="true">' +
      Chars.renderAvatar("shinchan", { size: 76, alt: "灵感速记小助手" }) +
      '    </div>' +
      '  </div>' +
      '</section>' +

      '<div class="kpi-strip m1-kpi-strip">' +
      '  <div class="kpi-strip-item is-highlight">' +
      '    <div class="kpi-label"><span>当前匹配</span><span class="tag tag-blue">按赛道聚焦</span></div>' +
      '    <div class="kpi-value tabular-nums" id="m1KpiMatch">' + filtered.length + ' / ' + allHotspots.length + '</div>' +
      '    <div class="kpi-sub">覆盖 ' + nicheStats.length + ' 个细分赛道</div>' +
      '  </div>' +
      '  <div class="kpi-strip-item">' +
      '    <div class="kpi-label"><span>飙升热点</span></div>' +
      '    <div class="kpi-value tabular-nums" style="color:var(--coral);">' + surgeCount + '</div>' +
      '    <div class="kpi-sub">爆发期高优先级灵感</div>' +
      '  </div>' +
      '  <div class="kpi-strip-item">' +
      '    <div class="kpi-label"><span>详案完整率</span></div>' +
      '    <div class="kpi-value tabular-nums" style="color:var(--mint-text);">100%</div>' +
      '    <div class="kpi-sub">全部含话术与 3 步分镜</div>' +
      '  </div>' +
      '  <div class="kpi-strip-item">' +
      '    <div class="kpi-label"><span>快照接口槽位</span></div>' +
      '    <div class="kpi-value" style="font-size:16.5px;padding-top:4px;color:var(--blue-text);">' + esc(slotLabel) + '</div>' +
      '    <div class="kpi-sub">data/hotspots.json</div>' +
      '  </div>' +
      '</div>' +

      '<div class="m1-panel">' +
      '  <div class="m1-niche-row">' +
      '    <div class="m1-niche-tabs" role="tablist" aria-label="按赛道分类">' + nicheTabsHtml + '</div>' +
      '    <span id="m1MatchBadge" class="tag tag-cream tabular-nums">' + (slice.isCapped ? "精选 " + slice.visible.length + " / 共 " + filtered.length + " 条" : "匹配 " + filtered.length + " / " + allHotspots.length + " 条") + '</span>' +
      '  </div>' +

      '  <div class="m1-compact-bar">' +
      '    <div class="m1-compact-selects">' +
      '      <select id="m1PfSelect" class="select" aria-label="筛选平台">' +
      '        <option value="all"' + (localState.platform === "all" ? " selected" : "") + '>全部平台</option>' +
      '        <option value="douyin"' + (localState.platform === "douyin" ? " selected" : "") + '>抖音</option>' +
      '        <option value="xiaohongshu"' + (localState.platform === "xiaohongshu" ? " selected" : "") + '>小红书</option>' +
      '        <option value="bilibili"' + (localState.platform === "bilibili" ? " selected" : "") + '>B站</option>' +
      '        <option value="weibo"' + (localState.platform === "weibo" ? " selected" : "") + '>微博</option>' +
      '      </select>' +
      '      <select id="m1LvSelect" class="select" aria-label="筛选热度等级">' +
      '        <option value="all"' + (localState.level === "all" ? " selected" : "") + '>全部等级</option>' +
      '        <option value="飙升"' + (localState.level === "飙升" ? " selected" : "") + '>飙升</option>' +
      '        <option value="新晋"' + (localState.level === "新晋" ? " selected" : "") + '>新晋</option>' +
      '        <option value="持续"' + (localState.level === "持续" ? " selected" : "") + '>持续</option>' +
      '      </select>' +
      '      <select id="m1SortSelect" class="select" aria-label="热点排序方式">' +
      '        <option value="heat"' + (localState.sortBy === "heat" ? " selected" : "") + '>按热度分降序</option>' +
      '        <option value="level"' + (localState.sortBy === "level" ? " selected" : "") + '>按等级（飙升优先）</option>' +
      '        <option value="lifecycle"' + (localState.sortBy === "lifecycle" ? " selected" : "") + '>按周期（爆发期优先）</option>' +
      '      </select>' +
      '    </div>' +
      '    <div class="m1-filter-right">' +
      '      <div class="m1-search-box">' +
      Chars.renderIcon("search", { size: 14, className: "m1-search-ico" }) +
      '        <input type="text" id="m1SearchInput" class="m1-search-input" value="' + esc(localState.keyword) + '" placeholder="搜标题 / 摘要 / 话术 / 标签" aria-label="搜索热点" />' +
      '      </div>' +
      '      <button type="button" id="btnToggleQuickAdd" class="btn btn-sm ' + (localState.showQuickAdd ? "btn-blue" : "btn-primary") + '">' + Chars.renderIcon("plus", { size: 14 }) + '<span>' + (localState.showQuickAdd ? "收起速记" : "速记灵感") + '</span></button>' +
      '    </div>' +
      '  </div>' +

      '  <div id="m1QuickAddWrap" class="m1-quick-wrap"' + (localState.showQuickAdd ? "" : " hidden") + '>' +
      '    <form id="m1QuickAddForm" class="quick-add-bar">' +
      '      <select id="m1NewPlatform" class="select" aria-label="热点平台">' +
      '        <option value="douyin">抖音</option><option value="xiaohongshu">小红书</option><option value="bilibili">B站</option><option value="weibo">微博</option>' +
      '      </select>' +
      '      <select id="m1NewNiche" class="select" aria-label="热点赛道">' +
      '        <option value="职场效率">职场效率</option><option value="居家好物">居家好物</option><option value="手工手账">手工手账</option><option value="数码外设">数码外设</option><option value="摄影入门">摄影入门</option><option value="科技尝鲜">科技尝鲜</option><option value="综合">综合</option>' +
      '      </select>' +
      '      <input id="m1NewTitle" class="input" type="text" placeholder="灵感标题（必填）" required />' +
      '      <input id="m1NewHeat" class="input tabular-nums" type="number" min="1" max="100" value="85" aria-label="热度分" />' +
      '      <select id="m1NewLevel" class="select" aria-label="热度等级">' +
      '        <option value="飙升">飙升</option><option value="新晋" selected>新晋</option><option value="持续">持续</option>' +
      '      </select>' +
      '      <button type="submit" class="btn btn-primary btn-sm">确认上墙</button>' +
      '    </form>' +
      '    <input id="m1NewAngle" class="input" style="margin-top:8px;" type="text" placeholder="切入方向 / 一句话亮点（选填，不填则系统自动生成结构化拍摄详案）" aria-label="切入方向" />' +
      '  </div>' +
      '</div>' +

      '<div id="m1CardsGrid" class="grid-3">' + buildCardsHtml(slice.visible) + '</div>' +
      '<div id="m1MoreWrap" class="m1-more-wrap"></div>' +

      '<div id="m1DetailDrawerMask" class="drawer-mask" hidden>' +
      '  <div class="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="m1DetailDrawerTitle">' +
      '    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid #ECEEF3;">' +
      '      <div style="display:flex;align-items:center;gap:8px;">' +
      Chars.renderAvatar("doraemon-bell", { size: 26, alt: "详案" }) +
      '        <h3 id="m1DetailDrawerTitle" style="font-size:15.5px;font-weight:800;">灵感详案</h3>' +
      '      </div>' +
      '      <button type="button" class="icon-btn" id="btnCloseM1Drawer" aria-label="关闭详案">' + Chars.renderIcon("x", { size: 16 }) + '</button>' +
      '    </div>' +
      '    <div id="m1DetailDrawerBody" style="display:flex;flex-direction:column;gap:12px;"></div>' +
      '  </div>' +
      '</div>';

    // -------------------- 事件绑定 --------------------
    renderCardsOnly(container);

    container.querySelectorAll("[data-m1-niche]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        localState.niche = btn.getAttribute("data-m1-niche");
        render(container);
      });
    });

    container.querySelector("#m1PfSelect").addEventListener("change", function (e) {
      localState.platform = e.target.value;
      render(container);
    });
    container.querySelector("#m1LvSelect").addEventListener("change", function (e) {
      localState.level = e.target.value;
      render(container);
    });
    container.querySelector("#m1SortSelect").addEventListener("change", function (e) {
      localState.sortBy = e.target.value;
      renderCardsOnly(container);
    });

    var searchEl = container.querySelector("#m1SearchInput");
    if (searchEl) {
      searchEl.addEventListener("input", function (e) {
        localState.keyword = e.target.value;
        renderCardsOnly(container);
      });
    }

    var toggleQuickBtn = container.querySelector("#btnToggleQuickAdd");
    if (toggleQuickBtn) {
      toggleQuickBtn.addEventListener("click", function () {
        localState.showQuickAdd = !localState.showQuickAdd;
        var wrap = container.querySelector("#m1QuickAddWrap");
        if (wrap) wrap.hidden = !localState.showQuickAdd;
        toggleQuickBtn.className = "btn btn-sm " + (localState.showQuickAdd ? "btn-blue" : "btn-primary");
        toggleQuickBtn.innerHTML = Chars.renderIcon("plus", { size: 14 }) + '<span>' + (localState.showQuickAdd ? "收起速记" : "速记灵感") + '</span>';
      });
    }

    var drawerMask = container.querySelector("#m1DetailDrawerMask");
    var closeBtn = container.querySelector("#btnCloseM1Drawer");
    if (closeBtn) closeBtn.addEventListener("click", function () { renderDetailDrawer(container, null); });
    if (drawerMask) {
      drawerMask.addEventListener("click", function (e) {
        if (e.target === drawerMask) renderDetailDrawer(container, null);
      });
    }

    var fetchBtn = container.querySelector("#btnM1FetchSnapshot");
    if (fetchBtn) {
      fetchBtn.addEventListener("click", async function () {
        fetchBtn.disabled = true;
        var res = await global.SMW_HOTSPOT_API_SLOT.fetchSnapshot();
        fetchBtn.disabled = false;
        if (res.ok) {
          global.SMW_APP.toast(res.message, "ok");
          render(container);
        } else if (res.reason === "file_protocol") {
          global.SMW_APP.toast(res.message, "warn");
          render(container);
        } else if (res.reason !== "stale") {
          global.SMW_APP.toast(res.message, "err");
        }
      });
    }

    var fileInp = container.querySelector("#m1HotspotFileInput");
    fileInp.addEventListener("click", function (e) { e.stopPropagation(); });
    container.querySelector("#btnM1ImportJson").addEventListener("click", function (e) {
      e.stopPropagation();
      fileInp.click();
    });
    fileInp.addEventListener("change", async function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      var seq = Store.nextSeq();
      try {
        var text = await file.text();
        if (seq !== Store.getState().buildSeq) return;
        var arr = parseHotspotsText(text);
        Store.importHotspots(arr, "已导入：" + file.name, "json");
        var stats = Store.getLastHotspotImport() || { added: 0, duplicated: 0 };
        global.SMW_APP.toast("导入完成：新增 " + stats.added + " 条，去重 " + stats.duplicated + " 条", "ok");
        render(container);
      } catch (err) {
        global.SMW_APP.toast("导入 JSON 失败：" + (err.message || "格式错误"), "err");
      }
    });

    container.querySelector("#btnM1DownloadTpl").addEventListener("click", function () {
      triggerDownload("hotspots-template.json", buildTemplateJson());
      global.SMW_APP.toast("已下载热点模板 hotspots-template.json", "ok");
    });
    container.querySelector("#btnM1ExportJson").addEventListener("click", function () {
      var payload = Store.exportHotspotsPayload();
      triggerDownload("hotspots-snapshot.json", JSON.stringify(payload, null, 2));
      global.SMW_APP.toast("已导出当前热点池（共 " + payload.total + " 条）", "ok");
    });

    var resetBtn = container.querySelector("#btnM1ResetDemo");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        Store.resetHotspotsToDemo();
        localState.niche = "all";
        localState.showAll = false;
        global.SMW_HOTSPOT_API_SLOT.lastStatus = "idle";
        global.SMW_APP.toast("已恢复为内置 12 条脱敏示例热点", "ok");
      });
    }

    container.querySelector("#m1QuickAddForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var titleEl = container.querySelector("#m1NewTitle");
      var title = String(titleEl.value || "").trim();
      if (!title) return;
      var angleEl = container.querySelector("#m1NewAngle");
      var created = Store.addHotspot({
        platform: container.querySelector("#m1NewPlatform").value,
        niche: container.querySelector("#m1NewNiche").value,
        title: title,
        heatScore: Number(container.querySelector("#m1NewHeat").value) || 85,
        level: container.querySelector("#m1NewLevel").value,
        lifecycle: "爬坡期",
        angleHint: angleEl ? String(angleEl.value || "").trim() : ""
      });
      localState.showQuickAdd = false;
      localState.niche = "all";
      localState.showAll = false;
      global.SMW_APP.toast("已速记上墙并自动补齐拍摄详案", "ok");
      render(container);
      if (created) renderDetailDrawer(container, created.id);
    });

    if (localState.activeDetailId) {
      renderDetailDrawer(container, localState.activeDetailId);
    }
  }

  Modules.register({
    id: "m1",
    viewId: "view-m1",
    topbarTitle: "热点灵感池",
    topbarSubtitle: "M1 · 赛道分类 · 精选减负 · 深度拍摄详案",
    onEnter: function (el) {
      localState.platform = Store.getState().globalPlatform;
      render(el);
    }
  });

  Store.subscribe(function (_, reason) {
    if (Modules.getActiveId() !== "m1") return;
    if (reason === "platform") localState.platform = Store.getState().globalPlatform;
    if (reason === "platform" || reason === "hotspots") {
      render(document.getElementById("view-m1"));
    }
  });
})(window);
