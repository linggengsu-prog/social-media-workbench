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
    if (/亿$/.test(s)) {
      mult = 100000000;
      s = s.slice(0, -1);
    } else if (/[wW万]$/.test(s)) {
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
    var cnMatch = s.match(/^(?:(\d+(?:\.\d+)?)\s*(?:小时|时|h|H))?\s*(?:(\d+(?:\.\d+)?)\s*(?:分钟|分|m|M))?\s*(?:(\d+(?:\.\d+)?)\s*(?:秒钟|秒|s|S)?)?$/);
    if (cnMatch && (/[小时分秒hHmMsS]/.test(s)) && (cnMatch[1] || cnMatch[2] || cnMatch[3])) {
      var hrs = cnMatch[1] ? parseFloat(cnMatch[1]) : 0;
      var mins = cnMatch[2] ? parseFloat(cnMatch[2]) : 0;
      var secs = cnMatch[3] ? parseFloat(cnMatch[3]) : 0;
      var total = hrs * 3600 + mins * 60 + secs;
      if (isFinite(total)) return Math.round(total);
    }
    var n = parseFloat(s.replace(/[秒sS]/g, ""));
    return isFinite(n) ? Math.round(n) : 0;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatParts(y, m, d, hh, mm) {
    var yi = Number(y);
    var mi = Number(m);
    var di = Number(d);
    var hi = hh !== undefined && hh !== "" ? Number(hh) : 12;
    var min = mm !== undefined && mm !== "" ? Number(mm) : 0;
    if (!isFinite(yi) || !isFinite(mi) || !isFinite(di)) return "";
    if (mi < 1 || mi > 12 || di < 1 || di > 31) return "";
    if (!isFinite(hi) || hi < 0 || hi > 23) hi = 12;
    if (!isFinite(min) || min < 0 || min > 59) min = 0;
    var check = new Date(Date.UTC(yi, mi - 1, di));
    if (check.getUTCFullYear() !== yi || check.getUTCMonth() !== mi - 1 || check.getUTCDate() !== di) {
      return "";
    }
    return yi + "-" + pad2(mi) + "-" + pad2(di) + " " + pad2(hi) + ":" + pad2(min);
  }

  function formatTimestampMs(ms) {
    var dt = new Date(ms);
    if (isNaN(dt.getTime())) return "";
    return formatParts(
      dt.getFullYear(),
      dt.getMonth() + 1,
      dt.getDate(),
      dt.getHours(),
      dt.getMinutes()
    );
  }

  function normalizeDate(val) {
    if (val === null || val === undefined || val === "") return "";
    // 数字：Unix 时间戳（10/13 位）或 Excel 序列号日期
    if (typeof val === "number" && isFinite(val)) {
      if (val >= 1e12 && val <= 4e12) return formatTimestampMs(val);
      if (val >= 1e9 && val < 4e9) return formatTimestampMs(val * 1000);
      if (val > 20000 && val < 80000) {
        var epoch = new Date(Date.UTC(1899, 11, 30));
        var dt = new Date(epoch.getTime() + val * 86400000);
        return dt.toISOString().slice(0, 16).replace("T", " ");
      }
      return "";
    }
    var s = String(val).trim();
    if (!s) return "";

    // 纯数字字符串：10/13 位时间戳或 Excel 序列号
    if (/^\d{13}$/.test(s)) {
      return formatTimestampMs(parseFloat(s));
    }
    if (/^\d{10}$/.test(s)) {
      return formatTimestampMs(parseFloat(s) * 1000);
    }
    if (/^\d{5}(\.\d+)?$/.test(s)) {
      var serial = parseFloat(s);
      if (serial > 20000 && serial < 80000) {
        var ep = new Date(Date.UTC(1899, 11, 30));
        return new Date(ep.getTime() + serial * 86400000).toISOString().slice(0, 16).replace("T", " ");
      }
    }

    // 中文日期：2026年1月5日 9:5 / 2026年12月28日
    var cn = s.match(/^(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s+(\d{1,2})(?::|时|点)(\d{1,2})?)?/);
    if (cn) {
      return formatParts(cn[1], cn[2], cn[3], cn[4], cn[5]);
    }

    // 常规分隔：2026-1-5 / 2026/12/8 19:30 / 2026.1.5 9:05 / ISO
    var sep = s.replace(/[\/\.]/g, "-").replace("T", " ");
    var dm = sep.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?/);
    if (dm) {
      return formatParts(dm[1], dm[2], dm[3], dm[4], dm[5]);
    }

    var parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return formatTimestampMs(parsed.getTime());
    }
    return "";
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
  function normalizeAndValidate(rawRows, mapping, existingWorks, options) {
    options = options || {};
    var duplicateMode = options.duplicateMode === "upsert" ? "upsert" : "skip";

    var seenById = {};
    var seenByContent = {};
    (existingWorks || []).forEach(function (w) {
      if (!w) return;
      var idKey = w.platform + "|" + w.workId;
      seenById[idKey] = w;
      var contentKey = w.platform + "|" + w.accountName + "|" + w.title + "|" + String(w.publishedAt || "").slice(0, 10);
      seenByContent[contentKey] = w;
    });

    var validRows = [];
    var updatedRows = [];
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
      var matched = seenById[idKey] || seenByContent[contentKey];
      if (matched) {
        if (duplicateMode === "upsert") {
          var merged = Object.assign({}, matched, normalized);
          if ((!normalized.tags || !normalized.tags.length) && Array.isArray(matched.tags) && matched.tags.length) {
            merged.tags = matched.tags.slice();
          }
          if ((!normalized.niche || normalized.niche === "综合") && matched.niche && matched.niche !== "综合") {
            merged.niche = matched.niche;
          }
          merged.workId = matched.workId;
          merged.platform = matched.platform;
          var replaceKey = matched.platform + "|" + matched.workId;
          merged._replaceKey = replaceKey;
          seenById[replaceKey] = merged;
          seenById[idKey] = merged;
          seenByContent[contentKey] = merged;
          updatedRows.push(merged);
          return;
        }
        duplicateRows.push({
          rowIndex: idx + 1,
          workId: normalized.workId,
          title: normalized.title,
          platform: normalized.platform
        });
        return;
      }

      seenById[idKey] = normalized;
      seenByContent[contentKey] = normalized;
      validRows.push(normalized);
    });

    return {
      validRows: validRows,
      updatedRows: updatedRows,
      duplicateRows: duplicateRows,
      dirtyRows: dirtyRows,
      summary: {
        totalRows: (rawRows || []).length,
        validCount: validRows.length,
        updatedCount: updatedRows.length,
        duplicateCount: duplicateRows.length,
        dirtyCount: dirtyRows.length
      }
    };
  }

  /* -------------------- CSV 编码自动识别（UTF-8 → GB18030 回退） -------------------- */
  function decodeCsvBuffer(arrayBuffer) {
    if (!arrayBuffer) return "";
    var bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
    if (typeof TextDecoder === "function") {
      try {
        return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch (eUtf8) {
        try {
          return new TextDecoder("gb18030").decode(bytes);
        } catch (eGb) {
          return new TextDecoder("utf-8").decode(bytes);
        }
      }
    }
    var fallback = "";
    for (var i = 0; i < bytes.length; i++) fallback += String.fromCharCode(bytes[i]);
    return fallback;
  }

  /* -------------------- 统一本地文件解析入口 -------------------- */
  async function parseFile(file) {
    if (!file) throw new Error("未选择任何文件。");
    var name = String(file.name || "");
    var ext = name.slice(name.lastIndexOf(".")).toLowerCase();

    if (ext === ".json") {
      var jsonText = await file.text();
      var parsed = JSON.parse(jsonText.replace(/^\uFEFF/, ""));
      var arr = Array.isArray(parsed)
        ? parsed
        : (Array.isArray(parsed && parsed.works) ? parsed.works
          : (Array.isArray(parsed && parsed.data) ? parsed.data
            : (Array.isArray(parsed && parsed.records) ? parsed.records
              : (Array.isArray(parsed && parsed.items) ? parsed.items
                : (parsed && parsed.pool && Array.isArray(parsed.pool.works) ? parsed.pool.works : [])))));
      if (!arr.length) throw new Error("JSON 文件中未找到作品数组（兼容数组或 works / data / records / items 字段）。");
      var headers = Object.keys(arr[0] || {});
      return { headers: headers, rows: arr, fileName: name, engine: "native-json" };
    }

    if (ext === ".csv") {
      var csvText = "";
      if (typeof file.arrayBuffer === "function") {
        var csvBuf = await file.arrayBuffer();
        csvText = decodeCsvBuffer(csvBuf);
      } else {
        csvText = await file.text();
      }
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

  function csvCell(val) {
    var s = Array.isArray(val) ? val.join(" ") : String(val === undefined || val === null ? "" : val);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  /* -------------------- 导出异常隔离行 CSV（带 UTF-8 BOM） -------------------- */
  function exportDirtyRowsCsv(dirtyRows) {
    var core = rules().CORE_FIELDS || [];
    var header = core.map(function (f) { return f.label; }).concat(["隔离原因"]).map(csvCell).join(",");
    var lines = (dirtyRows || []).map(function (r) {
      var n = (r && r.normalized) || {};
      var cols = core.map(function (f) { return csvCell(n[f.key]); });
      cols.push(csvCell((r && r.reasons ? r.reasons.join("；") : "")));
      return cols.join(",");
    });
    return "\uFEFF" + header + "\r\n" + lines.join("\r\n") + (lines.length ? "\r\n" : "");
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
    parseNumber: parseNumber,
    parsePercent: parsePercent,
    parseDuration: parseDuration,
    normalizeDate: normalizeDate,
    decodeCsvBuffer: decodeCsvBuffer,
    parseFile: parseFile,
    exportDirtyRowsCsv: exportDirtyRowsCsv,
    buildTemplateCsv: buildTemplateCsv,
    buildTemplateJson: buildTemplateJson
  };
})(window);
