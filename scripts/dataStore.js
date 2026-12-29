/* ==========================================================================
   全局单一数据源（scripts/dataStore.js）
   设计原则：所有模块统一从 SMW_Store 读取/写入状态，严禁各自拷贝分叉。
   ========================================================================== */

(function (global) {
  "use strict";

  var SKIN_KEY = "smw-skin";
  var ATTR_KEY = "smw-attributions-v1";
  var LOCKED_ANCHOR_KEY = "smw-locked-anchor-v1";
  var KNOWLEDGE_KEY = "smw-knowledge-base-v1";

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
  var savedKnowledge = [];
  try {
    savedAttrs = safeJsonParse(localStorage.getItem(ATTR_KEY), {}) || {};
    savedAnchor = safeJsonParse(localStorage.getItem(LOCKED_ANCHOR_KEY), null);
    var parsedKb = safeJsonParse(localStorage.getItem(KNOWLEDGE_KEY), []);
    savedKnowledge = Array.isArray(parsedKb) ? parsedKb : [];
  } catch (e) {}

  var initialHotspots = clone(initialSamples.hotspots || []).map(function (h) {
    return Object.assign({ origin: "demo" }, h);
  });

  var state = {
    works: clone(initialSamples.works || []),
    hotspots: initialHotspots,
    lastHotspotImport: null,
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
    knowledgeBase: savedKnowledge,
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

  function normalizeHotspotLevel(val) {
    var s = String(val || "").trim();
    if (s === "飙升" || s === "新晋" || s === "持续") return s;
    return "新晋";
  }

  function normalizeHotspotTags(raw, fallbackArr) {
    if (Array.isArray(raw)) {
      var cleaned = raw.map(function (t) { return String(t || "").trim().replace(/^#/, ""); }).filter(Boolean);
      return cleaned.length ? cleaned.slice(0, 6) : fallbackArr;
    }
    if (typeof raw === "string" && raw.trim()) {
      var parts = raw.split(/[,，、;；\s]+/).map(function (t) { return t.trim().replace(/^#/, ""); }).filter(Boolean);
      return parts.length ? parts.slice(0, 6) : fallbackArr;
    }
    return fallbackArr;
  }

  function enrichHotspot(h) {
    if (!h) return null;
    var title = String(h.title || "未命名灵感").trim();
    var niche = String(h.niche || "综合").trim() || "综合";
    var angle = String(h.angleHint || "建议先做强画面对比或 3 条干货清单快速测试前 3 秒留存").trim();
    var pfMap = { douyin: "抖音", xiaohongshu: "小红书", bilibili: "B站", weibo: "微博" };
    var pfName = pfMap[h.platform] || "社媒平台";
    var level = normalizeHotspotLevel(h.level);
    var beats = Array.isArray(h.beatOutline) && h.beatOutline.length
      ? h.beatOutline.slice()
      : [
          "0-3s 开场：直接围绕「" + title.slice(0, 18) + "」抛出反差画面或痛点提问",
          "4-25s 展开：按「" + angle.slice(0, 32) + "」拆解 2–3 个可直接照做的具体动作",
          "结尾转化：定格核心结论卡片方便截屏，引导「收藏备用 + 评论互动」"
        ];
    return Object.assign({}, h, {
      niche: niche,
      summary: String(h.summary || "").trim() || ("该选题在" + pfName + "「" + niche + "」赛道处于" + (h.lifecycle || "爬坡期") + "（热度 " + (h.heatScore || 80) + "，" + level + "），适合用轻量化对比或清单结构快速跟进测试完播。"),
      targetAudience: String(h.targetAudience || "").trim() || ("关注「" + niche + "」的内容消费者，偏好直观前后对比、低门槛可抄作业的实用内容。"),
      hookScript: String(h.hookScript || "").trim() || ("还在纠结「" + title.slice(0, 22) + "」？先别急着盲目试错，看完这 30 秒直接套用！"),
      beatOutline: beats,
      pitfalls: String(h.pitfalls || "").trim() || "前 3 秒切忌空泛寒暄；避免一页塞入超过 3 个重点，手机端文字务必精简放大。"
    });
  }

  function addHotspot(item) {
    if (!item || !String(item.title || "").trim()) return null;
    var hs = enrichHotspot({
      id: item.id || ("HS-U-" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 100)),
      platform: normalizePlatformId(item.platform || "douyin"),
      level: normalizeHotspotLevel(item.level),
      heatScore: Math.max(1, Math.min(100, Math.round(Number(item.heatScore) || 82))),
      title: String(item.title).trim(),
      lifecycle: String(item.lifecycle || "爬坡期").trim() || "爬坡期",
      niche: String(item.niche || "综合").trim() || "综合",
      angleHint: String(item.angleHint || "").trim() || "建议先做强画面对比或 3 条干货清单快速测试前 3 秒留存",
      tags: normalizeHotspotTags(item.tags, ["今日速记"]),
      summary: item.summary,
      targetAudience: item.targetAudience,
      hookScript: item.hookScript,
      beatOutline: item.beatOutline,
      pitfalls: item.pitfalls,
      origin: item.origin || "manual"
    });
    state.hotspots.unshift(hs);
    state.snapshotTime = formatNow() + "（含手动速记）";
    emit("hotspots");
    return hs;
  }

  function importHotspots(list, label, originTag) {
    if (!Array.isArray(list) || !list.length) {
      state.lastHotspotImport = { added: 0, duplicated: 0, skipped: 0, label: label || "空列表", time: formatNow() };
      return 0;
    }
    var added = 0;
    var duplicated = 0;
    var skipped = 0;
    var existingTitles = {};
    state.hotspots.forEach(function (h) { existingTitles[h.platform + "|" + String(h.title || "").trim()] = true; });
    list.forEach(function (raw) {
      if (!raw || !String(raw.title || "").trim()) {
        skipped++;
        return;
      }
      var pf = normalizePlatformId(raw.platform);
      var cleanTitle = String(raw.title).trim();
      var key = pf + "|" + cleanTitle;
      if (existingTitles[key]) {
        duplicated++;
        return;
      }
      existingTitles[key] = true;
      state.hotspots.unshift(enrichHotspot({
        id: raw.id || ("HS-J-" + (Date.now() + added).toString(36).toUpperCase()),
        platform: pf,
        level: normalizeHotspotLevel(raw.level),
        heatScore: Math.max(1, Math.min(100, Math.round(Number(raw.heatScore) || 80))),
        title: cleanTitle,
        lifecycle: String(raw.lifecycle || "爬坡期").trim() || "爬坡期",
        niche: String(raw.niche || "综合").trim() || "综合",
        angleHint: String(raw.angleHint || "").trim() || "导入热点，建议结合账号历史高完播结构改写切入",
        tags: normalizeHotspotTags(raw.tags, ["JSON导入"]),
        summary: raw.summary,
        targetAudience: raw.targetAudience,
        hookScript: raw.hookScript,
        beatOutline: raw.beatOutline,
        pitfalls: raw.pitfalls,
        origin: originTag || "json"
      }));
      added++;
    });
    state.lastHotspotImport = {
      added: added,
      duplicated: duplicated,
      skipped: skipped,
      label: label || "已导入 hotspots.json",
      time: formatNow()
    };
    state.snapshotTime = formatNow() + "（" + (label || "已导入 hotspots.json") + "）";
    emit("hotspots");
    return added;
  }

  function removeHotspot(hotspotId) {
    if (!hotspotId) return false;
    var prevLen = state.hotspots.length;
    state.hotspots = state.hotspots.filter(function (h) { return h.id !== hotspotId; });
    if (state.hotspots.length === prevLen) return false;
    if (state.m5Draft.selectedHotspotId === hotspotId) {
      state.m5Draft.selectedHotspotId = state.hotspots[0] ? state.hotspots[0].id : null;
    }
    emit("hotspots");
    return true;
  }

  function resetHotspotsToDemo() {
    var smp = global.SMW_SAMPLES || { hotspots: [] };
    state.hotspots = clone(smp.hotspots || []).map(function (h) {
      return Object.assign({ origin: "demo" }, h);
    });
    state.lastHotspotImport = null;
    state.snapshotTime = smp.snapshotTime || formatNow();
    if (!state.hotspots.some(function (h) { return h.id === state.m5Draft.selectedHotspotId; })) {
      state.m5Draft.selectedHotspotId = state.hotspots[0] ? state.hotspots[0].id : null;
    }
    emit("hotspots");
  }

  function getLastHotspotImport() {
    return state.lastHotspotImport ? clone(state.lastHotspotImport) : null;
  }

  function exportHotspotsPayload() {
    return {
      schemaVersion: "2.0",
      exportedAt: formatNow(),
      source: state.snapshotTime || "脱敏示例",
      total: state.hotspots.length,
      hotspots: state.hotspots.map(function (h) {
        var eh = enrichHotspot(h);
        return {
          id: eh.id,
          platform: eh.platform,
          level: eh.level,
          heatScore: eh.heatScore,
          title: eh.title,
          lifecycle: eh.lifecycle,
          niche: eh.niche,
          angleHint: eh.angleHint,
          tags: Array.isArray(eh.tags) ? eh.tags.slice() : [],
          summary: eh.summary,
          targetAudience: eh.targetAudience,
          hookScript: eh.hookScript,
          beatOutline: eh.beatOutline,
          pitfalls: eh.pitfalls
        };
      })
    };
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

  function persistKnowledge() {
    try {
      localStorage.setItem(KNOWLEDGE_KEY, JSON.stringify(state.knowledgeBase || []));
    } catch (e) {}
  }

  function listKnowledgeCards() {
    return clone(state.knowledgeBase || []);
  }

  function normalizeKnowledgeCard(card) {
    card = card || {};
    var title = String(card.title || "").trim();
    var sourceTitle = String(card.sourceTitle || "").trim();
    var tags = Array.isArray(card.tags)
      ? card.tags.map(function (t) { return String(t || "").trim().replace(/^#/, ""); }).filter(Boolean).slice(0, 8)
      : [];
    var actionItems = Array.isArray(card.actionItems)
      ? card.actionItems.map(function (a) {
          if (typeof a === "string") return a.trim();
          if (a && a.action) return String(a.action).trim() + (a.checkCriteria ? "（验收：" + String(a.checkCriteria).trim() + "）" : "");
          return "";
        }).filter(Boolean)
      : [];
    return {
      id: String(card.id || ("KB-" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 100))),
      title: title || "未命名知识卡片",
      category: String(card.category || "通用方法论").trim(),
      principle: String(card.principle || "").trim(),
      framework: String(card.framework || "").trim(),
      pitfall: String(card.pitfall || "").trim(),
      actionItems: actionItems,
      tags: tags,
      sourceTitle: sourceTitle,
      sourceUrl: String(card.sourceUrl || "").trim(),
      sourceAuthor: String(card.sourceAuthor || "").trim(),
      savedAt: String(card.savedAt || formatNow())
    };
  }

  function saveKnowledgeCard(card) {
    if (!card || !String(card.title || "").trim()) {
      return { saved: false, duplicate: false, card: null };
    }
    var normalized = normalizeKnowledgeCard(card);
    var dedupeKey = (normalized.title + "|" + normalized.sourceTitle).toLowerCase();
    var existing = (state.knowledgeBase || []).find(function (item) {
      return (String(item.title || "").trim() + "|" + String(item.sourceTitle || "").trim()).toLowerCase() === dedupeKey;
    });
    if (existing) {
      return { saved: false, duplicate: true, card: clone(existing) };
    }
    state.knowledgeBase.unshift(normalized);
    persistKnowledge();
    emit("knowledge");
    return { saved: true, duplicate: false, card: clone(normalized) };
  }

  function removeKnowledgeCard(cardId) {
    if (!cardId) return false;
    var prevLen = (state.knowledgeBase || []).length;
    state.knowledgeBase = (state.knowledgeBase || []).filter(function (c) { return c.id !== cardId; });
    if (state.knowledgeBase.length === prevLen) return false;
    persistKnowledge();
    emit("knowledge");
    return true;
  }

  function exportKnowledgeMarkdown(cardsOrSingle) {
    var list = [];
    if (Array.isArray(cardsOrSingle)) list = cardsOrSingle;
    else if (cardsOrSingle && typeof cardsOrSingle === "object") list = [cardsOrSingle];
    else list = state.knowledgeBase || [];

    if (!list.length) {
      return "# 个人知识沉淀库\n\n> 当前暂无已保存的知识卡片。\n";
    }
    var header = list.length === 1
      ? "# " + (list[0].title || "知识卡片")
      : "# 个人知识沉淀库（共 " + list.length + " 张卡片）";
    var blocks = list.map(function (c, idx) {
      var lines = [];
      if (list.length > 1) lines.push("## " + (idx + 1) + ". " + (c.title || "未命名卡片"));
      lines.push("- **分类**：" + (c.category || "通用方法论"));
      if (c.sourceTitle || c.sourceAuthor) {
        lines.push("- **来源**：" + (c.sourceTitle || "未注明") + (c.sourceAuthor ? "（" + c.sourceAuthor + "）" : ""));
      }
      if (c.sourceUrl) lines.push("- **原链接**：" + c.sourceUrl);
      if (c.savedAt) lines.push("- **沉淀时间**：" + c.savedAt);
      lines.push("");
      if (c.principle) {
        lines.push((list.length > 1 ? "### " : "## ") + "核心原理");
        lines.push(c.principle);
        lines.push("");
      }
      if (c.framework) {
        lines.push((list.length > 1 ? "### " : "## ") + "可复用框架");
        lines.push(c.framework);
        lines.push("");
      }
      if (c.pitfall) {
        lines.push((list.length > 1 ? "### " : "## ") + "避坑红线");
        lines.push(c.pitfall);
        lines.push("");
      }
      if (Array.isArray(c.actionItems) && c.actionItems.length) {
        lines.push((list.length > 1 ? "### " : "## ") + "行动清单");
        c.actionItems.forEach(function (act) {
          lines.push("- [ ] " + (typeof act === "string" ? act : (act.action || "")));
        });
        lines.push("");
      }
      if (Array.isArray(c.tags) && c.tags.length) {
        lines.push("标签：" + c.tags.map(function (t) { return "#" + String(t).replace(/^#/, ""); }).join(" "));
        lines.push("");
      }
      return lines.join("\n");
    });
    return header + "\n\n" + blocks.join("\n---\n\n");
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
    enrichHotspot: enrichHotspot,
    importHotspots: importHotspots,
    removeHotspot: removeHotspot,
    resetHotspotsToDemo: resetHotspotsToDemo,
    getLastHotspotImport: getLastHotspotImport,
    exportHotspotsPayload: exportHotspotsPayload,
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
    normalizePlatformId: normalizePlatformId,
    listKnowledgeCards: listKnowledgeCards,
    saveKnowledgeCard: saveKnowledgeCard,
    removeKnowledgeCard: removeKnowledgeCard,
    exportKnowledgeMarkdown: exportKnowledgeMarkdown
  };
})(window);
