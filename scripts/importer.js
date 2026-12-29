/* ==========================================================================
   M2 数据导入、19 列自动映射、去重与异常隔离引擎（scripts/importer.js）
   纯确定性函数，零上传，所有口径直接引用 window.SMW_RULES。
   ========================================================================== */

(function (global) {
  "use strict";

  function rules() {
    return global.SMW_RULES || { CORE_FIELDS: [], PLATFORM_ALIASES: {}, VALIDATION_RULES: {} };
  }

  function cleanHeader(h) {
    return String(h || "").replace(/^\uFEFF/, "").trim().toLowerCase().replace(/[\s（）()_:\-]/g, "");
  }

  /* -------------------- 自动映射 19 项核心列 -------------------- */
  function autoMapHeaders(headers) {
    var coreFields = rules().CORE_FIELDS || [];
    var mapping = {}; // fieldKey -> headerName
    var usedHeaders = {};

    coreFields.forEach(function (field) {
      var aliasNorms = [cleanHeader(field.key), cleanHeader(field.label)].concat(
        (field.aliases || []).map(cleanHeader)
      );
      var hit = null;
      for (var i = 0; i < headers.length; i++) {
        var h = headers[i];
        if (usedHeaders[h]) continue;
        var hNorm = cleanHeader(h);
        if (aliasNorms.indexOf(hNorm) >= 0) {
          hit = h;
          break;
        }
      }
      if (!hit) {
        for (var j = 0; j < headers.length; j++) {
          var h2 = headers[j];
          if (usedHeaders[h2]) continue;
          var hNorm2 = cleanHeader(h2);
          if (aliasNorms.some(function (a) { return a.length >= 2 && (hNorm2.indexOf(a) >= 0 || a.indexOf(hNorm2) >= 0); })) {
            hit = h2;
            break;
          }
        }
      }
      if (hit) {
        mapping[field.key] = hit;
        usedHeaders[hit] = true;
      } else {
        mapping[field.key] = "";
      }
    });

    var unmappedHeaders = headers.filter(function (h) { return !usedHeaders[h]; });
    var mappedCount = Object.keys(mapping).filter(function (k) { return Boolean(mapping[k]); }).length;

    return {
      mapping: mapping,
      unmappedHeaders: unmappedHeaders,
      mappedCount: mappedCount,
      totalFields: coreFields.length
    };
  }

  /* -------------------- 数值/百分比/时长/日期标准化 -------------------- */
  function parseNumber(val) {
    if (val === null || val === undefined || val === "") return 0;
    if (typeof val === "number") return isFinite(val) ? val : 0;
    var s = String(val).trim().replace(/,/g, "").replace(/\s+/g, "");
    if (!s) return 0;
    var mult = 1;
    if (/[wW万]$/.test(s)) {
      mult = 10000;
      s = s.slice(0, -1);
    } else if (/[kK千]$/.test(s)) {
      mult = 1000;
      s = s.slice(0, -1);
    }
    var n = parseFloat(s);
    return isFinite(n) ? n * mult : 0;
  }

  function parsePercent(val) {
    if (val === null || val === undefined || val === "") return 0;
    if (typeof val === "number") {
      // Excel 小数百分比（如 0.42）转为 42%
      return val > 0 && val <= 1 ? Number((val * 100).toFixed(2)) : Number(val.toFixed(2));
    }
    var s = String(val).trim();
    var hasPct = s.indexOf("%") >= 0;
    var n = parseFloat(s.replace(/%/g, ""));
    if (!isFinite(n)) return 0;
    if (!hasPct && n > 0 && n <= 1) return Number((n * 100).toFixed(2));
    return Number(n.toFixed(2));
  }

  function parseDuration(val) {
    if (val === null || val === undefined || val === "") return 0;
    if (typeof val === "number") return Math.round(val);
    var s = String(val).trim();
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) {
      var parts = s.split(":").map(Number);
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    var n = parseFloat(s.replace(/[秒sS]/g, ""));
    return isFinite(n) ? Math.round(n) : 0;
  }

  function normalizeDate(val) {
    if (val === null || val === undefined || val === "") return "";
    // Excel 序列号日期转换
    if (typeof val === "number" && val > 20000 && val < 80000) {
      var epoch = new Date(Date.UTC(1899, 11, 30));
      var dt = new Date(epoch.getTime() + val * 86400000);
      return dt.toISOString().slice(0, 16).replace("T", " ");
    }
    var s = String(val).trim().replace(/\//g, "-");
    if (!s) return "";
    if (/^\d{5}(\.\d+)?$/.test(s)) {
      var serial = parseFloat(s);
      if (serial > 20000 && serial < 80000) {
        var ep = new Date(Date.UTC(1899, 11, 30));
        return new Date(ep.getTime() + serial * 86400000).toISOString().slice(0, 16).replace("T", " ");
      }
    }
    var parsed = new Date(s.replace(" ", "T"));
    if (isNaN(parsed.getTime())) {
      var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (!m) return "";
      return m[1] + "-" + String(m[2]).padStart(2, "0") + "-" + String(m[3]).padStart(2, "0") + " 12:00";
    }
    return s.length <= 10 ? s + " 12:00" : s.slice(0, 16);
  }

  function normalizeTags(val) {
    if (Array.isArray(val)) return val.map(function (t) { return String(t).trim(); }).filter(Boolean);
    var s = String(val || "").trim();
    if (!s) return [];
    return s.split(/[,，、;；#\s]+/).map(function (t) { return t.trim(); }).filter(Boolean);
  }

  function normalizePlatform(val) {
    var s = String(val || "").trim().toLowerCase();
    var aliases = rules().PLATFORM_ALIASES || {};
    var keys = Object.keys(aliases);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i] === s) return keys[i];
      if ((aliases[keys[i]] || []).some(function (a) { return a.toLowerCase() === s; })) return keys[i];
    }
    return "douyin";
  }

  /* -------------------- 脏数据体检规则（单一事实源） -------------------- */
  function validateWork(work) {
    var vr = rules().VALIDATION_RULES || {};
    var reasons = [];

    if (!work.publishedAt || !/^\d{4}-\d{2}-\d{2}/.test(work.publishedAt)) {
      reasons.push("缺发布日期或日期格式无效");
    }
    if (!work.title || String(work.title).trim() === "") {
      reasons.push("作品标题为空");
    }
    if (work.completionRate > (vr.completionMax !== undefined ? vr.completionMax : 100) || work.completionRate < (vr.completionMin || 0)) {
      reasons.push("完播率异常（" + work.completionRate + "%，应位于 0%–100%）");
    }
    if (work.retention3s > (vr.retentionMax !== undefined ? vr.retentionMax : 100) || work.retention3s < (vr.retentionMin || 0)) {
      reasons.push("3秒留存异常（" + work.retention3s + "%，应位于 0%–100%）");
    }
    var totalInteract = (work.likes || 0) + (work.comments || 0) + (work.collects || 0) + (work.shares || 0);
    if ((work.views || 0) <= 0 && totalInteract > 0) {
      reasons.push("0 播放量却存在互动（互动合计 " + totalInteract + "）");
    }
    if (work.durationSec < 0 || work.durationSec > (vr.maxReasonableDurationSec || 3600)) {
      reasons.push("作品时长异常（" + work.durationSec + " 秒）");
    }
    return reasons;
  }

  /* -------------------- 标准化、去重与异常隔离 -------------------- */
  function normalizeAndValidate(rawRows, mapping, existingWorks) {
    var seenKeys = {};
    (existingWorks || []).forEach(function (w) {
      seenKeys[w.platform + "|" + w.workId] = true;
      seenKeys[w.platform + "|" + w.accountName + "|" + w.title + "|" + String(w.publishedAt || "").slice(0, 10)] = true;
    });

    var validRows = [];
    var duplicateRows = [];
    var dirtyRows = [];

    (rawRows || []).forEach(function (raw, idx) {
      function pick(fieldKey) {
        var col = mapping && mapping[fieldKey];
        if (col && raw[col] !== undefined) return raw[col];
        if (raw[fieldKey] !== undefined) return raw[fieldKey];
        return "";
      }

      var pf = normalizePlatform(pick("platform"));
      var workId = String(pick("workId") || ("IMP-" + (idx + 1))).trim();
      var accountName = String(pick("accountName") || "@未命名账号").trim();
      if (accountName && accountName.charAt(0) !== "@") accountName = "@" + accountName;

      var normalized = {
        platform: pf,
        accountName: accountName,
        workId: workId,
        title: String(pick("title") || "").trim(),
        publishedAt: normalizeDate(pick("publishedAt")),
        durationSec: parseDuration(pick("durationSec")),
        tags: normalizeTags(pick("tags")),
        views: Math.round(parseNumber(pick("views"))),
        completionRate: parsePercent(pick("completionRate")),
        retention3s: parsePercent(pick("retention3s")),
        avgWatchSec: Number(parseDuration(pick("avgWatchSec")).toFixed(1)),
        likes: Math.round(parseNumber(pick("likes"))),
        comments: Math.round(parseNumber(pick("comments"))),
        collects: Math.round(parseNumber(pick("collects"))),
        shares: Math.round(parseNumber(pick("shares"))),
        followerGain: Math.round(parseNumber(pick("followerGain"))),
        fansTotal: Math.round(parseNumber(pick("fansTotal"))),
        totalWorks: Math.round(parseNumber(pick("totalWorks"))),
        niche: String(pick("niche") || "综合").trim()
      };

      // 先查脏数据，再查重（保证异常演练行总能被精准隔离检出）
      var reasons = validateWork(normalized);
      if (reasons.length > 0) {
        dirtyRows.push({
          _rowId: "dirty-" + idx + "-" + workId,
          rowIndex: idx + 1,
          normalized: normalized,
          reasons: reasons,
          raw: raw
        });
        return;
      }

      var idKey = normalized.platform + "|" + normalized.workId;
      var contentKey = normalized.platform + "|" + normalized.accountName + "|" + normalized.title + "|" + String(normalized.publishedAt || "").slice(0, 10);
      if (seenKeys[idKey] || seenKeys[contentKey]) {
        duplicateRows.push({
          rowIndex: idx + 1,
          workId: normalized.workId,
          title: normalized.title,
          platform: normalized.platform
        });
        return;
      }

      seenKeys[idKey] = true;
      seenKeys[contentKey] = true;
      validRows.push(normalized);
    });

    return {
      validRows: validRows,
      duplicateRows: duplicateRows,
      dirtyRows: dirtyRows,
      summary: {
        totalRows: (rawRows || []).length,
        validCount: validRows.length,
        duplicateCount: duplicateRows.length,
        dirtyCount: dirtyRows.length
      }
    };
  }

  /* -------------------- 统一本地文件解析入口 -------------------- */
  async function parseFile(file) {
    if (!file) throw new Error("未选择任何文件。");
    var name = String(file.name || "");
    var ext = name.slice(name.lastIndexOf(".")).toLowerCase();

    if (ext === ".json") {
      var jsonText = await file.text();
      var parsed = JSON.parse(jsonText.replace(/^\uFEFF/, ""));
      var arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.works) ? parsed.works : (Array.isArray(parsed.data) ? parsed.data : []));
      if (!arr.length) throw new Error("JSON 文件中未找到作品数组（请检查是否为数组或含 works 字段）。");
      var headers = Object.keys(arr[0] || {});
      return { headers: headers, rows: arr, fileName: name, engine: "native-json" };
    }

    if (ext === ".csv") {
      var csvText = await file.text();
      var resCsv = global.SMW_MiniXlsx.parseCsv(csvText);
      return { headers: resCsv.headers, rows: resCsv.rows, fileName: name, engine: "native-csv" };
    }

    if (ext === ".xlsx") {
      var buf = await file.arrayBuffer();
      var resXlsx = await global.SMW_MiniXlsx.parseXlsxArrayBuffer(buf);
      return { headers: resXlsx.headers, rows: resXlsx.rows, fileName: name, engine: resXlsx.engine };
    }

    if (ext === ".xls") {
      if (global.XLSX && typeof global.XLSX.read === "function") {
        var xlsBuf = await file.arrayBuffer();
        var resXls = await global.SMW_MiniXlsx.parseXlsxArrayBuffer(xlsBuf);
        return { headers: resXls.headers, rows: resXls.rows, fileName: name, engine: "sheetjs" };
      }
      throw new Error("当前离线精简引擎原生支持 .xlsx / .csv / .json；老式二进制 .xls 请另存为 .xlsx 或 .csv 后导入。");
    }

    throw new Error("不支持的文件格式：" + ext + "。请上传 .xlsx / .csv / .json 文件。");
  }

  /* -------------------- 标准模板导出（带 UTF-8 BOM） -------------------- */
  function buildTemplateCsv() {
    var core = rules().CORE_FIELDS || [];
    var header = core.map(function (f) { return f.label; }).join(",");
    var demoRow = [
      "抖音", "@示例账号", "DY-DEMO-001", "示例标题：三步把周报讲清楚", "2026-12-29 19:30",
      "40", "职场提效 干货清单", "52000", "38.5%", "71.2%", "24",
      "2150", "240", "1680", "310", "520", "38000", "64", "职场效率"
    ].join(",");
    return "\uFEFF" + header + "\r\n" + demoRow + "\r\n";
  }

  function buildTemplateJson() {
    return JSON.stringify([
      {
        platform: "douyin",
        accountName: "@示例账号",
        workId: "DY-DEMO-001",
        title: "示例标题：三步把周报讲清楚",
        publishedAt: "2026-12-29 19:30",
        durationSec: 40,
        tags: ["职场提效", "干货清单"],
        views: 52000,
        completionRate: 38.5,
        retention3s: 71.2,
        avgWatchSec: 24,
        likes: 2150,
        comments: 240,
        collects: 1680,
        shares: 310,
        followerGain: 520,
        fansTotal: 38000,
        totalWorks: 64,
        niche: "职场效率"
      }
    ], null, 2);
  }

  global.SMW_Importer = {
    autoMapHeaders: autoMapHeaders,
    normalizeAndValidate: normalizeAndValidate,
    validateWork: validateWork,
    parseFile: parseFile,
    buildTemplateCsv: buildTemplateCsv,
    buildTemplateJson: buildTemplateJson
  };
})(window);
