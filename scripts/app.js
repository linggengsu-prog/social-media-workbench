/* ==========================================================================
   外壳主控制器（scripts/app.js）
   职责：
   - 初始化品牌角色 SVG、4 皮肤切换器、全局平台胶囊、侧边栏折叠/抽屉
   - 统一 Toast、单篇复盘归因抽屉（Drawer）、自检弹窗、AI 引擎配置弹窗
   - 响应 URL 参数（?module=m1..m5&skin=...&autorun=selftest）
   - 暴露只读调试句柄 window.SMW_APP
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var Modules = global.SMW_Modules;
  var Chars = global.SMW_Characters;
  var Adapter = global.SMW_ModelAdapter;
  var SelfTest = global.SMW_SelfTest;

  function escapeHtml(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function toast(msg, type) {
    var stack = document.getElementById("toastStack");
    if (!stack) return;
    var el = document.createElement("div");
    el.className = "toast-item" + (type === "ok" ? " is-ok" : type === "warn" ? " is-warn" : type === "err" ? " is-err" : "");
    var icon = type === "ok" ? "✓" : type === "warn" ? "!" : type === "err" ? "✕" : "●";
    el.innerHTML = '<span style="font-weight:900;">' + icon + '</span><span>' + escapeHtml(msg) + '</span>';
    stack.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  function renderBrandAndStaticAvatars() {
    var brand = document.getElementById("brandAvatarSlot");
    if (brand && Chars) brand.innerHTML = Chars.renderAvatar("doraemon", { size: 38, alt: "哆啦A梦" });
    var aiBtn = document.getElementById("aiBtnAvatar");
    if (aiBtn && Chars) aiBtn.innerHTML = Chars.renderAvatar("doraemon-copter", { size: 22, alt: "竹蜻蜓" });
    var drawerAv = document.getElementById("drawerAvatarSlot");
    if (drawerAv && Chars) drawerAv.innerHTML = Chars.renderAvatar("maruko-flower", { size: 28, alt: "小红花" });
    var aiModalAv = document.getElementById("aiModalAvatarSlot");
    if (aiModalAv && Chars) aiModalAv.innerHTML = Chars.renderAvatar("doraemon-copter", { size: 32, alt: "竹蜻蜓" });
  }

  function renderSkinPicker() {
    var wrap = document.getElementById("skinPicker");
    if (!wrap || !Rules) return;
    var cur = Store.getState().skin;
    wrap.innerHTML = (Rules.SKINS || []).map(function (sk) {
      var dots = (sk.swatches || []).map(function (c) {
        return '<span class="skin-swatch" style="background:' + c + ';"></span>';
      }).join("");
      return (
        '<button type="button" class="skin-dot-btn' + (sk.id === cur ? " is-active" : "") + '" data-skin-id="' + sk.id + '" title="' + escapeHtml(sk.name + "：" + sk.desc) + '">' +
        '<span class="skin-swatch-row">' + dots + '</span>' +
        '<span>' + escapeHtml(sk.shortName) + '</span>' +
        '</button>'
      );
    }).join("");

    wrap.querySelectorAll("[data-skin-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-skin-id");
        Store.setSkin(id);
        var skObj = (Rules.SKINS || []).find(function (s) { return s.id === id; });
        toast("已切换皮肤：" + (skObj ? skObj.name : id), "ok");
      });
    });
  }

  function renderPlatformPills() {
    var wrap = document.getElementById("globalPlatformPills");
    if (!wrap || !Rules) return;
    var cur = Store.getState().globalPlatform;
    wrap.innerHTML = (Rules.PLATFORMS || []).map(function (p) {
      return (
        '<button type="button" class="pill-btn' + (p.id === cur ? " is-active" : "") + '" data-pf="' + p.id + '">' +
        escapeHtml(p.shortLabel) +
        '</button>'
      );
    }).join("");

    wrap.querySelectorAll("[data-pf]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        Store.setGlobalPlatform(btn.getAttribute("data-pf"));
      });
    });
  }

  function syncTopbarAndBadges() {
    var st = Store.getState();
    var m1 = document.getElementById("badgeM1");
    if (m1) m1.textContent = String((st.hotspots || []).length);
    var m2 = document.getElementById("badgeM2");
    if (m2) {
      var dCnt = (st.dirtyRows || []).length;
      if (dCnt > 0) {
        m2.textContent = dCnt + "异常";
        m2.classList.add("is-warn");
      } else {
        m2.textContent = String((st.works || []).length);
        m2.classList.remove("is-warn");
      }
    }
    var chip = document.getElementById("dataSourceChip");
    if (chip) {
      chip.textContent = st.dataSourceLabel;
      var isDemo = String(st.dataSourceLabel || "").indexOf("脱敏示例") >= 0;
      chip.classList.toggle("is-demo", isDemo);
      chip.classList.toggle("is-ok", !isDemo);
    }
    var modelChip = document.getElementById("btnTopModelChip");
    if (modelChip && Adapter) {
      var cfg = Adapter.getConfig();
      modelChip.textContent = cfg.mode === "openai_compatible"
        ? (cfg.hasApiKeyInMemory ? "外接 AI · 已配Key" : "外接 AI · 待填Key")
        : "离线模板模式";
    }
  }

  /* -------------------- 单篇复盘归因侧边抽屉 -------------------- */
  function openWorkDrawer(workId) {
    var st = Store.getState();
    var work = (st.works || []).find(function (w) { return w.workId === workId; });
    if (!work) return;
    var mask = document.getElementById("workDrawerMask");
    var body = document.getElementById("workDrawerBody");
    var titleEl = document.getElementById("workDrawerTitle");
    if (!mask || !body) return;

    var pfObj = (Rules.PLATFORMS || []).find(function (p) { return p.id === work.platform; }) || { label: work.platform };
    var presetTags = (Rules && Rules.ATTRIBUTION_PRESET_TAGS) || [];
    var currentTags = Store.getWorkTags(work.workId);
    if (titleEl) titleEl.textContent = "单篇复盘 · " + work.workId;

    var metricsHtml =
      '<div class="grid-2" style="gap:10px;margin-bottom:14px;">' +
      '  <div class="kpi-tile"><div class="kpi-label">播放量</div><div class="kpi-value" style="font-size:20px;">' + Number(work.views).toLocaleString() + '</div></div>' +
      '  <div class="kpi-tile is-highlight"><div class="kpi-label">完播率</div><div class="kpi-value" style="font-size:20px;">' + work.completionRate + '%</div></div>' +
      '  <div class="kpi-tile"><div class="kpi-label">前 3 秒留存</div><div class="kpi-value" style="font-size:20px;">' + work.retention3s + '%</div></div>' +
      '  <div class="kpi-tile"><div class="kpi-label">涨粉 / 时长</div><div class="kpi-value" style="font-size:20px;">+' + work.followerGain + ' / ' + work.durationSec + 's</div></div>' +
      '</div>';

    var tagsHtml = presetTags.map(function (t) {
      var on = currentTags.indexOf(t) >= 0;
      return '<button type="button" class="pill-btn' + (on ? " is-active" : "") + '" data-attr-tag="' + escapeHtml(t) + '">' + (on ? "🌸 " : "") + escapeHtml(t) + '</button>';
    }).join("");

    body.innerHTML =
      '<div style="margin-bottom:10px;">' +
      '  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
      '    <span class="tag tag-blue">' + escapeHtml(pfObj.label) + '</span>' +
      '    <span class="tag">' + escapeHtml(work.accountName) + '</span>' +
      '    <span class="tag">' + escapeHtml(work.publishedAt) + '</span>' +
      '  </div>' +
      '  <h3 style="font-size:15px;line-height:1.45;">' + escapeHtml(work.title) + '</h3>' +
      '</div>' +
      metricsHtml +
      '<div class="comic-card is-cream" style="box-shadow:none;padding:12px;margin-bottom:14px;">' +
      '  <div style="font-size:12px;font-weight:800;margin-bottom:6px;">互动明细（赞 / 评 / 藏 / 转）</div>' +
      '  <div class="tabular-nums" style="font-size:13px;">点赞 ' + work.likes + ' · 评论 ' + work.comments + ' · 收藏 ' + work.collects + ' · 转发 ' + work.shares + '</div>' +
      '</div>' +
      '<div style="margin-bottom:14px;">' +
      '  <div style="font-size:13px;font-weight:800;margin-bottom:8px;">手动打归因标签（保存后表格盖小红花标记）</div>' +
      '  <div id="drawerTagPool" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' + tagsHtml + '</div>' +
      '  <div style="display:flex;gap:8px;">' +
      '    <input id="drawerCustomTagInput" class="input" type="text" placeholder="自定义归因标签（如：字幕太小）" style="flex:1;" />' +
      '    <button type="button" id="btnAddCustomAttrTag" class="btn btn-sm">添加</button>' +
      '  </div>' +
      '</div>' +
      '<div style="display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;">' +
      '  <button type="button" id="btnDrawerSendM5" class="btn btn-door btn-sm">' + Chars.renderAvatar("doraemon-door", { size: 18 }) + ' 任意门送去 M5 发散</button>' +
      '  <button type="button" id="btnSaveDrawerTags" class="btn btn-primary btn-sm">保存归因标记</button>' +
      '</div>';

    var draftTags = currentTags.slice();

    function bindTagButtons() {
      body.querySelectorAll("[data-attr-tag]").forEach(function (b) {
        b.addEventListener("click", function () {
          var t = b.getAttribute("data-attr-tag");
          var idx = draftTags.indexOf(t);
          if (idx >= 0) draftTags.splice(idx, 1);
          else draftTags.push(t);
          b.classList.toggle("is-active", idx < 0);
          b.textContent = (idx < 0 ? "🌸 " : "") + t;
        });
      });
    }
    bindTagButtons();

    body.querySelector("#btnAddCustomAttrTag").addEventListener("click", function () {
      var inp = body.querySelector("#drawerCustomTagInput");
      var v = String(inp.value || "").trim();
      if (!v) return;
      if (draftTags.indexOf(v) < 0) {
        draftTags.push(v);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pill-btn is-active";
        btn.setAttribute("data-attr-tag", v);
        btn.textContent = "🌸 " + v;
        btn.addEventListener("click", function () {
          var i = draftTags.indexOf(v);
          if (i >= 0) draftTags.splice(i, 1);
          btn.classList.toggle("is-active", i < 0);
          btn.textContent = (i < 0 ? "🌸 " : "") + v;
        });
        body.querySelector("#drawerTagPool").appendChild(btn);
      }
      inp.value = "";
    });

    body.querySelector("#btnSaveDrawerTags").addEventListener("click", function () {
      Store.setWorkTags(work.workId, draftTags);
      toast("已保存归因标签并盖上小红花标记", "ok");
      mask.hidden = true;
    });

    body.querySelector("#btnDrawerSendM5").addEventListener("click", function () {
      Store.sendWorkToM5(work.workId);
      mask.hidden = true;
      Modules.switchTo("m5");
      toast("已通过任意门将该作品送至 M5 发散创作", "ok");
    });

    mask.hidden = false;
  }

  /* -------------------- 规则自检弹窗 -------------------- */
  function runAndShowSelfTest(openModal) {
    if (!SelfTest) return null;
    var report = SelfTest.runAll();
    var summaryChip = document.getElementById("selfTestSummaryChip");
    var body = document.getElementById("selfTestResultsBody");
    var sideText = document.getElementById("selfTestBtnText");

    if (summaryChip) {
      summaryChip.textContent = report.summary;
      summaryChip.className = "tag " + (report.failed === 0 ? "tag-mint" : "tag-surge");
    }
    if (sideText) {
      sideText.textContent = "规则自检（" + report.passed + "/" + report.total + "）";
    }
    if (body) {
      body.innerHTML = report.results.map(function (r) {
        return (
          '<div class="selftest-item ' + (r.passed ? "is-pass" : "is-fail") + '">' +
          '  <div>' +
          '    <div><strong>' + escapeHtml(r.id + " · " + r.name) + '</strong></div>' +
          '    <div style="color:var(--ink-soft);margin-top:2px;">' + escapeHtml(r.detail) + '</div>' +
          '  </div>' +
          '  <span class="tag ' + (r.passed ? "tag-mint" : "tag-surge") + '">' + (r.passed ? "PASS" : "FAIL") + '</span>' +
          '</div>'
        );
      }).join("");
    }
    if (openModal) {
      document.getElementById("selfTestModalMask").hidden = false;
    }
    return report;
  }

  /* -------------------- AI 引擎配置弹窗 -------------------- */
  function openAiModal() {
    if (!Adapter) return;
    var cfg = Adapter.getConfig();
    document.getElementById("aiModeSelect").value = cfg.mode;
    document.getElementById("aiBaseUrlInput").value = cfg.baseURL;
    document.getElementById("aiModelNameInput").value = cfg.model;
    document.getElementById("aiApiKeyInput").value = "";
    document.getElementById("aiApiKeyInput").placeholder = cfg.hasApiKeyInMemory
      ? "当前内存已有 Key（留空保持不变）"
      : "留空则自动降级为离线模板";
    document.getElementById("aiModalMask").hidden = false;
  }

  function bindGlobalEvents() {
    var shell = document.getElementById("appShell");
    var backdrop = document.getElementById("sidebarBackdrop");

    // 侧边栏折叠
    document.getElementById("btnCollapseSidebar").addEventListener("click", function () {
      shell.classList.toggle("is-collapsed");
    });

    // 移动端抽屉
    document.getElementById("btnMobileMenu").addEventListener("click", function () {
      shell.classList.add("is-mobile-open");
      backdrop.classList.add("is-open");
    });
    backdrop.addEventListener("click", function () {
      shell.classList.remove("is-mobile-open");
      backdrop.classList.remove("is-open");
    });

    // 导航切换
    document.querySelectorAll("[data-module-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-module-id");
        Modules.switchTo(id);
        shell.classList.remove("is-mobile-open");
        backdrop.classList.remove("is-open");
      });
    });

    // 关闭抽屉/弹窗
    document.getElementById("btnCloseDrawer").addEventListener("click", function () {
      document.getElementById("workDrawerMask").hidden = true;
    });
    document.getElementById("workDrawerMask").addEventListener("click", function (e) {
      if (e.target === e.currentTarget) e.currentTarget.hidden = true;
    });

    document.getElementById("btnOpenSelfTest").addEventListener("click", function () { runAndShowSelfTest(true); });
    document.getElementById("btnTopSelfTest").addEventListener("click", function () { runAndShowSelfTest(true); });
    document.getElementById("btnRerunSelfTest").addEventListener("click", function () {
      var rep = runAndShowSelfTest(true);
      toast("自检完成：" + rep.summary, rep.failed === 0 ? "ok" : "err");
    });
    document.getElementById("btnCloseSelfTest").addEventListener("click", function () {
      document.getElementById("selfTestModalMask").hidden = true;
    });
    document.getElementById("selfTestModalMask").addEventListener("click", function (e) {
      if (e.target === e.currentTarget) e.currentTarget.hidden = true;
    });

    document.getElementById("btnOpenAiModal").addEventListener("click", openAiModal);
    document.getElementById("btnTopModelChip").addEventListener("click", openAiModal);
    document.getElementById("btnCloseAiModal").addEventListener("click", function () {
      document.getElementById("aiModalMask").hidden = true;
    });
    document.getElementById("aiModalMask").addEventListener("click", function (e) {
      if (e.target === e.currentTarget) e.currentTarget.hidden = true;
    });
    document.getElementById("btnClearAiKey").addEventListener("click", function () {
      Adapter.updateConfig({ clearKey: true });
      syncTopbarAndBadges();
      toast("已清空内存中的 API Key", "ok");
      openAiModal();
    });
    document.getElementById("btnSaveAiConfig").addEventListener("click", function () {
      var mode = document.getElementById("aiModeSelect").value;
      var baseURL = document.getElementById("aiBaseUrlInput").value;
      var model = document.getElementById("aiModelNameInput").value;
      var apiKey = document.getElementById("aiApiKeyInput").value;
      var patch = { mode: mode, baseURL: baseURL, model: model };
      if (apiKey.trim()) patch.apiKey = apiKey;
      Adapter.updateConfig(patch);
      syncTopbarAndBadges();
      document.getElementById("aiModalMask").hidden = true;
      toast("AI 引擎配置已更新（Key 仅驻留内存）", "ok");
    });

    // ESC 关闭当前弹层
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        document.getElementById("workDrawerMask").hidden = true;
        document.getElementById("selfTestModalMask").hidden = true;
        document.getElementById("aiModalMask").hidden = true;
        shell.classList.remove("is-mobile-open");
        backdrop.classList.remove("is-open");
      }
    });

    // 订阅状态变化
    Store.subscribe(function (_, reason) {
      if (reason === "skin") renderSkinPicker();
      if (reason === "platform") renderPlatformPills();
      syncTopbarAndBadges();
    });
  }

  function boot() {
    renderBrandAndStaticAvatars();
    renderSkinPicker();
    renderPlatformPills();
    syncTopbarAndBadges();
    bindGlobalEvents();

    // URL 参数路由支持
    var initialModule = "m1";
    var autoSelfTest = false;
    try {
      var qs = new URLSearchParams(global.location.search || "");
      var m = qs.get("module");
      if (m && ["m1", "m2", "m3", "m4", "m5"].indexOf(m) >= 0) initialModule = m;
      if (qs.get("autorun") === "selftest") autoSelfTest = true;
    } catch (e) {}

    Modules.switchTo(initialModule);

    if (autoSelfTest) {
      runAndShowSelfTest(true);
    } else {
      // 静默更新侧边栏按钮通过数
      var rep = runAndShowSelfTest(false);
      if (rep && rep.failed > 0) {
        toast("自检发现 " + rep.failed + " 项未通过，请点击规则自检查看", "warn");
      }
    }
  }

  global.SMW_APP = {
    toast: toast,
    openWorkDrawer: openWorkDrawer,
    runAndShowSelfTest: runAndShowSelfTest,
    openAiModal: openAiModal,
    switchTo: function (id) { return Modules.switchTo(id); },
    getStoreState: function () { return Store.getState(); },
    escapeHtml: escapeHtml
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
