/* ==========================================================================
   M1 社媒热点灵感池（modules/m1-hotspots.js）
   实施边界：纯前端轻量版（演示 / 手动速记 / 导入 hotspots.json）；
   预留未来接入本地后端实时热榜的数据接口槽位 window.SMW_HOTSPOT_API_SLOT。
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var Chars = global.SMW_Characters;
  var Modules = global.SMW_Modules;

  // 预留后端实时热榜接口槽位（暂不实施联网爬虫）
  global.SMW_HOTSPOT_API_SLOT = {
    enabled: false,
    endpoint: "/api/hotspots/realtime",
    note: "未来接入本地后端/定时任务后，在此挂载 fetchLiveHotspots() 即可无缝升级。"
  };

  var localState = {
    platform: "all",
    sortBy: "heat" // heat | level
  };

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function pfLabel(id) {
    var hit = (Rules.PLATFORMS || []).find(function (p) { return p.id === id; });
    return hit ? hit.label : id;
  }

  function levelTagClass(lvl) {
    if (lvl === "飙升") return "tag-surge";
    if (lvl === "新晋") return "tag-new";
    return "tag-steady";
  }

  function render(container) {
    if (!container) return;
    var st = Store.getState();
    var allHotspots = st.hotspots || [];

    var pf = localState.platform;
    var filtered = allHotspots.filter(function (h) {
      return pf === "all" || h.platform === pf;
    });

    if (localState.sortBy === "heat") {
      filtered.sort(function (a, b) { return (b.heatScore || 0) - (a.heatScore || 0); });
    } else {
      var order = { "飙升": 3, "新晋": 2, "持续": 1 };
      filtered.sort(function (a, b) {
        return (order[b.level] || 0) - (order[a.level] || 0) || (b.heatScore || 0) - (a.heatScore || 0);
      });
    }

    var pfPills = (Rules.PLATFORMS || []).map(function (p) {
      return '<button type="button" class="pill-btn' + (pf === p.id ? " is-active" : "") + '" data-m1-pf="' + p.id + '">' + esc(p.label) + '</button>';
    }).join("");

    var cardsHtml = filtered.length ? filtered.map(function (hs, idx) {
      var barColor = hs.level === "飙升" ? "#E86658" : hs.level === "新晋" ? "#2F8EE5" : "#E5AE3A";
      var tagsHtml = (hs.tags || []).slice(0, 3).map(function (t) {
        return '<span class="tag">#' + esc(t) + '</span>';
      }).join("");
      return (
        '<article class="hotspot-card">' +
        '  <div class="hs-top">' +
        '    <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">' +
        Chars.renderRibbonMedal(hs.heatScore, hs.level === "飙升" ? 0 : hs.level === "新晋" ? 1 : 2) +
        '      <div style="min-width:0;flex:1;">' +
        '        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:4px;">' +
        '          <span class="tag tag-blue">' + esc(pfLabel(hs.platform)) + '</span>' +
        '          <span class="tag ' + levelTagClass(hs.level) + '">' + esc(hs.level) + '</span>' +
        '          <span class="tag">' + esc(hs.lifecycle || "爬坡期") + '</span>' +
        '        </div>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '  <h3 class="hs-title">' + esc(hs.title) + '</h3>' +
        '  <div class="hs-heat-row">' +
        '    <div class="energy-bar" style="flex:1;">' +
        '      <div class="energy-fill" style="width:' + Math.max(8, Math.min(100, hs.heatScore)) + '%;background-color:' + barColor + ';"></div>' +
        '    </div>' +
        '    <span class="tabular-nums" style="font-weight:700;font-size:12px;color:var(--ink-2);">' + hs.heatScore + '</span>' +
        '  </div>' +
        '  <div style="display:flex;gap:5px;flex-wrap:wrap;">' + tagsHtml + '</div>' +
        '  <div class="hs-angle"><strong>切入方向：</strong>' + esc(hs.angleHint) + '</div>' +
        '  <div class="hs-foot">' +
        '    <span style="font-size:11.5px;color:var(--ink-3);">赛道：' + esc(hs.niche || "综合") + '</span>' +
        '    <button type="button" class="btn btn-door btn-sm" data-send-hs="' + esc(hs.id) + '">一键带入 M5 发散</button>' +
        '  </div>' +
        '</article>'
      );
    }).join("") : (
      '<div class="comic-card is-cream" style="grid-column:1/-1;text-align:center;padding:36px 20px;">' +
      Chars.renderAvatar("shinchan-confused", { size: 58 }) +
      '<div style="margin-top:10px;font-weight:800;">当前平台下还没有热点卡片</div>' +
      '<div style="font-size:12.5px;color:var(--ink-soft);margin-top:4px;">可以在上方速记一条今日灵感，或切换回「全部平台」查看全部脱敏示例。</div>' +
      '</div>'
    );

    container.innerHTML =
      '<div class="notice-banner is-info">' +
      Chars.renderAvatar("shinchan-chocobi", { size: 38 }) +
      '  <div style="flex:1;min-width:0;">' +
      '    <strong>纯前端轻量版 · 实时热榜槽位已预留：</strong>当前展示 <strong>' + esc(st.snapshotTime) + '</strong>（全部内置热点均为脱敏示例）。支持手动速记与导入 <code>hotspots.json</code>，后续接入本地后端即可升级实时热榜。' +
      '  </div>' +
      '  <span class="tag tag-cream">接口槽位：SMW_HOTSPOT_API_SLOT</span>' +
      '</div>' +

      '<div class="comic-card is-flat" style="margin-bottom:16px;">' +
      '  <div class="toolbar-row" style="margin-bottom:12px;">' +
      '    <div class="seg-tabs">' + pfPills + '</div>' +
      '    <div class="toolbar-group">' +
      '      <select id="m1SortSelect" class="select" aria-label="热点排序方式">' +
      '        <option value="heat"' + (localState.sortBy === "heat" ? " selected" : "") + '>按热度分降序</option>' +
      '        <option value="level"' + (localState.sortBy === "level" ? " selected" : "") + '>按等级（飙升优先）</option>' +
      '      </select>' +
      '      <button type="button" id="btnM1ImportJson" class="btn btn-sm btn-blue">导入 hotspots.json</button>' +
      '      <input type="file" id="m1HotspotFileInput" accept=".json,application/json" hidden />' +
      '    </div>' +
      '  </div>' +

      '  <form id="m1QuickAddForm" class="quick-add-bar" style="margin-bottom:0;">' +
      '    <select id="m1NewPlatform" class="select" aria-label="热点平台">' +
      '      <option value="douyin">抖音</option>' +
      '      <option value="xiaohongshu">小红书</option>' +
      '      <option value="bilibili">B站</option>' +
      '      <option value="weibo">微博</option>' +
      '    </select>' +
      '    <input id="m1NewTitle" class="input" type="text" placeholder="手动速记今日热点（例如：打工人年末桌面断舍离前后对比）" required />' +
      '    <input id="m1NewHeat" class="input tabular-nums" type="number" min="1" max="100" value="85" aria-label="热度分" title="热度分 1-100" />' +
      '    <select id="m1NewLevel" class="select" aria-label="热度等级">' +
      '      <option value="飙升">飙升</option>' +
      '      <option value="新晋" selected>新晋</option>' +
      '      <option value="持续">持续</option>' +
      '    </select>' +
      '    <button type="submit" class="btn btn-primary btn-sm">+ 速记上墙</button>' +
      '  </form>' +
      '</div>' +

      '<div class="grid-3">' + cardsHtml + '</div>';

    // 事件绑定（严格遵循交互四件套）
    container.querySelectorAll("[data-m1-pf]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        localState.platform = btn.getAttribute("data-m1-pf");
        render(container);
      });
    });

    container.querySelector("#m1SortSelect").addEventListener("change", function (e) {
      localState.sortBy = e.target.value;
      render(container);
    });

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
        var data = JSON.parse(text.replace(/^\uFEFF/, ""));
        var arr = Array.isArray(data) ? data : (Array.isArray(data.hotspots) ? data.hotspots : []);
        var added = Store.importHotspots(arr, "已导入：" + file.name);
        global.SMW_APP.toast("成功导入 " + added + " 条新热点（已自动去重）", "ok");
        render(container);
      } catch (err) {
        global.SMW_APP.toast("导入 hotspots.json 失败：" + (err.message || "JSON 格式错误"), "err");
      }
    });

    container.querySelector("#m1QuickAddForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var titleEl = container.querySelector("#m1NewTitle");
      var title = String(titleEl.value || "").trim();
      if (!title) return;
      Store.addHotspot({
        platform: container.querySelector("#m1NewPlatform").value,
        title: title,
        heatScore: Number(container.querySelector("#m1NewHeat").value) || 85,
        level: container.querySelector("#m1NewLevel").value,
        lifecycle: "爬坡期"
      });
      global.SMW_APP.toast("已速记新热点并置顶上墙", "ok");
      render(container);
    });

    container.querySelectorAll("[data-send-hs]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var hsId = btn.getAttribute("data-send-hs");
        Store.sendHotspotToM5(hsId);
        Modules.switchTo("m5");
        global.SMW_APP.toast("任意门已将该热点传送至 M5 并预选发散", "ok");
      });
    });
  }

  Modules.register({
    id: "m1",
    viewId: "view-m1",
    topbarTitle: "热点灵感池",
    topbarSubtitle: "M1 · 纯前端卡片版 · 预留实时热榜接口槽位",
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
