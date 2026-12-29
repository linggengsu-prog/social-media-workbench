/* ==========================================================================
   M2 多平台数据导入与清洗体检台（modules/m2-importer.js）
   特性：
   - 哆啦A梦「四次元口袋」拖拽上传区（支持 .xlsx / .csv / .json）
   - 严格防冒泡 + input.value = "" 重置 + buildSeq 异步解析锁
   - 4 格体检摘要 KPI + 19 列 4 分组字段映射确认面板
   - 樱桃小丸子「额头竖黑线冒冷汗」标黄异常隔离表（支持勾选忽略与行内修正入库）
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Rules = global.SMW_RULES;
  var Importer = global.SMW_Importer;
  var Chars = global.SMW_Characters;
  var Modules = global.SMW_Modules;
  var TopicEngine = global.SMW_TopicEngine;

  var pendingImport = null; // { fileName, engine, headers, rawRows, mapping }

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function render(container) {
    if (!container) return;
    var st = Store.getState();
    var stats = st.importStats || { totalRows: 0, validCount: 0, duplicateCount: 0, dirtyCount: 0 };
    var dirtyRows = st.dirtyRows || [];
    var groups = (Rules && Rules.FIELD_GROUPS) || [];
    var coreFields = (Rules && Rules.CORE_FIELDS) || [];

    // 当前映射面板来源：若有刚上传的 pendingImport 用它，否则显示标准 19 列对照状态
    var activeHeaders = pendingImport ? pendingImport.headers : coreFields.map(function (f) { return f.label; });
    var activeMapping = pendingImport ? pendingImport.mapping : (function () {
      var m = {};
      coreFields.forEach(function (f) { m[f.key] = f.label; });
      return m;
    })();
    var mappedCount = Object.keys(activeMapping).filter(function (k) { return Boolean(activeMapping[k]); }).length;

    var mappingGroupsHtml = groups.map(function (g) {
      var gFields = coreFields.filter(function (f) { return f.group === g.id; });
      var itemsHtml = gFields.map(function (f) {
        var curCol = activeMapping[f.key] || "";
        var options = '<option value="">— 未映射 —</option>' + activeHeaders.map(function (h) {
          return '<option value="' + esc(h) + '"' + (curCol === h ? " selected" : "") + '>' + esc(h) + '</option>';
        }).join("");
        return (
          '<div class="field-map-item">' +
          '  <label>' +
          '    <span>' + esc(f.label) + (f.required ? ' <span style="color:var(--c-shinchan-red);">*</span>' : '') + '</span>' +
          '    <span class="tag ' + (curCol ? "tag-mint" : "tag-cream") + '" style="font-size:10px;padding:0 5px;">' + (curCol ? "已配" : "待选") + '</span>' +
          '  </label>' +
          '  <select class="select" data-map-key="' + esc(f.key) + '"' + (pendingImport ? "" : " disabled") + '>' + options + '</select>' +
          '</div>'
        );
      }).join("");
      return (
        '<div class="field-group-box">' +
        '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
        '    <strong>' + esc(g.label) + '（' + g.count + ' 项）</strong>' +
        '    <span style="font-size:11.5px;color:var(--ink-muted);">' + esc(g.note) + '</span>' +
        '  </div>' +
        '  <div class="field-map-grid">' + itemsHtml + '</div>' +
        '</div>'
      );
    }).join("");

    var dirtyTableHtml = dirtyRows.length ? (
      '<div class="comic-card is-data" style="margin-top:18px;border-color:var(--ink);">' +
      '  <div class="card-head">' +
      '    <div class="card-title-group">' +
      Chars.renderAvatar("maruko-sweat", { size: 38 }) +
      '      <div>' +
      '        <h3 class="card-title">异常数据隔离表（' + dirtyRows.length + ' 条待处理）</h3>' +
      '        <div class="card-sub">检测到完播率超界、缺发布日期或 0 播放有互动等脏数据，已暂存隔离未污染看板</div>' +
      '      </div>' +
      '    </div>' +
      '    <span class="tag tag-cream">标黄高亮 · 支持行内修正入库</span>' +
      '  </div>' +
      '  <div class="table-wrap">' +
      '    <table class="data-table">' +
      '      <thead><tr>' +
      '        <th>作品 ID / 账号</th>' +
      '        <th>隔离原因说明</th>' +
      '        <th>发布时间</th>' +
      '        <th>播放量</th>' +
      '        <th>完播率(%)</th>' +
      '        <th>操作</th>' +
      '      </tr></thead>' +
      '      <tbody>' +
      dirtyRows.map(function (r) {
        var n = r.normalized || {};
        return (
          '<tr class="is-dirty" data-dirty-row="' + esc(r._rowId) + '">' +
          '  <td><strong>' + esc(n.workId) + '</strong><div style="font-size:11px;color:var(--ink-soft);">' + esc(n.accountName) + '</div></td>' +
          '  <td><span style="color:#9A3412;font-weight:700;">' + esc((r.reasons || []).join("；")) + '</span></td>' +
          '  <td><input class="input" data-fix="publishedAt" type="text" value="' + esc(n.publishedAt) + '" placeholder="2026-12-28 19:00" style="width:142px;padding:4px 7px;font-size:12px;" /></td>' +
          '  <td><input class="input tabular-nums" data-fix="views" type="number" value="' + (n.views || 0) + '" style="width:88px;padding:4px 7px;font-size:12px;" /></td>' +
          '  <td><input class="input tabular-nums" data-fix="completionRate" type="number" step="0.1" value="' + (n.completionRate || 0) + '" style="width:76px;padding:4px 7px;font-size:12px;" /></td>' +
          '  <td style="white-space:nowrap;">' +
          '    <button type="button" class="btn btn-sm btn-green" data-action-fix="' + esc(r._rowId) + '">修正入库</button>' +
          '    <button type="button" class="btn btn-sm btn-ghost" data-action-ignore="' + esc(r._rowId) + '">忽略</button>' +
          '  </td>' +
          '</tr>'
        );
      }).join("") +
      '      </tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>'
    ) : (
      '<div class="comic-card is-cream" style="margin-top:18px;display:flex;align-items:center;gap:14px;">' +
      Chars.renderAvatar("maruko-flower", { size: 36 }) +
      '  <div><strong>当前无异常隔离数据。</strong><div style="font-size:12px;color:var(--ink-soft);">可点击上方「加载示例（含 3 条脏数据演练）」立刻体验异常检出与行内修正流程。</div></div>' +
      '</div>'
    );

    var pendingBanner = pendingImport ? (
      '<div class="notice-banner is-info">' +
      '  <div style="flex:1;">已解析本地文件 <strong>' + esc(pendingImport.fileName) + '</strong>（共 <strong>' + pendingImport.rawRows.length + '</strong> 行，引擎：<code>' + esc(pendingImport.engine) + '</code>）。确认下方字段映射无误后点击入库：</div>' +
      '  <div class="toolbar-group">' +
      '    <button type="button" id="btnCommitAppend" class="btn btn-sm btn-blue">追加去重入库</button>' +
      '    <button type="button" id="btnCommitReplace" class="btn btn-sm btn-primary">覆盖当前底表</button>' +
      '    <button type="button" id="btnCancelPending" class="btn btn-sm btn-ghost">取消</button>' +
      '  </div>' +
      '</div>'
    ) : "";

    container.innerHTML =
      '<div id="m2Dropzone" class="dropzone">' +
      '  <div class="dropzone-main">' +
      Chars.renderAvatar("doraemon-pocket", { size: 62 }) +
      '    <div>' +
      '      <h2 style="font-size:16.5px;font-weight:800;">哆啦A梦四次元口袋 · 纯本地零上传解析</h2>' +
      '      <div style="font-size:12.5px;color:var(--ink-soft);margin-top:3px;">拖拽或点击选择 <code>.xlsx</code>（纯原生离线解压）、<code>.csv</code>、<code>.json</code>（CLI 标准导出格式）。数据完全不出本机！</div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="toolbar-group">' +
      '    <button type="button" id="btnM2ChooseFile" class="btn btn-blue">选择本地文件</button>' +
      '    <input type="file" id="m2FileInput" accept=".xlsx,.xls,.csv,.json" hidden />' +
      '    <button type="button" id="btnM2LoadDemoDirty" class="btn btn-yellow btn-sm">加载示例（含3条异常演练）</button>' +
      '    <button type="button" id="btnM2TplCsv" class="btn btn-ghost btn-sm">下载模板 CSV</button>' +
      '    <button type="button" id="btnM2TplJson" class="btn btn-ghost btn-sm">模板 JSON</button>' +
      '  </div>' +
      '</div>' +

      pendingBanner +

      '<div class="kpi-strip" style="margin-bottom:18px;">' +
      '  <div class="kpi-strip-item"><div class="kpi-label">总导入/体检条数</div><div class="kpi-value tabular-nums">' + stats.totalRows + '</div><div class="kpi-sub">含有效、重复与隔离</div></div>' +
      '  <div class="kpi-strip-item is-highlight"><div class="kpi-label">有效入库条数</div><div class="kpi-value tabular-nums" style="color:var(--blue-text);">' + (st.works || []).length + '</div><div class="kpi-sub">当前底表可用样本</div></div>' +
      '  <div class="kpi-strip-item"><div class="kpi-label">自动去重拦截</div><div class="kpi-value tabular-nums">' + stats.duplicateCount + '</div><div class="kpi-sub">按平台 + 作品 ID / 标题日期</div></div>' +
      '  <div class="kpi-strip-item" style="' + (dirtyRows.length ? "background:var(--c-warn-bg);" : "") + '"><div class="kpi-label">异常隔离条数</div><div class="kpi-value tabular-nums">' + dirtyRows.length + '</div><div class="kpi-sub">' + (dirtyRows.length ? "请在下表修正或忽略" : "体检状态良好") + '</div></div>' +
      '</div>' +

      '<div class="comic-card is-data">' +
      '  <div class="card-head">' +
      '    <div class="card-title-group">' +
      '      <h3 class="card-title">19 项核心字段映射确认面板</h3>' +
      '      <span class="tag tag-mint">已识别 ' + mappedCount + ' / ' + coreFields.length + ' 列</span>' +
      '    </div>' +
      '    <span class="card-sub">' + (pendingImport ? "可在下拉框中 1 秒手动修正对应列" : "上传文件后自动解锁手动下拉重映射") + '</span>' +
      '  </div>' +
      '  <div style="display:flex;flex-direction:column;gap:12px;">' + mappingGroupsHtml + '</div>' +
      '</div>' +

      dirtyTableHtml;

    // 交互四件套：防冒泡 + 每次 change 清空 value + buildSeq 异步锁
    var fileInput = container.querySelector("#m2FileInput");
    var dropzone = container.querySelector("#m2Dropzone");

    fileInput.addEventListener("click", function (e) { e.stopPropagation(); });
    container.querySelector("#btnM2ChooseFile").addEventListener("click", function (e) {
      e.stopPropagation();
      fileInput.click();
    });

    async function handleFileObject(file) {
      if (!file) return;
      var seq = Store.nextSeq();
      try {
        var parsed = await Importer.parseFile(file);
        if (seq !== Store.getState().buildSeq) return;
        var mapRes = Importer.autoMapHeaders(parsed.headers);
        pendingImport = {
          fileName: parsed.fileName,
          engine: parsed.engine,
          headers: parsed.headers,
          rawRows: parsed.rows,
          mapping: mapRes.mapping
        };
        global.SMW_APP.toast("已解析 " + parsed.fileName + "（识别 " + mapRes.mappedCount + "/19 列），请确认入库", "ok");
        render(container);
      } catch (err) {
        if (seq !== Store.getState().buildSeq) return;
        global.SMW_APP.toast("解析失败：" + (err && err.message ? err.message : String(err)), "err");
      }
    }

    fileInput.addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = "";
      handleFileObject(file);
    });

    dropzone.addEventListener("dragover", function (e) {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", function () {
      dropzone.classList.remove("is-dragover");
    });
    dropzone.addEventListener("drop", function (e) {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleFileObject(f);
    });

    container.querySelector("#btnM2LoadDemoDirty").addEventListener("click", function () {
      pendingImport = null;
      Store.resetToDemo(true);
      global.SMW_APP.toast("已加载 36 条脱敏样本 + 3 条异常脏数据演练行", "warn");
      render(container);
    });

    container.querySelector("#btnM2TplCsv").addEventListener("click", function () {
      TopicEngine.triggerDownload("社媒数据导入标准模板.csv", Importer.buildTemplateCsv(), "text/csv;charset=utf-8");
      global.SMW_APP.toast("已下载带 UTF-8 BOM 的 CSV 标准模板", "ok");
    });

    container.querySelector("#btnM2TplJson").addEventListener("click", function () {
      TopicEngine.triggerDownload("社媒数据导入标准模板.json", Importer.buildTemplateJson(), "application/json;charset=utf-8");
      global.SMW_APP.toast("已下载 JSON 标准模板", "ok");
    });

    if (pendingImport) {
      container.querySelectorAll("[data-map-key]").forEach(function (sel) {
        sel.addEventListener("change", function () {
          pendingImport.mapping[sel.getAttribute("data-map-key")] = sel.value;
          render(container);
        });
      });

      function doCommit(replace) {
        var existing = replace ? [] : Store.getState().works;
        var res = Importer.normalizeAndValidate(pendingImport.rawRows, pendingImport.mapping, existing);
        Store.commitImportedWorks({
          validRows: res.validRows,
          duplicateRows: res.duplicateRows,
          dirtyRows: res.dirtyRows,
          sourceLabel: "已导入：" + pendingImport.fileName,
          replace: replace
        });
        pendingImport = null;
        global.SMW_APP.toast(
          "入库完成：有效 " + res.validRows.length + " 条，去重 " + res.duplicateRows.length + " 条，隔离 " + res.dirtyRows.length + " 条",
          res.dirtyRows.length ? "warn" : "ok"
        );
        render(container);
      }

      container.querySelector("#btnCommitAppend").addEventListener("click", function () { doCommit(false); });
      container.querySelector("#btnCommitReplace").addEventListener("click", function () { doCommit(true); });
      container.querySelector("#btnCancelPending").addEventListener("click", function () {
        pendingImport = null;
        render(container);
      });
    }

    container.querySelectorAll("[data-action-fix]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var rowId = btn.getAttribute("data-action-fix");
        var tr = container.querySelector('[data-dirty-row="' + rowId + '"]');
        var patch = {
          publishedAt: tr.querySelector('[data-fix="publishedAt"]').value.trim(),
          views: Number(tr.querySelector('[data-fix="views"]').value) || 0,
          completionRate: Number(tr.querySelector('[data-fix="completionRate"]').value) || 0
        };
        var out = Store.fixDirtyRow(rowId, patch);
        if (out.ok) {
          global.SMW_APP.toast("已修正并重新入库：" + out.work.workId, "ok");
        } else {
          global.SMW_APP.toast("仍存在异常：" + out.reasons.join("；"), "err");
        }
        render(container);
      });
    });

    container.querySelectorAll("[data-action-ignore]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        Store.ignoreDirtyRow(btn.getAttribute("data-action-ignore"));
        global.SMW_APP.toast("已忽略该异常行", "ok");
        render(container);
      });
    });
  }

  Modules.register({
    id: "m2",
    viewId: "view-m2",
    topbarTitle: "数据导入体检",
    topbarSubtitle: "M2 · 纯本地零上传解析 · 19 列字段映射与异常隔离",
    onEnter: render
  });

  Store.subscribe(function (_, reason) {
    if (Modules.getActiveId() === "m2" && (reason === "works" || reason === "dirty")) {
      render(document.getElementById("view-m2"));
    }
  });
})(window);
