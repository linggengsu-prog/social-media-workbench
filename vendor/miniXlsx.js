/* ==========================================================================
   零依赖纯原生 CSV & XLSX（OOXML ZIP）解析器（vendor/miniXlsx.js）
   目标：兼容 file:// 与 GitHub Pages 离线解析 .csv 与现代 .xlsx。
   - CSV：支持 UTF-8 BOM 剥离、RFC4180 双引号逗号与换行转义。
   - XLSX：使用纯 JS 解析 ZIP 中央目录，并用浏览器原生 DecompressionStream
     解压 xl/sharedStrings.xml 与首个工作表 xl/worksheets/sheet1.xml。
   - 如用户后续放入完整 SheetJS（window.XLSX），将自动优先委托以兼容老式 .xls。
   ========================================================================== */

(function (global) {
  "use strict";

  /* -------------------- RFC4180 兼容 CSV 解析 -------------------- */
  function parseCsv(text) {
    var clean = String(text || "").replace(/^\uFEFF/, "");
    var rows = [];
    var row = [];
    var cell = "";
    var inQuotes = false;

    for (var i = 0; i < clean.length; i++) {
      var ch = clean[i];
      var next = clean[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(cell.trim());
          cell = "";
        } else if (ch === "\r" && next === "\n") {
          row.push(cell.trim());
          rows.push(row);
          row = [];
          cell = "";
          i++;
        } else if (ch === "\n" || ch === "\r") {
          row.push(cell.trim());
          rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += ch;
        }
      }
    }

    if (cell.length > 0 || row.length > 0) {
      row.push(cell.trim());
      rows.push(row);
    }

    var nonEmpty = rows.filter(function (r) {
      return r.some(function (v) { return String(v || "").trim() !== ""; });
    });

    if (nonEmpty.length === 0) return { headers: [], rows: [] };
    var headers = nonEmpty[0].map(function (h, idx) {
      return String(h || "").trim() || ("列" + (idx + 1));
    });
    var objects = nonEmpty.slice(1).map(function (r) {
      var obj = {};
      headers.forEach(function (h, idx) {
        obj[h] = r[idx] !== undefined ? r[idx] : "";
      });
      return obj;
    });
    return { headers: headers, rows: objects };
  }

  /* -------------------- 纯原生 ZIP 解压与 XLSX XML 解析 -------------------- */
  function readUint16LE(view, offset) {
    return view.getUint16(offset, true);
  }

  function readUint32LE(view, offset) {
    return view.getUint32(offset, true);
  }

  function findEOCD(view) {
    var minOffset = Math.max(0, view.byteLength - 65557);
    for (var i = view.byteLength - 22; i >= minOffset; i--) {
      if (readUint32LE(view, i) === 0x06054b50) {
        return i;
      }
    }
    return -1;
  }

  async function inflateRaw(compressedBytes) {
    if (typeof DecompressionStream !== "function") {
      throw new Error("当前浏览器不支持原生 DecompressionStream，请将 Excel 另存为 .csv 后再导入。");
    }
    var ds = new DecompressionStream("deflate-raw");
    var stream = new Blob([compressedBytes]).stream().pipeThrough(ds);
    var res = new Response(stream);
    var buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  }

  function extractZipEntries(arrayBuffer) {
    var view = new DataView(arrayBuffer);
    var bytes = new Uint8Array(arrayBuffer);
    var eocdOffset = findEOCD(view);
    if (eocdOffset < 0) {
      throw new Error("文件不是有效的 .xlsx（ZIP）格式，请确认文件未损坏。");
    }

    var totalEntries = readUint16LE(view, eocdOffset + 10);
    var cdOffset = readUint32LE(view, eocdOffset + 16);
    var decoder = new TextDecoder("utf-8");
    var entries = {};
    var ptr = cdOffset;

    for (var i = 0; i < totalEntries; i++) {
      if (readUint32LE(view, ptr) !== 0x02014b50) break;
      var method = readUint16LE(view, ptr + 10);
      var compSize = readUint32LE(view, ptr + 20);
      var fileNameLen = readUint16LE(view, ptr + 28);
      var extraLen = readUint16LE(view, ptr + 30);
      var commentLen = readUint16LE(view, ptr + 32);
      var localHeaderOffset = readUint32LE(view, ptr + 42);
      var nameBytes = bytes.slice(ptr + 46, ptr + 46 + fileNameLen);
      var fileName = decoder.decode(nameBytes);

      entries[fileName] = {
        fileName: fileName,
        method: method,
        compSize: compSize,
        localHeaderOffset: localHeaderOffset
      };
      ptr += 46 + fileNameLen + extraLen + commentLen;
    }

    return { entries: entries, bytes: bytes, view: view, decoder: decoder };
  }

  async function readZipEntryText(zip, fileName) {
    var entry = zip.entries[fileName];
    if (!entry) return null;
    var lh = entry.localHeaderOffset;
    if (readUint32LE(zip.view, lh) !== 0x04034b50) {
      throw new Error("读取 XLSX 内部条目失败：" + fileName);
    }
    var nameLen = readUint16LE(zip.view, lh + 26);
    var extraLen = readUint16LE(zip.view, lh + 28);
    var dataStart = lh + 30 + nameLen + extraLen;
    var slice = zip.bytes.slice(dataStart, dataStart + entry.compSize);

    var raw;
    if (entry.method === 0) {
      raw = slice;
    } else if (entry.method === 8) {
      raw = await inflateRaw(slice);
    } else {
      throw new Error("暂不支持的 XLSX 压缩算法（method=" + entry.method + "），请另存为 .csv 导入。");
    }
    return zip.decoder.decode(raw);
  }

  function colLettersToIndex(ref) {
    var m = String(ref || "").match(/^[A-Z]+/i);
    if (!m) return -1;
    var letters = m[0].toUpperCase();
    var idx = 0;
    for (var i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  function parseSharedStrings(xmlText) {
    if (!xmlText) return [];
    var doc = new DOMParser().parseFromString(xmlText, "application/xml");
    var siNodes = doc.getElementsByTagName("si");
    var list = [];
    for (var i = 0; i < siNodes.length; i++) {
      var tNodes = siNodes[i].getElementsByTagName("t");
      var str = "";
      for (var j = 0; j < tNodes.length; j++) {
        str += tNodes[j].textContent || "";
      }
      list.push(str);
    }
    return list;
  }

  function parseSheetXml(xmlText, sharedStrings) {
    var doc = new DOMParser().parseFromString(xmlText, "application/xml");
    var rowNodes = doc.getElementsByTagName("row");
    var matrix = [];
    var maxCol = 0;

    for (var r = 0; r < rowNodes.length; r++) {
      var cNodes = rowNodes[r].getElementsByTagName("c");
      var rowArr = [];
      for (var c = 0; c < cNodes.length; c++) {
        var cell = cNodes[c];
        var ref = cell.getAttribute("r") || "";
        var colIdx = colLettersToIndex(ref);
        if (colIdx < 0) colIdx = rowArr.length;
        if (colIdx + 1 > maxCol) maxCol = colIdx + 1;

        var type = cell.getAttribute("t") || "";
        var val = "";
        if (type === "inlineStr") {
          var tNodes = cell.getElementsByTagName("t");
          for (var k = 0; k < tNodes.length; k++) val += tNodes[k].textContent || "";
        } else {
          var vNode = cell.getElementsByTagName("v")[0];
          var rawVal = vNode ? vNode.textContent : "";
          if (type === "s") {
            var sIdx = parseInt(rawVal, 10);
            val = !isNaN(sIdx) && sharedStrings[sIdx] !== undefined ? sharedStrings[sIdx] : "";
          } else if (type === "b") {
            val = rawVal === "1" ? "TRUE" : "FALSE";
          } else {
            val = rawVal;
          }
        }
        rowArr[colIdx] = String(val || "").trim();
      }
      if (rowArr.some(function (v) { return String(v || "").trim() !== ""; })) {
        matrix.push(rowArr);
      }
    }

    if (matrix.length === 0) return { headers: [], rows: [] };
    var headers = [];
    for (var h = 0; h < maxCol; h++) {
      headers.push(String(matrix[0][h] || "").trim() || ("列" + (h + 1)));
    }
    var rows = matrix.slice(1).map(function (rArr) {
      var obj = {};
      headers.forEach(function (hName, idx) {
        obj[hName] = rArr[idx] !== undefined ? rArr[idx] : "";
      });
      return obj;
    });
    return { headers: headers, rows: rows };
  }

  async function parseXlsxArrayBuffer(arrayBuffer) {
    // 若存在完整版 SheetJS（可选扩展），优先委托
    if (global.XLSX && typeof global.XLSX.read === "function") {
      var wb = global.XLSX.read(arrayBuffer, { type: "array" });
      var firstSheet = wb.SheetNames[0];
      var ws = wb.Sheets[firstSheet];
      var json = global.XLSX.utils.sheet_to_json(ws, { defval: "" });
      var hdrs = json.length ? Object.keys(json[0]) : [];
      return { headers: hdrs, rows: json, engine: "sheetjs" };
    }

    var zip = extractZipEntries(arrayBuffer);
    var sharedText = await readZipEntryText(zip, "xl/sharedStrings.xml");
    var sharedStrings = parseSharedStrings(sharedText);

    // 优先 sheet1.xml，否则找第一个 xl/worksheets/sheet*.xml
    var sheetPath = zip.entries["xl/worksheets/sheet1.xml"]
      ? "xl/worksheets/sheet1.xml"
      : Object.keys(zip.entries).filter(function (k) {
          return /^xl\/worksheets\/sheet\d+\.xml$/i.test(k);
        }).sort()[0];

    if (!sheetPath) {
      throw new Error("未在 .xlsx 文件中找到工作表 XML。");
    }

    var sheetText = await readZipEntryText(zip, sheetPath);
    var parsed = parseSheetXml(sheetText, sharedStrings);
    parsed.engine = "miniXlsx-native";
    return parsed;
  }

  global.SMW_MiniXlsx = {
    parseCsv: parseCsv,
    parseXlsxArrayBuffer: parseXlsxArrayBuffer
  };
})(window);
