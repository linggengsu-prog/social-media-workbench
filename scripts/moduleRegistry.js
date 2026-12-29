/* ==========================================================================
   多模块插拔路由注册表（scripts/moduleRegistry.js）
   沿用项目一架构：M1 ~ M5 各自注册，主外壳按需切入并调用 onEnter()。
   ========================================================================== */

(function (global) {
  "use strict";

  var registry = {};
  var order = [];
  var activeId = "m1";

  function register(def) {
    if (!def || !def.id || !def.viewId) return;
    if (!registry[def.id]) order.push(def.id);
    registry[def.id] = def;
  }

  function switchTo(id) {
    var target = registry[id];
    if (!target) return false;
    activeId = id;

    if (global.SMW_Charts && typeof global.SMW_Charts.hideTooltip === "function") {
      global.SMW_Charts.hideTooltip();
    }

    order.forEach(function (key) {
      var def = registry[key];
      var el = document.getElementById(def.viewId);
      if (!el) return;
      if (key === id) {
        el.hidden = false;
        if (typeof def.onEnter === "function") {
          def.onEnter(el);
        }
        el.classList.remove("is-active");
        void el.offsetWidth;
        el.classList.add("is-active");
      } else {
        el.classList.remove("is-active");
        el.hidden = true;
      }
    });

    document.querySelectorAll("[data-module-id]").forEach(function (btn) {
      var isOn = btn.getAttribute("data-module-id") === id;
      btn.classList.toggle("is-active", isOn);
      if (isOn) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    var titleEl = document.getElementById("topbarTitle");
    if (titleEl && target.topbarTitle) {
      titleEl.textContent = target.topbarTitle;
    }

    var subEl = document.getElementById("topbarSubtitle");
    if (subEl && target.topbarSubtitle !== undefined) {
      subEl.textContent = target.topbarSubtitle;
    }

    return true;
  }

  function getActiveId() {
    return activeId;
  }

  function getDef(id) {
    return registry[id] || null;
  }

  function list() {
    return order.map(function (id) { return registry[id]; });
  }

  global.SMW_Modules = {
    register: register,
    switchTo: switchTo,
    getActiveId: getActiveId,
    getDef: getDef,
    list: list
  };
})(window);
