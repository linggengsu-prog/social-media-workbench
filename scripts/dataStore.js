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

  var DEMO_KNOWLEDGE_CARDS = [
    {
      id: "KB-DEMO-001",
      title: "Agent 面试排查链路与指标量化法",
      category: "经验复盘 / 能力校准",
      principle: "面试官考察的不是背诵名词定义，而是遇到检索召回异常或结果波动时，你能否沿「现象→假设→变量→验证」逐层定位根因。",
      framework: "1. 明确场景与输入输出基线 → 2. 分层排查召回/重排/提示词变量 → 3. 用可核验指标（召回率、耗时、通过率）呈现前后对比。",
      pitfall: "警惕只罗列技术栈名称或复述八股结论；缺少失败案例与对比基准时，项目亮点很难建立可信度。",
      personalNote: "脱敏示范笔记：把过往实习项目中最常被追问的 1 个故障排查过程按「问题→假设→动作→结果」写透，准备 60 秒精炼口述版。",
      actionItems: [
        { text: "梳理 1 个核心项目中的排查路径并写出 3 层定位步骤", done: true },
        { text: "补齐该项目优化前后的至少 1 组可验证量化指标", done: false },
        { text: "对照「假设→验证→止损」自检一次模拟追问", done: false }
      ],
      tags: ["求职复盘", "Agent", "排查链路", "量化证据"],
      sourceTitle: "携程agent一面挂（脱敏示例）",
      sourceUrl: "",
      sourceAuthor: "@26秋招战魂（脱敏示例）",
      pinned: true,
      origin: "demo",
      savedAt: "2026-12-29 10:00",
      updatedAt: "2026-12-29 10:00"
    },
    {
      id: "KB-DEMO-002",
      title: "百瓦快充协议三端匹配避坑表",
      category: "决策判断 / 参数避坑",
      principle: "快充功率由「充电头（水泵）× 数据线（水管）× 手机（水桶）」三端共同支持的最低协议上限决定，任一环掉队都会被锁在低档功率。",
      framework: "1. 先查手机端支持的快充协议（PD / PPS / 私有协议） → 2. 再核对线材是否带 E-Marker 芯片 → 3. 最后按峰值功率+裕量选购充电头。",
      pitfall: "切忌只盯着充电头详情页的「100W」大字下单；忽略数据线额定电流或协议兼容性最容易花冤枉钱。",
      personalNote: "脱敏示范笔记：买充电套装前先列 3 行参数对照，把「最大功率」换成「设备握手功率」做比较。",
      actionItems: [
        { text: "核对主力手机与笔记本的快充协议规格页", done: false },
        { text: "检查现有备用数据线是否标注 5A 或 E-Marker", done: false }
      ],
      tags: ["数码避坑", "快充协议", "参数核验"],
      sourceTitle: "100W 充电头充手机还是很慢？（脱敏示例）",
      sourceUrl: "https://www.bilibili.com/video/BV1DX005kW9z",
      sourceAuthor: "@数码拆解君（脱敏示例）",
      pinned: false,
      origin: "demo",
      savedAt: "2026-12-28 19:30",
      updatedAt: "2026-12-28 19:30"
    },
    {
      id: "KB-DEMO-003",
      title: "AI 日报双约束提示词模板",
      category: "方法论 / 效率工作流",
      principle: "输出空洞的根因通常是缺少「受众视角」与「反例边界」；同时给出读对象和不要什么，模型会立即收敛到高信息密度表达。",
      framework: "背景输入（受众+场景+关键数据） → 反例约束（列 1 段最讨厌的空话模板） → 输出格式（结论先行+三列对比+下周动作）。",
      pitfall: "避免只写「帮我写得专业一点」这类抽象修饰词；抽象目标无法约束输出结构。",
      personalNote: "脱敏示范笔记：把周报固定字段保存为文本片段，每次只替换本周 3 条事实结果即可复用。",
      actionItems: [
        { text: "准备 1 段自己最常踩的「废话周报反例」存入模板", done: true },
        { text: "在本周复盘汇报中实测一次双约束提示词并记录修改耗时", done: false }
      ],
      tags: ["效率工作流", "提示词", "AI办公", "模板"],
      sourceTitle: "用 AI 写日报前先加这两句背景（脱敏示例）",
      sourceUrl: "https://www.douyin.com/video/7453001001",
      sourceAuthor: "@阿哲效率实验室（脱敏示例）",
      pinned: false,
      origin: "demo",
      savedAt: "2026-12-27 21:15",
      updatedAt: "2026-12-27 21:15"
    }
  ];

  var savedAttrs = {};
  var savedAnchor = null;
  var savedKnowledge = [];
  try {
    savedAttrs = safeJsonParse(localStorage.getItem(ATTR_KEY), {}) || {};
    savedAnchor = safeJsonParse(localStorage.getItem(LOCKED_ANCHOR_KEY), null);
    var rawKb = localStorage.getItem(KNOWLEDGE_KEY);
    if (rawKb === null) {
      savedKnowledge = clone(DEMO_KNOWLEDGE_CARDS);
      localStorage.setItem(KNOWLEDGE_KEY, JSON.stringify(savedKnowledge));
    } else {
      var parsedKb = safeJsonParse(rawKb, []);
      savedKnowledge = Array.isArray(parsedKb) ? parsedKb : [];
    }
  } catch (e) {
    savedKnowledge = clone(DEMO_KNOWLEDGE_CARDS);
  }

  var initialHotspots = clone(initialSamples.hotspots || []).map(function (h) {
    return Object.assign({ origin: "demo" }, h);
  });

  var state = {
    works: clone(initialSamples.works || []),
    hotspots: initialHotspots,
    lastHotspotImport: null,
    dirtyRows: [],
    importBatches: [],
    importStats: {
      totalRows: (initialSamples.works || []).length,
      validCount: (initialSamples.works || []).length,
      updatedCount: 0,
      duplicateCount: 0,
      dirtyCount: 0
    },
    poolMeta: {
      mode: "demo", // demo | user
      storageEngine: (global.SMW_LocalDB && global.SMW_LocalDB.isSupported()) ? "indexeddb" : "memory",
      hydrated: false,
      lastSyncAt: null,
      lastError: null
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
  var persistenceSuppressed = false;
  var userMutatedBeforeHydrate = false;

  function emit(reason) {
    listeners.slice().forEach(function (fn) {
      try { fn(state, reason); } catch (e) {}
    });
  }

  function setPersistenceSuppressed(flag) {
    persistenceSuppressed = Boolean(flag);
  }

  function buildPoolSnapshot() {
    return {
      works: state.works,
      dirtyRows: state.dirtyRows,
      importBatches: state.importBatches,
      poolMeta: {
        mode: state.poolMeta.mode,
        dataSourceLabel: state.dataSourceLabel,
        snapshotTime: state.snapshotTime,
        importStats: state.importStats
      }
    };
  }

  function persistPoolToLocalDb() {
    if (persistenceSuppressed) return Promise.resolve({ ok: false, skipped: true });
    if (state.poolMeta.mode !== "user") return Promise.resolve({ ok: false, skipped: true });
    var ldb = global.SMW_LocalDB;
    if (!ldb || !ldb.isSupported()) {
      state.poolMeta.storageEngine = "memory";
      state.poolMeta.lastError = "当前浏览器不支持 IndexedDB，已降级为内存暂存";
      emit("pool");
      return Promise.resolve({ ok: false, error: state.poolMeta.lastError });
    }
    return ldb.savePool(buildPoolSnapshot()).then(function (res) {
      if (res && res.ok) {
        state.poolMeta.storageEngine = "indexeddb";
        state.poolMeta.lastSyncAt = res.syncAt || formatNow();
        state.poolMeta.lastError = null;
      } else {
        state.poolMeta.storageEngine = "memory";
        state.poolMeta.lastError = (res && res.error) || "本地数据库写入失败";
      }
      emit("pool");
      return res;
    });
  }

  function hydrateFromLocalDb() {
    var ldb = global.SMW_LocalDB;
    if (!ldb || !ldb.isSupported()) {
      state.poolMeta.storageEngine = "memory";
      state.poolMeta.hydrated = true;
      state.poolMeta.lastError = "当前环境不支持 IndexedDB";
      emit("pool");
      return Promise.resolve({ ok: false, hydrated: true, mode: "demo" });
    }
    return ldb.loadPool().then(function (res) {
      state.poolMeta.hydrated = true;
      if (!res || !res.ok) {
        state.poolMeta.storageEngine = "memory";
        state.poolMeta.lastError = (res && res.error) || "IndexedDB 读取失败";
        emit("pool");
        return { ok: false, hydrated: true, mode: state.poolMeta.mode };
      }
      state.poolMeta.storageEngine = "indexeddb";
      state.poolMeta.lastError = null;

      if (res.hasUserData && !userMutatedBeforeHydrate) {
        state.works = Array.isArray(res.works) ? res.works : [];
        state.dirtyRows = Array.isArray(res.dirtyRows) ? res.dirtyRows : [];
        state.importBatches = Array.isArray(res.importBatches) ? res.importBatches : [];
        var pm = res.poolMeta || {};
        state.poolMeta.mode = "user";
        state.poolMeta.lastSyncAt = pm.updatedAt || null;
        if (pm.importStats) {
          state.importStats = Object.assign(
            { totalRows: state.works.length, validCount: state.works.length, updatedCount: 0, duplicateCount: 0, dirtyCount: state.dirtyRows.length },
            pm.importStats,
            { validCount: state.works.length, dirtyCount: state.dirtyRows.length }
          );
        } else {
          state.importStats = {
            totalRows: state.works.length + state.dirtyRows.length,
            validCount: state.works.length,
            updatedCount: 0,
            duplicateCount: 0,
            dirtyCount: state.dirtyRows.length
          };
        }
        state.dataSourceLabel = pm.dataSourceLabel || ("本地数据池 · " + state.works.length + " 条");
        state.snapshotTime = pm.snapshotTime || pm.updatedAt || state.snapshotTime;
        emit("works");
        return { ok: true, hydrated: true, mode: "user", count: state.works.length };
      }

      emit("pool");
      return { ok: true, hydrated: true, mode: state.poolMeta.mode, count: state.works.length };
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
    // payload: { validRows, updatedRows, duplicateRows, dirtyRows, sourceLabel, fileName, engine, mode, replace }
    if (!payload) return;
    var valid = Array.isArray(payload.validRows) ? payload.validRows : [];
    var updated = Array.isArray(payload.updatedRows) ? payload.updatedRows : [];
    var dups = Array.isArray(payload.duplicateRows) ? payload.duplicateRows : [];
    var dirty = Array.isArray(payload.dirtyRows) ? payload.dirtyRows : [];
    var mode = payload.mode || (payload.replace ? "replace" : (updated.length ? "upsert" : "append"));

    if (payload.replace || mode === "replace") {
      state.works = valid.map(function (w) {
        var cp = clone(w);
        delete cp._replaceKey;
        return cp;
      });
    } else {
      var indexByPk = {};
      state.works.forEach(function (w, i) {
        indexByPk[w.platform + "|" + w.workId] = i;
      });

      updated.forEach(function (w) {
        var cp = clone(w);
        var targetKey = cp._replaceKey || (cp.platform + "|" + cp.workId);
        delete cp._replaceKey;
        if (indexByPk[targetKey] !== undefined) {
          state.works[indexByPk[targetKey]] = cp;
        } else {
          indexByPk[cp.platform + "|" + cp.workId] = state.works.length;
          state.works.push(cp);
        }
      });

      valid.forEach(function (w) {
        var cp = clone(w);
        delete cp._replaceKey;
        var k = cp.platform + "|" + cp.workId;
        if (indexByPk[k] === undefined) {
          indexByPk[k] = state.works.length;
          state.works.push(cp);
        }
      });
    }

    state.dirtyRows = dirty.slice();
    state.importStats = {
      totalRows: valid.length + updated.length + dups.length + dirty.length,
      validCount: valid.length,
      updatedCount: updated.length,
      duplicateCount: dups.length,
      dirtyCount: dirty.length
    };

    var batchLabel = payload.fileName || payload.sourceLabel || "本地文件";
    state.importBatches.unshift({
      id: "BAT-" + Date.now().toString(36).toUpperCase(),
      time: formatNow(),
      fileName: batchLabel,
      mode: mode,
      engine: payload.engine || "local-import",
      totalRows: state.importStats.totalRows,
      validCount: valid.length,
      updatedCount: updated.length,
      duplicateCount: dups.length,
      dirtyCount: dirty.length
    });
    if (state.importBatches.length > 20) {
      state.importBatches = state.importBatches.slice(0, 20);
    }

    state.poolMeta.mode = "user";
    userMutatedBeforeHydrate = true;
    var baseLabel = payload.sourceLabel || ("本地数据池：" + batchLabel);
    state.dataSourceLabel = baseLabel.replace(/\s*·\s*\d+\s*条$/, "") + " · " + state.works.length + " 条";
    state.snapshotTime = formatNow();
    emit("works");
    persistPoolToLocalDb();
  }

  function resetToDemo(withDirty) {
    var smp = global.SMW_SAMPLES || { works: [], hotspots: [], demoDirtyRows: [] };
    state.works = clone(smp.works || []);
    state.hotspots = clone(smp.hotspots || []).map(function (h) {
      return Object.assign({ origin: "demo" }, h);
    });
    state.dataSourceLabel = smp.datasetLabel || "脱敏示例 · 36 条";
    state.snapshotTime = smp.snapshotTime || formatNow();
    if (withDirty && global.SMW_Importer) {
      var mapping = global.SMW_Importer.autoMapHeaders(Object.keys((smp.demoDirtyRows && smp.demoDirtyRows[0]) || {})).mapping;
      var res = global.SMW_Importer.normalizeAndValidate(smp.demoDirtyRows || [], mapping, []);
      state.dirtyRows = res.dirtyRows;
      state.importStats = {
        totalRows: state.works.length + res.dirtyRows.length,
        validCount: state.works.length,
        updatedCount: 0,
        duplicateCount: res.duplicateRows.length,
        dirtyCount: res.dirtyRows.length
      };
    } else {
      state.dirtyRows = [];
      state.importStats = {
        totalRows: state.works.length,
        validCount: state.works.length,
        updatedCount: 0,
        duplicateCount: 0,
        dirtyCount: 0
      };
    }
    emit("works");
  }

  function resetPoolToDemo(withDirty) {
    state.importBatches = [];
    state.poolMeta.mode = "demo";
    state.poolMeta.lastSyncAt = null;
    userMutatedBeforeHydrate = true;
    resetToDemo(withDirty);
    if (!persistenceSuppressed && global.SMW_LocalDB && global.SMW_LocalDB.isSupported()) {
      return global.SMW_LocalDB.clearPool().then(function () {
        emit("pool");
        return { ok: true };
      });
    }
    emit("pool");
    return Promise.resolve({ ok: true });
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
        persistPoolToLocalDb();
        return { ok: false, reasons: check };
      }
    }
    var existIdx = state.works.findIndex(function (w) {
      return w.platform === target.platform && w.workId === target.workId;
    });
    if (existIdx >= 0) {
      state.works[existIdx] = target;
    } else {
      state.works.push(target);
    }
    state.dirtyRows.splice(idx, 1);
    state.importStats.validCount = state.works.length;
    state.importStats.dirtyCount = state.dirtyRows.length;
    if (state.poolMeta.mode === "user") {
      state.dataSourceLabel = state.dataSourceLabel.replace(/\s*·\s*\d+\s*条$/, "") + " · " + state.works.length + " 条";
    }
    emit("works");
    persistPoolToLocalDb();
    return { ok: true, work: target };
  }

  function ignoreDirtyRow(rowId) {
    state.dirtyRows = state.dirtyRows.filter(function (r) { return r._rowId !== rowId; });
    state.importStats.dirtyCount = state.dirtyRows.length;
    emit("dirty");
    persistPoolToLocalDb();
  }

  function clearDirtyRows() {
    var removed = state.dirtyRows.length;
    state.dirtyRows = [];
    state.importStats.dirtyCount = 0;
    emit("dirty");
    persistPoolToLocalDb();
    return removed;
  }

  function exportDataPoolJson() {
    return {
      schemaVersion: "2.0",
      exportedAt: formatNow(),
      poolMode: state.poolMeta.mode,
      dataSourceLabel: state.dataSourceLabel,
      snapshotTime: state.snapshotTime,
      works: clone(state.works || []),
      dirtyRows: clone(state.dirtyRows || []),
      importBatches: clone(state.importBatches || []),
      attributions: clone(state.attributions || {}),
      lockedAnchor: state.m5Draft.lockedAnchor ? clone(state.m5Draft.lockedAnchor) : null,
      knowledgeBase: listKnowledgeCards()
    };
  }

  function importDataPoolJson(rawTextOrObj, options) {
    options = options || {};
    var replace = Boolean(options.replace);
    var parsed = null;
    if (typeof rawTextOrObj === "string") {
      var clean = rawTextOrObj.replace(/^\uFEFF/, "").trim();
      if (!clean) return { ok: false, error: "备份文件内容为空" };
      try {
        parsed = JSON.parse(clean);
      } catch (e) {
        return { ok: false, error: "JSON 格式无效，请选择由「整库备份 JSON」导出的文件" };
      }
    } else {
      parsed = rawTextOrObj;
    }
    if (!parsed || !Array.isArray(parsed.works)) {
      return { ok: false, error: "备份 JSON 缺少有效的 works 数组字段" };
    }

    var added = 0;
    var updated = 0;
    if (replace) {
      state.works = clone(parsed.works);
      added = state.works.length;
      state.dirtyRows = Array.isArray(parsed.dirtyRows) ? clone(parsed.dirtyRows) : [];
      state.importBatches = Array.isArray(parsed.importBatches) ? clone(parsed.importBatches).slice(0, 20) : [];
    } else {
      var idxByPk = {};
      state.works.forEach(function (w, i) { idxByPk[w.platform + "|" + w.workId] = i; });
      parsed.works.forEach(function (w) {
        if (!w || typeof w !== "object") return;
        var cp = clone(w);
        var k = cp.platform + "|" + cp.workId;
        if (idxByPk[k] !== undefined) {
          state.works[idxByPk[k]] = cp;
          updated++;
        } else {
          idxByPk[k] = state.works.length;
          state.works.push(cp);
          added++;
        }
      });
      if (Array.isArray(parsed.dirtyRows) && parsed.dirtyRows.length) {
        var existingDirtyIds = {};
        state.dirtyRows.forEach(function (r) { existingDirtyIds[r._rowId] = true; });
        parsed.dirtyRows.forEach(function (r) {
          if (r && r._rowId && !existingDirtyIds[r._rowId]) {
            existingDirtyIds[r._rowId] = true;
            state.dirtyRows.push(clone(r));
          }
        });
      }
      if (Array.isArray(parsed.importBatches) && parsed.importBatches.length) {
        var existingBatIds = {};
        state.importBatches.forEach(function (b) { existingBatIds[b.id] = true; });
        parsed.importBatches.forEach(function (b) {
          if (b && b.id && !existingBatIds[b.id]) {
            existingBatIds[b.id] = true;
            state.importBatches.push(clone(b));
          }
        });
        state.importBatches = state.importBatches.slice(0, 20);
      }
    }

    if (parsed.attributions && typeof parsed.attributions === "object") {
      state.attributions = Object.assign({}, state.attributions, clone(parsed.attributions));
      if (!persistenceSuppressed) {
        try { localStorage.setItem(ATTR_KEY, JSON.stringify(state.attributions)); } catch (e) {}
      }
    }
    if (parsed.lockedAnchor) {
      state.m5Draft.lockedAnchor = clone(parsed.lockedAnchor);
      if (!persistenceSuppressed) {
        try { localStorage.setItem(LOCKED_ANCHOR_KEY, JSON.stringify(state.m5Draft.lockedAnchor)); } catch (e) {}
      }
    }
    if (Array.isArray(parsed.knowledgeBase) && parsed.knowledgeBase.length) {
      importKnowledgeJson({ cards: parsed.knowledgeBase });
    }

    state.poolMeta.mode = "user";
    userMutatedBeforeHydrate = true;
    state.snapshotTime = formatNow();
    state.dataSourceLabel = "本地备份恢复 · " + state.works.length + " 条";
    state.importStats = {
      totalRows: parsed.works.length,
      validCount: added,
      updatedCount: updated,
      duplicateCount: 0,
      dirtyCount: state.dirtyRows.length
    };
    state.importBatches.unshift({
      id: "BAT-RESTORE-" + Date.now().toString(36).toUpperCase(),
      time: formatNow(),
      fileName: replace ? "整库备份（覆盖恢复）" : "整库备份（合并恢复）",
      mode: replace ? "restore-replace" : "restore-merge",
      engine: "pool-json",
      totalRows: parsed.works.length,
      validCount: added,
      updatedCount: updated,
      duplicateCount: 0,
      dirtyCount: state.dirtyRows.length
    });
    if (state.importBatches.length > 20) state.importBatches = state.importBatches.slice(0, 20);

    emit("works");
    persistPoolToLocalDb();
    return {
      ok: true,
      added: added,
      updated: updated,
      dirtyCount: state.dirtyRows.length,
      totalWorks: state.works.length
    };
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

  function normalizeActionItem(item) {
    if (typeof item === "string") {
      var t = item.trim();
      return t ? { text: t, done: false } : null;
    }
    if (item && typeof item === "object") {
      var text = String(item.text || item.action || "").trim();
      if (!text) return null;
      if (item.checkCriteria && String(item.checkCriteria).trim() && text.indexOf("验收：") < 0) {
        text += "（验收：" + String(item.checkCriteria).trim() + "）";
      }
      return { text: text, done: Boolean(item.done) };
    }
    return null;
  }

  function normalizeKnowledgeCard(card) {
    card = card || {};
    var title = String(card.title || "").trim();
    var sourceTitle = String(card.sourceTitle || "").trim();
    var tags = [];
    if (Array.isArray(card.tags)) {
      tags = card.tags.map(function (t) { return String(t || "").trim().replace(/^#/, ""); }).filter(Boolean).slice(0, 10);
    } else if (typeof card.tags === "string" && card.tags.trim()) {
      tags = card.tags.split(/[,，、;；\s]+/).map(function (t) { return t.trim().replace(/^#/, ""); }).filter(Boolean).slice(0, 10);
    }
    var actionItems = Array.isArray(card.actionItems)
      ? card.actionItems.map(normalizeActionItem).filter(Boolean)
      : (typeof card.actionItems === "string" && card.actionItems.trim()
          ? card.actionItems.split(/\r?\n/).map(normalizeActionItem).filter(Boolean)
          : []);
    var origin = (card.origin === "demo" || card.origin === "import" || card.origin === "user")
      ? card.origin
      : "user";
    var savedAt = String(card.savedAt || formatNow());
    return {
      id: String(card.id || ("KB-" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 100))),
      title: title || "未命名知识卡片",
      category: String(card.category || "通用方法论").trim() || "通用方法论",
      principle: String(card.principle || "").trim(),
      framework: String(card.framework || "").trim(),
      pitfall: String(card.pitfall || "").trim(),
      personalNote: String(card.personalNote || "").trim(),
      actionItems: actionItems,
      tags: tags,
      sourceTitle: sourceTitle,
      sourceUrl: String(card.sourceUrl || "").trim(),
      sourceAuthor: String(card.sourceAuthor || "").trim(),
      pinned: Boolean(card.pinned),
      origin: origin,
      savedAt: savedAt,
      updatedAt: String(card.updatedAt || savedAt)
    };
  }

  function sortKnowledgeList(arr) {
    return (arr || []).slice().sort(function (a, b) {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return String(b.savedAt || "").localeCompare(String(a.savedAt || ""));
    });
  }

  function listKnowledgeCards() {
    var normalized = (state.knowledgeBase || []).map(normalizeKnowledgeCard);
    return clone(sortKnowledgeList(normalized));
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
      return { saved: false, duplicate: true, card: clone(normalizeKnowledgeCard(existing)) };
    }
    state.knowledgeBase.unshift(normalized);
    persistKnowledge();
    emit("knowledge");
    return { saved: true, duplicate: false, card: clone(normalized) };
  }

  function updateKnowledgeCard(cardId, patch) {
    if (!cardId || !patch) return { ok: false, card: null };
    var idx = (state.knowledgeBase || []).findIndex(function (c) { return c.id === cardId; });
    if (idx < 0) return { ok: false, card: null };
    var current = normalizeKnowledgeCard(state.knowledgeBase[idx]);
    var merged = Object.assign({}, current, patch, {
      id: current.id,
      origin: patch.origin || current.origin,
      savedAt: current.savedAt,
      updatedAt: formatNow()
    });
    var next = normalizeKnowledgeCard(merged);
    state.knowledgeBase[idx] = next;
    persistKnowledge();
    emit("knowledge");
    return { ok: true, card: clone(next) };
  }

  function toggleKnowledgePin(cardId) {
    var idx = (state.knowledgeBase || []).findIndex(function (c) { return c.id === cardId; });
    if (idx < 0) return { ok: false, pinned: false, card: null };
    var nextPinned = !Boolean(state.knowledgeBase[idx].pinned);
    return updateKnowledgeCard(cardId, { pinned: nextPinned });
  }

  function toggleKnowledgeActionItem(cardId, actionIndex) {
    var idx = (state.knowledgeBase || []).findIndex(function (c) { return c.id === cardId; });
    if (idx < 0) return { ok: false, done: false, card: null };
    var card = normalizeKnowledgeCard(state.knowledgeBase[idx]);
    var ai = Number(actionIndex);
    if (!Array.isArray(card.actionItems) || ai < 0 || ai >= card.actionItems.length) {
      return { ok: false, done: false, card: null };
    }
    card.actionItems[ai].done = !Boolean(card.actionItems[ai].done);
    card.updatedAt = formatNow();
    state.knowledgeBase[idx] = card;
    persistKnowledge();
    emit("knowledge");
    return { ok: true, done: card.actionItems[ai].done, card: clone(card) };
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

  function clearDemoKnowledgeCards() {
    var prevLen = (state.knowledgeBase || []).length;
    state.knowledgeBase = (state.knowledgeBase || []).filter(function (c) {
      return normalizeKnowledgeCard(c).origin !== "demo";
    });
    var removed = prevLen - state.knowledgeBase.length;
    persistKnowledge();
    emit("knowledge");
    return removed;
  }

  function restoreDemoKnowledgeCards() {
    var added = 0;
    var existingIds = {};
    var existingKeys = {};
    (state.knowledgeBase || []).forEach(function (c) {
      existingIds[c.id] = true;
      existingKeys[(String(c.title || "").trim() + "|" + String(c.sourceTitle || "").trim()).toLowerCase()] = true;
    });
    DEMO_KNOWLEDGE_CARDS.slice().reverse().forEach(function (demo) {
      var k = (demo.title + "|" + demo.sourceTitle).toLowerCase();
      if (!existingIds[demo.id] && !existingKeys[k]) {
        state.knowledgeBase.push(clone(demo));
        added++;
      }
    });
    persistKnowledge();
    emit("knowledge");
    return added;
  }

  function exportKnowledgeJson() {
    var cards = listKnowledgeCards();
    return {
      schemaVersion: "1.0",
      exportedAt: formatNow(),
      total: cards.length,
      cards: cards
    };
  }

  function importKnowledgeJson(rawTextOrObj) {
    var parsed = null;
    if (typeof rawTextOrObj === "string") {
      var clean = rawTextOrObj.replace(/^\uFEFF/, "").trim();
      if (!clean) return { added: 0, duplicated: 0, skipped: 0, error: "文件内容为空" };
      try {
        parsed = JSON.parse(clean);
      } catch (e) {
        return { added: 0, duplicated: 0, skipped: 0, error: "JSON 格式无效，请确认文件为知识库备份 JSON" };
      }
    } else {
      parsed = rawTextOrObj;
    }
    var list = Array.isArray(parsed)
      ? parsed
      : (parsed && Array.isArray(parsed.cards) ? parsed.cards : null);
    if (!list) {
      return { added: 0, duplicated: 0, skipped: 0, error: "未找到有效的 cards 数组字段" };
    }
    var added = 0;
    var duplicated = 0;
    var skipped = 0;
    var existingKeys = {};
    (state.knowledgeBase || []).forEach(function (it) {
      existingKeys[(String(it.title || "").trim() + "|" + String(it.sourceTitle || "").trim()).toLowerCase()] = true;
    });
    list.forEach(function (raw) {
      if (!raw || !String(raw.title || "").trim()) {
        skipped++;
        return;
      }
      var norm = normalizeKnowledgeCard(Object.assign({}, raw, {
        id: "KB-IMP-" + (Date.now() + added).toString(36).toUpperCase() + "-" + added,
        origin: "import"
      }));
      var key = (norm.title + "|" + norm.sourceTitle).toLowerCase();
      if (existingKeys[key]) {
        duplicated++;
        return;
      }
      existingKeys[key] = true;
      state.knowledgeBase.unshift(norm);
      added++;
    });
    persistKnowledge();
    emit("knowledge");
    return { added: added, duplicated: duplicated, skipped: skipped };
  }

  function exportKnowledgeMarkdown(cardsOrSingle) {
    var rawList = [];
    if (Array.isArray(cardsOrSingle)) rawList = cardsOrSingle;
    else if (cardsOrSingle && typeof cardsOrSingle === "object") rawList = [cardsOrSingle];
    else rawList = listKnowledgeCards();
    var list = rawList.map(normalizeKnowledgeCard);

    if (!list.length) {
      return "# 个人知识沉淀库\n\n> 当前暂无已保存的知识卡片。\n";
    }
    var originMap = { user: "我的沉淀", demo: "脱敏示例", import: "备份导入" };
    var header = list.length === 1
      ? "# " + (list[0].title || "知识卡片")
      : "# 个人知识沉淀库（共 " + list.length + " 张卡片）";
    var blocks = list.map(function (c, idx) {
      var lines = [];
      if (list.length > 1) lines.push("## " + (idx + 1) + ". " + (c.pinned ? "[置顶] " : "") + (c.title || "未命名卡片"));
      lines.push("- **分类**：" + (c.category || "通用方法论") + "｜**性质**：" + (originMap[c.origin] || "我的沉淀"));
      if (c.sourceTitle || c.sourceAuthor) {
        lines.push("- **来源**：" + (c.sourceTitle || "未注明") + (c.sourceAuthor ? "（" + c.sourceAuthor + "）" : ""));
      }
      if (c.sourceUrl) lines.push("- **原链接**：" + c.sourceUrl);
      if (c.savedAt) lines.push("- **沉淀时间**：" + c.savedAt + (c.updatedAt && c.updatedAt !== c.savedAt ? "（更新于 " + c.updatedAt + "）" : ""));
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
      if (c.personalNote) {
        lines.push((list.length > 1 ? "### " : "## ") + "个人复盘笔记");
        lines.push(c.personalNote);
        lines.push("");
      }
      if (Array.isArray(c.actionItems) && c.actionItems.length) {
        lines.push((list.length > 1 ? "### " : "## ") + "行动清单");
        c.actionItems.forEach(function (act) {
          lines.push("- [" + (act.done ? "x" : " ") + "] " + act.text);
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
    hydrateFromLocalDb: hydrateFromLocalDb,
    setPersistenceSuppressed: setPersistenceSuppressed,
    resetToDemo: resetToDemo,
    resetPoolToDemo: resetPoolToDemo,
    fixDirtyRow: fixDirtyRow,
    ignoreDirtyRow: ignoreDirtyRow,
    clearDirtyRows: clearDirtyRows,
    exportDataPoolJson: exportDataPoolJson,
    importDataPoolJson: importDataPoolJson,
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
    updateKnowledgeCard: updateKnowledgeCard,
    toggleKnowledgePin: toggleKnowledgePin,
    toggleKnowledgeActionItem: toggleKnowledgeActionItem,
    removeKnowledgeCard: removeKnowledgeCard,
    clearDemoKnowledgeCards: clearDemoKnowledgeCards,
    restoreDemoKnowledgeCards: restoreDemoKnowledgeCards,
    exportKnowledgeJson: exportKnowledgeJson,
    importKnowledgeJson: importKnowledgeJson,
    exportKnowledgeMarkdown: exportKnowledgeMarkdown,
    DEMO_KNOWLEDGE_CARDS: DEMO_KNOWLEDGE_CARDS
  };
})(window);
