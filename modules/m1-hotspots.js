/* ==========================================================================
   M1 社媒热点灵感池（modules/m1-hotspots.js）
   阶段二精修版（v3.0 卡通动漫手账风）：
   - 对接标准快照 data/hotspots.json（预留 GitHub Actions 定时更新槽位）
   - 支持拉取快照 / 导入 JSON / 下载模板 / 导出当前池 / 无失焦实时搜索 / 快速速记 / 删除非默认条目
   - 严格遵守交互四件套（[hidden] / stopPropagation / value="" / buildSeq）
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var Chars = global.SMW_Characters;
  var Modules = global.SMW_Modules;

  function parseHotspotsText(rawText) {
    var clean = String(rawText || "").replace(/^\uFEFF/, "").trim();
    if (!clean) {
      throw new Error("文件内容为空");
    }
    var data;
    try {
      data = JSON.parse(clean);
    } catch (e) {
      throw new Error("JSON 语法解析失败：" + (e.message || "格式不合法"));
    }
    var arr = Array.isArray(data) ? data : (data && Array.isArray(data.hotspots) ? data.hotspots : null);
    if (!arr) {
      throw new Error("JSON 结构需为数组 [...] 或包含 hotspots 数组的对象");
    }
    return arr;
  }

  function buildTemplateJson() {
    var tpl = {
      schemaVersion: "2.0",
      source: "自定义 hotspots.json 导入模板（请将演示条目替换为真实热点）",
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
          tags: ["职场提效", "汇报模板"]
        },
        {
          id: "HS-CUSTOM-002",
          platform: "xiaohongshu",
          level: "新晋",
          heatScore: 84,
          title: "示例热点：奶油纸感周计划手账配色与排版拆解",
          lifecycle: "爬坡期",
          niche: "手工手账",
          angleHint: "直接展示 3 组柔和色值 + 打印留白尺寸，降低新手照抄门槛",
          tags: ["手账排版", "配色公式"]
        }
      ]
    };
    return JSON.stringify(tpl, null, 2);
  }

  // 标准快照接口槽位（GitHub Actions / 未来后端实时热榜均可直接挂载）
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
        var fileMsg = "当前为本地 file:// 打开，浏览器安全策略限制 fetch 本地 JSON，请点击「导入 hotspots.json」手动选择 data/hotspots.json";
        this.lastStatus = "file_protocol";
        this.lastMessage = fileMsg;
        return { ok: false, reason: "file_protocol", message: fileMsg };
      }
      var seq = Store.nextSeq();
      try {
        var resp = await global.fetch(targetUrl, { cache: "no-cache" });
        if (!resp.ok) {
          throw new Error("HTTP " + resp.status + "（未找到快照文件或服务未就绪）");
        }
        var text = await resp.text();
        if (seq !== Store.getState().buildSeq) {
          return { ok: false, reason: "stale", message: "已被更新请求替代" };
        }
        var arr = parseHotspotsText(text);
        var added = Store.importHotspots(arr, "快照 " + targetUrl, "snapshot");
        var stats = Store.getLastHotspotImport() || { added: added, duplicated: 0, skipped: 0 };
        var okMsg = "快照同步成功：新增 " + stats.added + " 条，自动去重 " + stats.duplicated + " 条" + (stats.skipped ? "，跳过空项 " + stats.skipped + " 条" : "");
        this.lastStatus = "ok";
        this.lastMessage = okMsg;
        return {
          ok: true,
          added: stats.added,
          duplicated: stats.duplicated,
          skipped: stats.skipped,
          total: Store.getState().hotspots.length,
          message: okMsg
        };
      } catch (err) {
        var errMsg = "拉取快照失败：" + (err && err.message ? err.message : "网络异常");
        this.lastStatus = "error";
        this.lastMessage = errMsg;
        return { ok: false, reason: "fetch_error", message: errMsg };
      }
    }
  };

  var localState = {
    platform: "all",
    level: "all",
    keyword: "",
    sortBy: "heat" // heat | level | lifecycle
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
    if (origin === "manual") return '<span class="tag m1-origin-tag is-manual">手动速记</span>';
    if (origin === "snapshot") return '<span class="tag m1-origin-tag is-snapshot">快照导入</span>';
    if (origin === "json") return '<span class="tag m1-origin-tag is-json">JSON导入</span>';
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

  function getFilteredHotspots(allHotspots) {
    var pf = localState.platform;
    var lv = localState.level;
    var kw = String(localState.keyword || "").trim().toLowerCase();

    var list = (allHotspots || []).filter(function (h) {
      if (pf !== "all" && h.platform !== pf) return false;
      if (lv !== "all" && h.level !== lv) return false;
      if (kw) {
        var hay = [h.title, h.niche, h.angleHint, h.lifecycle].concat(h.tags || []).join(" ").toLowerCase();
        if (hay.indexOf(kw) < 0) return false;
      }
      return true;
    });

    if (localState.sortBy === "level") {
      var lvOrder = { "飙升": 3, "新晋": 2, "持续": 1 };
      list.sort(function (a, b) {
        return (lvOrder[b.level] || 0) - (lvOrder[a.level] || 0) || (b.heatScore || 0) - (a.heatScore || 0);
      });
    } else if (localState.sortBy === "lifecycle") {
      var lcOrder = { "爆发期": 3, "爬坡期": 2, "长尾期": 1 };
      list.sort(function (a, b) {
        return (lcOrder[b.lifecycle] || 0) - (lcOrder[a.lifecycle] || 0) || (b.heatScore || 0) - (a.heatScore || 0);
      });
    } else {
      list.sort(function (a, b) { return (b.heatScore || 0) - (a.heatScore || 0); });
    }
    return list;
  }

  function buildCardsHtml(filtered) {
    if (!filtered.length) {
      return (
        '<div class="comic-card is-cream" style="grid-column:1/-1;text-align:center;padding:38px 20px;">' +
        Chars.renderAvatar("shinchan-confused", { size: 60, alt: "暂未匹配" }) +
        '<div style="margin-top:10px;font-weight:800;font-size:14.5px;">没有匹配的热点灵感卡片</div>' +
        '<div style="font-size:12.5px;color:var(--ink-soft);margin-top:4px;">可清空搜索关键词、切换平台/等级胶囊，或在上方直接速记一条新灵感。</div>' +
        '</div>'
      );
    }

    return filtered.map(function (hs) {
      var barColor = hs.level === "飙升" ? "#E86658" : hs.level === "新晋" ? "#2F8EE5" : "#E5AE3A";
      var medalRank = hs.level === "飙升" ? 0 : hs.level === "新晋" ? 1 : 2;
      var tagsHtml = (hs.tags || []).slice(0, 3).map(function (t) {
        return '<span class="tag">#' + esc(t) + '</span>';
      }).join("");
      var isCustom = hs.origin && hs.origin !== "demo";
      var delBtn = isCustom
        ? '<button type="button" class="m1-del-btn" data-del-hs="' + esc(hs.id) + '" title="移除该热点" aria-label="移除该热点">' + Chars.renderIcon("trash", { size: 13 }) + '</button>'
        : "";

      return (
        '<article class="hotspot-card ' + levelCardClass(hs.level) + '">' +
        '  <div class="hs-top">' +
        '    <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1;">' +
        Chars.renderRibbonMedal(hs.heatScore, medalRank) +
        '      <div style="min-width:0;flex:1;display:flex;gap:5px;flex-wrap:wrap;align-items:center;">' +
        '        <span class="' + pfBadgeClass(hs.platform) + '">' + esc(pfLabel(hs.platform)) + '</span>' +
        '        <span class="tag ' + levelTagClass(hs.level) + '">' + esc(hs.level) + '</span>' +
        '        <span class="tag">' + esc(hs.lifecycle || "爬坡期") + '</span>' +
        originBadgeHtml(hs.origin) +
        '      </div>' +
        '    </div>' +
        delBtn +
        '  </div>' +
        '  <h3 class="hs-title">' + esc(hs.title) + '</h3>' +
        '  <div class="hs-heat-row">' +
        '    <div class="energy-bar" style="flex:1;">' +
        '      <div class="energy-fill" style="width:' + Math.max(8, Math.min(100, hs.heatScore)) + '%;background-color:' + barColor + ';"></div>' +
        '    </div>' +
        '    <span class="tabular-nums m1-heat-num">' + hs.heatScore + '</span>' +
        '  </div>' +
        '  <div style="display:flex;gap:5px;flex-wrap:wrap;">' + tagsHtml + '</div>' +
        '  <div class="hs-angle"><strong>切入方向：</strong>' + esc(hs.angleHint) + '</div>' +
        '  <div class="hs-foot">' +
        '    <span class="m1-niche-label">赛道：' + esc(hs.niche || "综合") + '</span>' +
        '    <button type="button" class="btn btn-door btn-sm" data-send-hs="' + esc(hs.id) + '">' + Chars.renderIcon("send", { size: 13 }) + '<span>带入 M5 发散</span></button>' +
        '  </div>' +
        '</article>'
      );
    }).join("");
  }

  function bindCardEvents(gridEl) {
    if (!gridEl) return;
    gridEl.querySelectorAll("[data-send-hs]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var hsId = btn.getAttribute("data-send-hs");
        Store.sendHotspotToM5(hsId);
        Modules.switchTo("m5");
        global.SMW_APP.toast("任意门已将该热点传送至 M5 并预选发散", "ok");
      });
    });
    gridEl.querySelectorAll("[data-del-hs]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var hsId = btn.getAttribute("data-del-hs");
        if (Store.removeHotspot(hsId)) {
          global.SMW_APP.toast("已从热点池移除该条记录", "ok");
        }
      });
    });
  }

  // 搜索框输入时仅局部更新卡片区与匹配计数，杜绝重建输入框导致失焦或打断中文输入法
  function renderCardsOnly(container) {
    if (!container) return;
    var allHotspots = Store.getState().hotspots || [];
    var filtered = getFilteredHotspots(allHotspots);
    var gridEl = container.querySelector("#m1CardsGrid");
    if (gridEl) {
      gridEl.innerHTML = buildCardsHtml(filtered);
      bindCardEvents(gridEl);
    }
    var matchEl = container.querySelector("#m1MatchBadge");
    if (matchEl) {
      matchEl.textContent = "匹配 " + filtered.length + " / " + allHotspots.length + " 条";
    }
    var kpiCount = container.querySelector("#m1KpiMatch");
    if (kpiCount) {
      kpiCount.textContent = filtered.length + " / " + allHotspots.length;
    }
  }

  function render(container) {
    if (!container) return;
    var st = Store.getState();
    var allHotspots = st.hotspots || [];
    var filtered = getFilteredHotspots(allHotspots);

    var surgeCount = allHotspots.filter(function (h) { return h.level === "飙升"; }).length;
    var pfSet = {};
    allHotspots.forEach(function (h) { pfSet[h.platform] = true; });
    var pfCount = Object.keys(pfSet).length;
    var customCount = allHotspots.filter(function (h) { return h.origin && h.origin !== "demo"; }).length;

    var pfPills = (Rules.PLATFORMS || []).map(function (p) {
      return '<button type="button" class="pill-btn' + (localState.platform === p.id ? " is-active" : "") + '" data-m1-pf="' + p.id + '">' + esc(p.id === "all" ? "全部平台" : p.label) + '</button>';
    }).join("");

    var lvOptions = [
      { id: "all", label: "全部等级" },
      { id: "飙升", label: "飙升" },
      { id: "新晋", label: "新晋" },
      { id: "持续", label: "持续" }
    ];
    var lvPills = lvOptions.map(function (lv) {
      return '<button type="button" class="pill-btn is-level' + (localState.level === lv.id ? " is-active" : "") + '" data-m1-lv="' + lv.id + '">' + esc(lv.label) + '</button>';
    }).join("");

    var slot = global.SMW_HOTSPOT_API_SLOT;
    var slotLabel = slot && slot.lastStatus === "ok"
      ? "快照已同步"
      : slot && slot.lastStatus === "file_protocol"
        ? "本地离线导入"
        : "示例快照就绪";

    var resetBtnHtml = customCount > 0
      ? '<button type="button" id="btnM1ResetDemo" class="btn btn-sm">' + Chars.renderIcon("refresh", { size: 13 }) + '<span>恢复默认示例</span></button>'
      : "";

    container.innerHTML =
      '<section class="m1-hero">' +
      '  <span class="washi-tape is-blue m1-hero-tape" aria-hidden="true"></span>' +
      '  <div class="m1-hero-inner">' +
      '    <div class="m1-hero-copy">' +
      '      <div class="m1-hero-title-row">' +
      '        <h2 class="m1-hero-title">社媒热点灵感池</h2>' +
      '        <span class="tag tag-cream">脱敏示例 · 预留定时快照</span>' +
      '      </div>' +
      '      <p class="m1-hero-desc">当前快照：<strong>' + esc(st.snapshotTime) + '</strong>。支持拉取仓库 <code>data/hotspots.json</code>（预留 GitHub Actions 工作流定时更新）、手动导入/导出 JSON 及今日灵感速记，一键传送至 M5 发散多角度脚本。</p>' +
      '      <div class="m1-hero-actions">' +
      '        <button type="button" id="btnM1FetchSnapshot" class="btn btn-primary btn-sm">' + Chars.renderIcon("refresh", { size: 14 }) + '<span>拉取快照</span></button>' +
      '        <button type="button" id="btnM1ImportJson" class="btn btn-blue btn-sm">' + Chars.renderIcon("upload", { size: 14 }) + '<span>导入 hotspots.json</span></button>' +
      '        <button type="button" id="btnM1DownloadTpl" class="btn btn-sm">' + Chars.renderIcon("file", { size: 14 }) + '<span>下载模板</span></button>' +
      '        <button type="button" id="btnM1ExportJson" class="btn btn-sm">' + Chars.renderIcon("download", { size: 14 }) + '<span>导出 JSON</span></button>' +
      '        <input type="file" id="m1HotspotFileInput" accept=".json,application/json" hidden />' +
      '      </div>' +
      '    </div>' +
      '    <div class="m1-hero-mascot" aria-hidden="true">' +
      Chars.renderAvatar("shinchan", { size: 78, alt: "灵感速记小助手" }) +
      '    </div>' +
      '  </div>' +
      '</section>' +

      '<div class="kpi-strip m1-kpi-strip">' +
      '  <div class="kpi-strip-item is-highlight">' +
      '    <div class="kpi-label"><span>入池热点</span><span class="tag tag-blue">实时筛选</span></div>' +
      '    <div class="kpi-value tabular-nums" id="m1KpiMatch">' + filtered.length + ' / ' + allHotspots.length + '</div>' +
      '    <div class="kpi-sub">含 ' + customCount + ' 条自定义/快照新增</div>' +
      '  </div>' +
      '  <div class="kpi-strip-item">' +
      '    <div class="kpi-label"><span>飙升热点</span></div>' +
      '    <div class="kpi-value tabular-nums" style="color:var(--coral);">' + surgeCount + '</div>' +
      '    <div class="kpi-sub">爆发期高优先级灵感</div>' +
      '  </div>' +
      '  <div class="kpi-strip-item">' +
      '    <div class="kpi-label"><span>覆盖平台</span></div>' +
      '    <div class="kpi-value tabular-nums">' + pfCount + ' / 4</div>' +
      '    <div class="kpi-sub">抖音 / 小红书 / B站 / 微博</div>' +
      '  </div>' +
      '  <div class="kpi-strip-item">' +
      '    <div class="kpi-label"><span>快照接口槽位</span></div>' +
      '    <div class="kpi-value" style="font-size:17px;padding-top:4px;color:var(--mint-text);">' + esc(slotLabel) + '</div>' +
      '    <div class="kpi-sub" title="window.SMW_HOTSPOT_API_SLOT">data/hotspots.json</div>' +
      '  </div>' +
      '</div>' +

      '<div class="m1-panel">' +
      '  <div class="m1-filter-bar">' +
      '    <div class="seg-tabs">' + pfPills + '</div>' +
      '    <div class="m1-filter-right">' +
      '      <div class="m1-search-box">' +
      Chars.renderIcon("search", { size: 14, className: "m1-search-ico" }) +
      '        <input type="text" id="m1SearchInput" class="m1-search-input" value="' + esc(localState.keyword) + '" placeholder="搜标题 / 赛道 / 标签 / 切入点" aria-label="搜索热点" />' +
      '      </div>' +
      '      <select id="m1SortSelect" class="select" aria-label="热点排序方式">' +
      '        <option value="heat"' + (localState.sortBy === "heat" ? " selected" : "") + '>按热度分降序</option>' +
      '        <option value="level"' + (localState.sortBy === "level" ? " selected" : "") + '>按等级（飙升优先）</option>' +
      '        <option value="lifecycle"' + (localState.sortBy === "lifecycle" ? " selected" : "") + '>按周期（爆发期优先）</option>' +
      '      </select>' +
      '    </div>' +
      '  </div>' +

      '  <div class="m1-subfilter-row">' +
      '    <div class="m1-level-pills">' + lvPills + '</div>' +
      '    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '      <span id="m1MatchBadge" class="tag tag-cream tabular-nums">匹配 ' + filtered.length + ' / ' + allHotspots.length + ' 条</span>' +
      resetBtnHtml +
      '    </div>' +
      '  </div>' +

      '  <form id="m1QuickAddForm" class="quick-add-bar">' +
      '    <select id="m1NewPlatform" class="select" aria-label="热点平台">' +
      '      <option value="douyin">抖音</option>' +
      '      <option value="xiaohongshu">小红书</option>' +
      '      <option value="bilibili">B站</option>' +
      '      <option value="weibo">微博</option>' +
      '    </select>' +
      '    <input id="m1NewTitle" class="input" type="text" placeholder="速记热点标题（例如：打工人年末桌面断舍离前后对比）" required />' +
      '    <input id="m1NewHeat" class="input tabular-nums" type="number" min="1" max="100" value="85" aria-label="热度分" title="热度分 1-100" />' +
      '    <select id="m1NewLevel" class="select" aria-label="热度等级">' +
      '      <option value="飙升">飙升</option>' +
      '      <option value="新晋" selected>新晋</option>' +
      '      <option value="持续">持续</option>' +
      '    </select>' +
      '    <input id="m1NewAngle" class="input" type="text" placeholder="切入方向（选填，例如：左右分屏强对比）" aria-label="切入方向" />' +
      '    <button type="submit" class="btn btn-primary btn-sm">' + Chars.renderIcon("plus", { size: 14 }) + '<span>速记上墙</span></button>' +
      '  </form>' +
      '</div>' +

      '<div id="m1CardsGrid" class="grid-3">' + buildCardsHtml(filtered) + '</div>';

    // -------------------- 事件绑定（严格遵循交互四件套） --------------------
    bindCardEvents(container.querySelector("#m1CardsGrid"));

    container.querySelectorAll("[data-m1-pf]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        localState.platform = btn.getAttribute("data-m1-pf");
        render(container);
      });
    });

    container.querySelectorAll("[data-m1-lv]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        localState.level = btn.getAttribute("data-m1-lv");
        render(container);
      });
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
    // 防止 file input 点击冒泡触发父容器二次弹出
    fileInp.addEventListener("click", function (e) { e.stopPropagation(); });
    container.querySelector("#btnM1ImportJson").addEventListener("click", function (e) {
      e.stopPropagation();
      fileInp.click();
    });
    fileInp.addEventListener("change", async function (e) {
      var file = e.target.files && e.target.files[0];
      // 选完文件立刻重置 value，允许重复选择同一文件
      e.target.value = "";
      if (!file) return;
      var seq = Store.nextSeq();
      try {
        var text = await file.text();
        if (seq !== Store.getState().buildSeq) return;
        var arr = parseHotspotsText(text);
        Store.importHotspots(arr, "已导入：" + file.name, "json");
        var stats = Store.getLastHotspotImport() || { added: 0, duplicated: 0, skipped: 0 };
        global.SMW_APP.toast("导入完成：新增 " + stats.added + " 条，去重 " + stats.duplicated + " 条", "ok");
        render(container);
      } catch (err) {
        global.SMW_APP.toast("导入 hotspots.json 失败：" + (err.message || "JSON 格式错误"), "err");
      }
    });

    var tplBtn = container.querySelector("#btnM1DownloadTpl");
    if (tplBtn) {
      tplBtn.addEventListener("click", function () {
        triggerDownload("hotspots-template.json", buildTemplateJson());
        global.SMW_APP.toast("已下载热点模板 hotspots-template.json", "ok");
      });
    }

    var exportBtn = container.querySelector("#btnM1ExportJson");
    if (exportBtn) {
      exportBtn.addEventListener("click", function () {
        var payload = Store.exportHotspotsPayload();
        triggerDownload("hotspots-snapshot.json", JSON.stringify(payload, null, 2));
        global.SMW_APP.toast("已导出当前热点池（共 " + payload.total + " 条）", "ok");
      });
    }

    var resetBtn = container.querySelector("#btnM1ResetDemo");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        Store.resetHotspotsToDemo();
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
      Store.addHotspot({
        platform: container.querySelector("#m1NewPlatform").value,
        title: title,
        heatScore: Number(container.querySelector("#m1NewHeat").value) || 85,
        level: container.querySelector("#m1NewLevel").value,
        lifecycle: "爬坡期",
        angleHint: angleEl ? String(angleEl.value || "").trim() : ""
      });
      global.SMW_APP.toast("已速记新热点并置顶上墙", "ok");
      render(container);
    });
  }

  Modules.register({
    id: "m1",
    viewId: "view-m1",
    topbarTitle: "热点灵感池",
    topbarSubtitle: "M1 · 标准快照槽位与速记灵感池",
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
