/* ==========================================================================
   v3.0 外壳主控制器（scripts/app.js）
   - 渲染统一 1.65px 细线图标、哆啦A梦/小丸子透明贴纸、进度星星与 4 色皮肤圆点
   - 默认首屏 m0（工作台总览），支持 ?module=m0..m5&skin=...&autorun=selftest
   - 动态计算左侧「本周复盘进度」完成度（已导入/已拆解/已复盘/已解锁导出）
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var Modules = global.SMW_Modules;
  var Chars = global.SMW_Characters;
  var Adapter = global.SMW_ModelAdapter;
  var SelfTest = global.SMW_SelfTest;

  var lastSelfTestSummary = "50/50 通过";

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function toast(msg, type) {
    var stack = document.getElementById("toastStack");
    if (!stack) return;
    var el = document.createElement("div");
    el.className = "toast-item" + (type === "ok" ? " is-ok" : type === "warn" ? " is-warn" : type === "err" ? " is-err" : "");
    var icon = type === "ok" ? Chars.renderIcon("check", { size: 15 }) : type === "warn" ? Chars.renderIcon("info", { size: 15 }) : Chars.renderIcon("spark", { size: 15 });
    el.innerHTML = icon + '<span>' + esc(msg) + '</span>';
    stack.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  function getCurrentSkinMeta() {
    var cur = Store.getState().skin;
    var list = (Rules && Rules.SKINS) || [];
    return list.find(function (s) { return s.id === cur; }) || list[0] || {
      id: "allstar",
      verLabel: "v3.0 卡通动漫版",
      brandChar: "doraemon",
      progressChar: "maruko"
    };
  }

  function syncSkinVisuals() {
    var meta = getCurrentSkinMeta();
    var brand = document.getElementById("brandAvatarSlot");
    if (brand && Chars) {
      brand.innerHTML = Chars.renderAvatar(meta.brandChar || "doraemon", { size: 34, alt: meta.name || "角色" });
    }
    var sbChar = document.getElementById("sidebarMarukoSlot");
    if (sbChar && Chars) {
      sbChar.innerHTML = Chars.renderAvatar(meta.progressChar || "maruko", { size: 40, alt: "进度角色" });
    }
    var verEl = document.querySelector(".brand-ver");
    if (verEl && meta.verLabel) {
      verEl.textContent = meta.verLabel;
    }
    var topArt = document.getElementById("sidebarProgressTopSlot");
    var rightArt = document.getElementById("sidebarProgressRightSlot");
    if (topArt && rightArt) {
      if (meta.id === "maruko") {
        topArt.innerHTML = '<img src="assets/characters/stickers/progress-top-maruko.png" alt="" />';
        rightArt.innerHTML = (Chars && Chars.renderNotebookIcon) ? Chars.renderNotebookIcon(34) : "";
      } else if (meta.id === "shinchan") {
        topArt.innerHTML = "";
        rightArt.innerHTML = '<img src="assets/characters/stickers/progress-right-shinchan.png" alt="" />';
      } else {
        topArt.innerHTML = "";
        rightArt.innerHTML = "";
      }
    }
    var tbMascot = document.getElementById("topbarMascotSlot");
    var btnAI = document.getElementById("btnTopModelChip");
    if (tbMascot) {
      if (meta.id === "maruko") {
        tbMascot.innerHTML = '<img src="assets/characters/stickers/topbar-maruko-left.png" alt="" />';
      } else if (meta.id === "shinchan") {
        tbMascot.innerHTML = '<img src="assets/characters/stickers/topbar-shinchan-left.png" alt="" />';
      } else {
        tbMascot.innerHTML = "";
      }
    }
    if (btnAI && Chars) {
      if (meta.id === "maruko") {
        btnAI.innerHTML = '<img class="topbar-skin-ico" src="assets/characters/stickers/topbar-maruko-right.png" alt="" />';
      } else if (meta.id === "shinchan") {
        btnAI.innerHTML = '<img class="topbar-skin-ico" src="assets/characters/stickers/topbar-shinchan-right.png" alt="" />';
      } else {
        btnAI.innerHTML = Chars.renderIcon("cpu", { size: 16 });
      }
    }
  }

  function hydrateIconsAndCharacters() {
    var starEl = document.getElementById("sidebarProgressStar");
    if (starEl && Chars) starEl.innerHTML = Chars.renderSparkle(16, "#FFE066");

    var topSpark = document.getElementById("topSparkleSlot");
    if (topSpark && Chars) topSpark.innerHTML = Chars.renderSparkle(15, "#FFE066");

    var btnMenu = document.getElementById("btnMobileMenu");
    if (btnMenu) btnMenu.innerHTML = Chars.renderIcon("menu", { size: 17 });

    var btnST = document.getElementById("btnTopSelfTest");
    if (btnST) btnST.innerHTML = Chars.renderIcon("shield", { size: 16 });

    var btnAI = document.getElementById("btnTopModelChip");
    if (btnAI) btnAI.innerHTML = Chars.renderIcon("cpu", { size: 16 });

    var drawerAv = document.getElementById("drawerAvatarSlot");
    if (drawerAv && Chars) drawerAv.innerHTML = Chars.renderAvatar("maruko", { size: 28, alt: "复盘" });

    var aiModalAv = document.getElementById("aiModalAvatarSlot");
    if (aiModalAv && Chars) aiModalAv.innerHTML = Chars.renderAvatar("doraemon-copter", { size: 30, alt: "AI" });

    document.querySelectorAll(".nav-icon-slot[data-icon]").forEach(function (slot) {
      slot.innerHTML = Chars.renderIcon(slot.getAttribute("data-icon"), { size: 16 });
    });

    syncSkinVisuals();
  }

  function renderSkinPicker() {
    var wrap = document.getElementById("skinPicker");
    if (!wrap || !Rules) return;
    var cur = Store.getState().skin;
    var colorMap = {
      allstar: "linear-gradient(135deg, #2F8EE5 50%, #F7CA54 50%)",
      doraemon: "#2F8EE5",
      shinchan: "linear-gradient(135deg, #FFE27A 52%, #4FA3F7 52%)",
      maruko: "#F28AA8"
    };
    wrap.innerHTML = (Rules.SKINS || []).map(function (sk) {
      return (
        '<button type="button" class="skin-dot-btn' + (sk.id === cur ? " is-active" : "") + '" ' +
        'data-skin-id="' + sk.id + '" title="' + esc(sk.name + "：" + sk.desc) + '" ' +
        'style="background:' + (colorMap[sk.id] || "#2F8EE5") + ';"></button>'
      );
    }).join("");

    wrap.querySelectorAll("[data-skin-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-skin-id");
        Store.setSkin(id);
        var skObj = (Rules.SKINS || []).find(function (s) { return s.id === id; });
        toast("已切换主题：" + (skObj ? skObj.name : id), "ok");
      });
    });
  }

  function syncProgressAndBadges() {
    var st = Store.getState();
    var textEl = document.getElementById("dataSourceText");
    if (textEl) textEl.textContent = st.dataSourceLabel;
    var chipEl = document.getElementById("dataSourceChip");
    if (chipEl) {
      var isUserPool = Boolean(st.poolMeta && st.poolMeta.mode === "user");
      chipEl.classList.toggle("is-demo", !isUserPool);
      chipEl.classList.toggle("is-local", isUserPool);
      chipEl.title = isUserPool
        ? "数据已持久化至浏览器 IndexedDB 本地数据池"
        : "当前展示内置脱敏示例数据";
    }

    var m2Badge = document.getElementById("badgeM2");
    if (m2Badge) {
      var dCnt = (st.dirtyRows || []).length;
      if (dCnt > 0) {
        m2Badge.textContent = dCnt + "异常";
        m2Badge.className = "nav-badge is-warn";
      } else {
        m2Badge.textContent = "02";
        m2Badge.className = "nav-step";
      }
    }

    var m6Badge = document.getElementById("badgeM6");
    if (m6Badge && typeof Store.listKnowledgeCards === "function") {
      var kbCount = Store.listKnowledgeCards().length;
      if (kbCount > 0) {
        m6Badge.textContent = kbCount + " 张";
        m6Badge.className = "nav-badge";
      } else {
        m6Badge.textContent = "06";
        m6Badge.className = "nav-step";
      }
    }

    // 动态计算复盘进度（4 步：有样本 + 异常清零 + 已有复盘或访问 M3 + 已解锁导出）
    var done = 0;
    if ((st.works || []).length > 0) done += 1;
    if ((st.dirtyRows || []).length === 0) done += 1;
    if (st.lastCreatorKey || Object.keys(st.attributions || {}).length > 0) done += 1;
    if (Store.isReviewUnlocked()) done += 1;

    var pText = document.getElementById("sidebarProgressText");
    var pBar = document.getElementById("sidebarProgressBar");
    if (pText) pText.textContent = "已完成 " + done + " / 4 步";
    if (pBar) pBar.style.width = Math.max(12, Math.round((done / 4) * 100)) + "%";

    var aiBtn = document.getElementById("btnTopModelChip");
    if (aiBtn && Adapter) {
      var cfg = Adapter.getConfig();
      aiBtn.title = cfg.mode === "openai_compatible"
        ? (cfg.hasApiKeyInMemory ? "AI 配置：外接模型（已配内存 Key）" : "AI 配置：外接模型（待填 Key）")
        : "AI 配置：离线模板模式（默认）";
    }
  }

  /* -------------------- 通用分段平台切换器 HTML 生成 -------------------- */
  function buildPlatformTabsHtml(activePf, attrName) {
    attrName = attrName || "data-pf-tab";
    var list = (Rules && Rules.PLATFORMS) || [];
    return (
      '<div class="seg-tabs" role="group" aria-label="平台筛选">' +
      list.map(function (p) {
        return '<button type="button" class="pill-btn' + (p.id === activePf ? " is-active" : "") + '" ' + attrName + '="' + p.id + '">' + esc(p.id === "all" ? "全部" : p.label) + '</button>';
      }).join("") +
      '</div>'
    );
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

    var tagsHtml = presetTags.map(function (t) {
      var on = currentTags.indexOf(t) >= 0;
      return '<button type="button" class="tag' + (on ? " tag-pink" : "") + '" style="cursor:pointer;padding:4px 10px;" data-attr-tag="' + esc(t) + '">' + (on ? "✓ " : "") + esc(t) + '</button>';
    }).join("");

    body.innerHTML =
      '<div>' +
      '  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">' +
      '    <span class="tag tag-blue">' + esc(pfObj.label) + '</span>' +
      '    <span class="tag">' + esc(work.accountName) + '</span>' +
      '    <span class="tag">' + esc(work.publishedAt) + '</span>' +
      '  </div>' +
      '  <h3 style="font-size:15px;line-height:1.45;">' + esc(work.title) + '</h3>' +
      '</div>' +
      '<div class="kpi-strip" style="margin-bottom:0;grid-template-columns:repeat(2,1fr);">' +
      '  <div class="kpi-strip-item"><div class="kpi-label">播放量</div><div class="kpi-value" style="font-size:20px;">' + Number(work.views).toLocaleString() + '</div></div>' +
      '  <div class="kpi-strip-item is-highlight"><div class="kpi-label">完播率</div><div class="kpi-value" style="font-size:20px;color:var(--blue-text);">' + work.completionRate + '%</div></div>' +
      '  <div class="kpi-strip-item" style="border-top:1px solid #ECEEF3;"><div class="kpi-label">前 3 秒留存</div><div class="kpi-value" style="font-size:20px;">' + work.retention3s + '%</div></div>' +
      '  <div class="kpi-strip-item" style="border-top:1px solid #ECEEF3;"><div class="kpi-label">涨粉 / 时长</div><div class="kpi-value" style="font-size:20px;">+' + work.followerGain + ' / ' + work.durationSec + 's</div></div>' +
      '</div>' +
      '<div class="comic-card is-cream" style="padding:12px 14px;">' +
      '  <div style="font-size:12px;font-weight:700;margin-bottom:4px;">互动明细（赞 / 评 / 藏 / 转）</div>' +
      '  <div class="tabular-nums" style="font-size:13px;color:var(--ink-2);">点赞 ' + work.likes + ' · 评论 ' + work.comments + ' · 收藏 ' + work.collects + ' · 转发 ' + work.shares + '</div>' +
      '</div>' +
      '<div>' +
      '  <div style="font-size:13px;font-weight:700;margin-bottom:8px;">手动打归因标签</div>' +
      '  <div id="drawerTagPool" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' + tagsHtml + '</div>' +
      '  <div style="display:flex;gap:8px;">' +
      '    <input id="drawerCustomTagInput" class="input" type="text" placeholder="自定义归因标签（如：字幕太小）" style="flex:1;" />' +
      '    <button type="button" id="btnAddCustomAttrTag" class="btn btn-sm btn-ghost">添加</button>' +
      '  </div>' +
      '</div>' +
      '<div style="display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;margin-top:4px;">' +
      '  <button type="button" id="btnDrawerSendM5" class="btn btn-door btn-sm">送去 M5 发散脚本</button>' +
      '  <button type="button" id="btnSaveDrawerTags" class="btn btn-primary btn-sm">保存归因标记</button>' +
      '</div>';

    var draftTags = currentTags.slice();

    body.querySelectorAll("[data-attr-tag]").forEach(function (b) {
      b.addEventListener("click", function () {
        var t = b.getAttribute("data-attr-tag");
        var idx = draftTags.indexOf(t);
        if (idx >= 0) draftTags.splice(idx, 1);
        else draftTags.push(t);
        b.classList.toggle("tag-pink", idx < 0);
        b.textContent = (idx < 0 ? "✓ " : "") + t;
      });
    });

    body.querySelector("#btnAddCustomAttrTag").addEventListener("click", function () {
      var inp = body.querySelector("#drawerCustomTagInput");
      var v = String(inp.value || "").trim();
      if (!v) return;
      if (draftTags.indexOf(v) < 0) {
        draftTags.push(v);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tag tag-pink";
        btn.style.cssText = "cursor:pointer;padding:4px 10px;";
        btn.setAttribute("data-attr-tag", v);
        btn.textContent = "✓ " + v;
        btn.addEventListener("click", function () {
          var i = draftTags.indexOf(v);
          if (i >= 0) draftTags.splice(i, 1);
          btn.classList.toggle("tag-pink", i < 0);
          btn.textContent = (i < 0 ? "✓ " : "") + v;
        });
        body.querySelector("#drawerTagPool").appendChild(btn);
      }
      inp.value = "";
    });

    body.querySelector("#btnSaveDrawerTags").addEventListener("click", function () {
      Store.setWorkTags(work.workId, draftTags);
      toast("已保存归因标签", "ok");
      mask.hidden = true;
    });

    body.querySelector("#btnDrawerSendM5").addEventListener("click", function () {
      Store.sendWorkToM5(work.workId);
      mask.hidden = true;
      Modules.switchTo("m5");
      toast("已将该作品送至 M5 发散创作", "ok");
    });

    mask.hidden = false;
  }

  /* -------------------- 规则自检弹窗 -------------------- */
  function runAndShowSelfTest(openModal) {
    if (!SelfTest) return null;
    var report = SelfTest.runAll();
    lastSelfTestSummary = report.passed + "/" + report.total + " 通过";
    global.SMW_APP.lastSelfTestSummary = lastSelfTestSummary;

    var summaryChip = document.getElementById("selfTestSummaryChip");
    var body = document.getElementById("selfTestResultsBody");
    if (summaryChip) {
      summaryChip.textContent = report.summary;
      summaryChip.className = "tag " + (report.failed === 0 ? "tag-mint" : "tag-surge");
    }
    if (body) {
      body.innerHTML = report.results.map(function (r) {
        return (
          '<div class="selftest-item ' + (r.passed ? "is-pass" : "is-fail") + '">' +
          '  <div>' +
          '    <div><strong>' + esc(r.id + " · " + r.name) + '</strong></div>' +
          '    <div style="color:var(--ink-2);margin-top:2px;">' + esc(r.detail) + '</div>' +
          '  </div>' +
          '  <span class="tag ' + (r.passed ? "tag-mint" : "tag-surge") + '">' + (r.passed ? "PASS" : "FAIL") + '</span>' +
          '</div>'
        );
      }).join("");
    }
    if (openModal) document.getElementById("selfTestModalMask").hidden = false;
    syncProgressAndBadges();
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

    document.getElementById("btnMobileMenu").addEventListener("click", function () {
      shell.classList.add("is-mobile-open");
      backdrop.classList.add("is-open");
    });
    backdrop.addEventListener("click", function () {
      shell.classList.remove("is-mobile-open");
      backdrop.classList.remove("is-open");
    });

    document.querySelectorAll("[data-module-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        Modules.switchTo(btn.getAttribute("data-module-id"));
        shell.classList.remove("is-mobile-open");
        backdrop.classList.remove("is-open");
      });
    });

    document.getElementById("btnTopImport").addEventListener("click", function () {
      Modules.switchTo("m2");
    });
    document.getElementById("btnTopSelfTest").addEventListener("click", function () { runAndShowSelfTest(true); });
    document.getElementById("btnRerunSelfTest").addEventListener("click", function () {
      var rep = runAndShowSelfTest(true);
      toast("自检完成：" + rep.summary, rep.failed === 0 ? "ok" : "err");
    });
    document.getElementById("btnCloseSelfTest").addEventListener("click", function () { document.getElementById("selfTestModalMask").hidden = true; });
    document.getElementById("selfTestModalMask").addEventListener("click", function (e) { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });

    document.getElementById("btnCloseDrawer").addEventListener("click", function () { document.getElementById("workDrawerMask").hidden = true; });
    document.getElementById("workDrawerMask").addEventListener("click", function (e) { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });

    document.getElementById("btnTopModelChip").addEventListener("click", openAiModal);
    document.getElementById("btnCloseAiModal").addEventListener("click", function () { document.getElementById("aiModalMask").hidden = true; });
    document.getElementById("aiModalMask").addEventListener("click", function (e) { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });
    document.getElementById("btnClearAiKey").addEventListener("click", function () {
      Adapter.updateConfig({ clearKey: true });
      syncProgressAndBadges();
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
      syncProgressAndBadges();
      document.getElementById("aiModalMask").hidden = true;
      toast("AI 引擎配置已更新（Key 仅驻留内存）", "ok");
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        document.getElementById("workDrawerMask").hidden = true;
        document.getElementById("selfTestModalMask").hidden = true;
        document.getElementById("aiModalMask").hidden = true;
        shell.classList.remove("is-mobile-open");
        backdrop.classList.remove("is-open");
      }
    });

    Store.subscribe(function (_, reason) {
      if (reason === "skin") {
        syncSkinVisuals();
        renderSkinPicker();
      }
      syncProgressAndBadges();
    });
  }

  function boot() {
    hydrateIconsAndCharacters();
    renderSkinPicker();
    bindGlobalEvents();

    var initialModule = "m0";
    var autoSelfTest = false;
    try {
      var qs = new URLSearchParams(global.location.search || "");
      var m = qs.get("module");
      if (m && ["m0", "m1", "m2", "m3", "m4", "m5", "m6"].indexOf(m) >= 0) initialModule = m;
      if (qs.get("autorun") === "selftest") autoSelfTest = true;
    } catch (e) {}

    Modules.switchTo(initialModule);
    syncProgressAndBadges();

    if (autoSelfTest) {
      runAndShowSelfTest(true);
      syncProgressAndBadges();
      var activeAfterST = Modules.getActiveId();
      if (activeAfterST) {
        var activeView = document.getElementById("view-" + activeAfterST);
        var activeDef = Modules.list().find(function (x) { return x.id === activeAfterST; });
        if (activeDef && activeView && typeof activeDef.onEnter === "function") activeDef.onEnter(activeView);
      }
      if (typeof Store.hydrateFromLocalDb === "function") {
        Store.hydrateFromLocalDb();
      }
    } else {
      var rep = runAndShowSelfTest(false);
      syncProgressAndBadges();
      var curAfterST = Modules.getActiveId();
      if (curAfterST) {
        var curView = document.getElementById("view-" + curAfterST);
        var curDef = Modules.list().find(function (x) { return x.id === curAfterST; });
        if (curDef && curView && typeof curDef.onEnter === "function") curDef.onEnter(curView);
      }
      if (rep && rep.failed > 0) {
        toast("自检发现 " + rep.failed + " 项未通过，请点击右上角盾牌查看", "warn");
      }
      if (typeof Store.hydrateFromLocalDb === "function") {
        Store.hydrateFromLocalDb();
      }
    }
  }

  global.SMW_APP = {
    toast: toast,
    openWorkDrawer: openWorkDrawer,
    runAndShowSelfTest: runAndShowSelfTest,
    openAiModal: openAiModal,
    buildPlatformTabsHtml: buildPlatformTabsHtml,
    lastSelfTestSummary: lastSelfTestSummary,
    switchTo: function (id) { return Modules.switchTo(id); },
    getStoreState: function () { return Store.getState(); },
    escapeHtml: esc
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
