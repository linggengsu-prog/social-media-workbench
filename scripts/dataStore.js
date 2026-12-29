/* ==========================================================================
   全局单一数据源（scripts/dataStore.js）
   设计原则：所有模块统一从 SMW_Store 读取/写入状态，严禁各自拷贝分叉。
   ========================================================================== */

(function (global) {
  "use strict";

  var SKIN_KEY = "smw-skin";
  var ATTR_KEY = "smw-attributions-v1";
  var LOCKED_ANCHOR_KEY = "smw-locked-anchor-v1";

  function safeJsonParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  var initialSamples = global.SMW_SAMPLES || { works: [], hotspots: [], demoDirtyRows: [] };
  var rules = global.SMW_RULES || {};

  var savedSkin = "allstar";
  try {
    var qsSkin = new URLSearchParams(global.location.search || "").get("skin");
    var lsSkin = localStorage.getItem(SKIN_KEY);
    var validSkins = (rules.SKINS || []).map(function (s) { return s.id; });
    if (qsSkin && validSkins.indexOf(qsSkin) >= 0) savedSkin = qsSkin;
    else if (lsSkin && validSkins.indexOf(lsSkin) >= 0) savedSkin = lsSkin;
  } catch (e) {}

  var savedAttrs = {};
  var savedAnchor = null;
  try {
    savedAttrs = safeJsonParse(localStorage.getItem(ATTR_KEY), {}) || {};
    savedAnchor = safeJsonParse(localStorage.getItem(LOCKED_ANCHOR_KEY), null);
  } catch (e) {}

  var state = {
    works: clone(initialSamples.works || []),
    hotspots: clone(initialSamples.hotspots || []),
    dirtyRows: [],
    importStats: {
      totalRows: (initialSamples.works || []).length,
      validCount: (initialSamples.works || []).length,
      duplicateCount: 0,
      dirtyCount: 0
    },
    dataSourceLabel: initialSamples.datasetLabel || "脱敏示例 · 36 条",
    snapshotTime: initialSamples.snapshotTime || "2026-12-29",
    globalPlatform: "all", // all | douyin | xiaohongshu | bilibili | weibo
    skin: savedSkin,
    attributions: savedAttrs,
    // 跨模块协作草稿（任意门传送）
    m5Draft: {
      selectedHotspotId: (initialSamples.hotspots && initialSamples.hotspots[0]) ? initialSamples.hotspots[0].id : null,
      selectedWorkId: null,
      sourceType: "hotspot", // hotspot | work
      weights: clone((rules.TOPIC_RULES && rules.TOPIC_RULES.defaultWeights) || { completion: 40, heat: 35, growth: 15, efficiency: 10 }),
      audienceLabel: "职场提效",
      lockedAnchor: savedAnchor,
      angles: [],
      reviewChecks: {
        factCheck: false,
        safetyCheck: false,
        humanRefCheck: false
      }
    },
    // 异步递增序号锁，防旧结果覆盖新状态
    buildSeq: 0,
    lastCreatorKey: null
  };

  var listeners = [];

  function emit(reason) {
    listeners.slice().forEach(function (fn) {
      try { fn(state, reason); } catch (e) {}
    });
  }

  function subscribe(fn) {
    if (typeof fn === "function") listeners.push(fn);
    return function () {
      listeners = listeners.filter(function (f) { return f !== fn; });
    };
  }

  function getState() {
    return state;
  }

  function nextSeq() {
    state.buildSeq += 1;
    return state.buildSeq;
  }

  function setSkin(skinId) {
    var valid = (rules.SKINS || []).some(function (s) { return s.id === skinId; });
    if (!valid) return false;
    state.skin = skinId;
    document.documentElement.setAttribute("data-skin", skinId);
    try { localStorage.setItem(SKIN_KEY, skinId); } catch (e) {}
    emit("skin");
    return true;
  }

  function setGlobalPlatform(platformId) {
    state.globalPlatform = platformId || "all";
    emit("platform");
  }

  function getFilteredWorks(platformOverride) {
    var pf = platformOverride !== undefined ? platformOverride : state.globalPlatform;
    if (!pf || pf === "all") return state.works.slice();
    return state.works.filter(function (w) { return w.platform === pf; });
  }

  function addHotspot(item) {
    if (!item || !item.title) return null;
    var hs = {
      id: item.id || ("HS-U-" + Date.now().toString(36).toUpperCase()),
      platform: item.platform || "douyin",
      level: item.level || "新晋",
      heatScore: Math.max(1, Math.min(100, Number(item.heatScore) || 82)),
      title: String(item.title).trim(),
      lifecycle: item.lifecycle || "爬坡期",
      niche: item.niche || "综合",
      angleHint: item.angleHint || "建议先做强画面对比或 3 条干货清单快速测试前 3 秒留存",
      tags: Array.isArray(item.tags) && item.tags.length ? item.tags : ["今日速记"]
    };
    state.hotspots.unshift(hs);
    state.snapshotTime = formatNow() + "（含手动速记）";
    emit("hotspots");
    return hs;
  }

  function importHotspots(list, label) {
    if (!Array.isArray(list) || !list.length) return 0;
    var added = 0;
    var existingTitles = {};
    state.hotspots.forEach(function (h) { existingTitles[h.platform + "|" + h.title] = true; });
    list.forEach(function (raw) {
      if (!raw || !raw.title) return;
      var pf = normalizePlatformId(raw.platform);
      var key = pf + "|" + String(raw.title).trim();
      if (existingTitles[key]) return;
      existingTitles[key] = true;
      state.hotspots.unshift({
        id: raw.id || ("HS-J-" + (Date.now() + added).toString(36).toUpperCase()),
        platform: pf,
        level: raw.level || "新晋",
        heatScore: Math.max(1, Math.min(100, Number(raw.heatScore) || 80)),
        title: String(raw.title).trim(),
        lifecycle: raw.lifecycle || "爬坡期",
        niche: raw.niche || "综合",
        angleHint: raw.angleHint || "导入热点，建议结合账号历史高完播结构改写切入",
        tags: Array.isArray(raw.tags) ? raw.tags : ["JSON导入"]
      });
      added++;
    });
    state.snapshotTime = formatNow() + "（" + (label || "已导入 hotspots.json") + "）";
    emit("hotspots");
    return added;
  }

  function normalizePlatformId(val) {
    var s = String(val || "").trim().toLowerCase();
    var aliases = rules.PLATFORM_ALIASES || {};
    var ids = Object.keys(aliases);
    for (var i = 0; i < ids.length; i++) {
      if (ids[i] === s) return ids[i];
      if (aliases[ids[i]].some(function (a) { return a.toLowerCase() === s; })) return ids[i];
    }
    return "douyin";
  }

  function formatNow() {
    var d = new Date();
    function pad(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function commitImportedWorks(payload) {
    // payload: { validRows, duplicateRows, dirtyRows, sourceLabel, replace }
    if (!payload) return;
    var valid = Array.isArray(payload.validRows) ? payload.validRows : [];
    var dups = Array.isArray(payload.duplicateRows) ? payload.duplicateRows : [];
    var dirty = Array.isArray(payload.dirtyRows) ? payload.dirtyRows : [];

    if (payload.replace) {
      state.works = valid.slice();
    } else {
      var seen = {};
      state.works.forEach(function (w) { seen[w.platform + "|" + w.workId] = true; });
      valid.forEach(function (w) {
        var k = w.platform + "|" + w.workId;
        if (!seen[k]) {
          seen[k] = true;
          state.works.push(w);
        }
      });
    }

    state.dirtyRows = dirty.slice();
    state.importStats = {
      totalRows: valid.length + dups.length + dirty.length,
      validCount: valid.length,
      duplicateCount: dups.length,
      dirtyCount: dirty.length
    };
    if (payload.sourceLabel) {
      state.dataSourceLabel = payload.sourceLabel + " · " + state.works.length + " 条";
    }
    state.snapshotTime = formatNow();
    emit("works");
  }

  function resetToDemo(withDirty) {
    var smp = global.SMW_SAMPLES || { works: [], hotspots: [], demoDirtyRows: [] };
    state.works = clone(smp.works || []);
    state.hotspots = clone(smp.hotspots || []);
    state.dataSourceLabel = smp.datasetLabel || "脱敏示例 · 36 条";
    state.snapshotTime = smp.snapshotTime || formatNow();
    if (withDirty && global.SMW_Importer) {
      var mapping = global.SMW_Importer.autoMapHeaders(Object.keys((smp.demoDirtyRows && smp.demoDirtyRows[0]) || {})).mapping;
      var res = global.SMW_Importer.normalizeAndValidate(smp.demoDirtyRows || [], mapping, []);
      state.dirtyRows = res.dirtyRows;
      state.importStats = {
        totalRows: state.works.length + res.dirtyRows.length,
        validCount: state.works.length,
        duplicateCount: res.duplicateRows.length,
        dirtyCount: res.dirtyRows.length
      };
    } else {
      state.dirtyRows = [];
      state.importStats = {
        totalRows: state.works.length,
        validCount: state.works.length,
        duplicateCount: 0,
        dirtyCount: 0
      };
    }
    emit("works");
  }

  function fixDirtyRow(rowId, patchedRow) {
    var idx = state.dirtyRows.findIndex(function (r) { return r._rowId === rowId; });
    if (idx < 0) return { ok: false, reasons: ["未找到对应异常行"] };

    var target = Object.assign({}, state.dirtyRows[idx].normalized, patchedRow || {});
    if (global.SMW_Importer) {
      var check = global.SMW_Importer.validateWork(target);
      if (check.length > 0) {
        state.dirtyRows[idx].normalized = target;
        state.dirtyRows[idx].reasons = check;
        emit("dirty");
        return { ok: false, reasons: check };
      }
    }
    state.works.push(target);
    state.dirtyRows.splice(idx, 1);
    state.importStats.validCount = state.works.length;
    state.importStats.dirtyCount = state.dirtyRows.length;
    emit("works");
    return { ok: true, work: target };
  }

  function ignoreDirtyRow(rowId) {
    state.dirtyRows = state.dirtyRows.filter(function (r) { return r._rowId !== rowId; });
    state.importStats.dirtyCount = state.dirtyRows.length;
    emit("dirty");
  }

  function getWorkTags(workId) {
    return Array.isArray(state.attributions[workId]) ? state.attributions[workId].slice() : [];
  }

  function setWorkTags(workId, tags) {
    if (!workId) return;
    state.attributions[workId] = Array.isArray(tags) ? tags.filter(Boolean) : [];
    try { localStorage.setItem(ATTR_KEY, JSON.stringify(state.attributions)); } catch (e) {}
    emit("attributions");
  }

  function sendHotspotToM5(hotspotId) {
    state.m5Draft.selectedHotspotId = hotspotId;
    state.m5Draft.sourceType = "hotspot";
    emit("m5Draft");
  }

  function sendWorkToM5(workId) {
    state.m5Draft.selectedWorkId = workId;
    state.m5Draft.sourceType = "work";
    emit("m5Draft");
  }

  function setLockedAnchor(anchorObj) {
    state.m5Draft.lockedAnchor = anchorObj || null;
    try {
      if (anchorObj) localStorage.setItem(LOCKED_ANCHOR_KEY, JSON.stringify(anchorObj));
      else localStorage.removeItem(LOCKED_ANCHOR_KEY);
    } catch (e) {}
    emit("m5Draft");
  }

  function setReviewCheck(gateId, checked) {
    state.m5Draft.reviewChecks[gateId] = Boolean(checked);
    emit("reviewChecks");
  }

  function isReviewUnlocked() {
    var gates = (rules.TOPIC_RULES && rules.TOPIC_RULES.reviewGates) || [];
    return gates.length > 0 && gates.every(function (g) {
      return Boolean(state.m5Draft.reviewChecks[g.id]);
    });
  }

  global.SMW_Store = {
    getState: getState,
    subscribe: subscribe,
    nextSeq: nextSeq,
    setSkin: setSkin,
    setGlobalPlatform: setGlobalPlatform,
    getFilteredWorks: getFilteredWorks,
    addHotspot: addHotspot,
    importHotspots: importHotspots,
    commitImportedWorks: commitImportedWorks,
    resetToDemo: resetToDemo,
    fixDirtyRow: fixDirtyRow,
    ignoreDirtyRow: ignoreDirtyRow,
    getWorkTags: getWorkTags,
    setWorkTags: setWorkTags,
    sendHotspotToM5: sendHotspotToM5,
    sendWorkToM5: sendWorkToM5,
    setLockedAnchor: setLockedAnchor,
    setReviewCheck: setReviewCheck,
    isReviewUnlocked: isReviewUnlocked,
    normalizePlatformId: normalizePlatformId
  };
})(window);
