/* ==========================================================================
   M2 多平台数据导入与本地数据池体检台（modules/m2-importer.js）
   阶段 3 精修版特性：
   - v3.0 日系卡通手账风头卡 + 哆啦A梦透明贴纸 + 本地 IndexedDB 数据池状态条
   - 整库 JSON 备份导出 / 合并恢复 / 清空重置脱敏示例（含独立隐藏 file input）
   - 哆啦A梦「四次元口袋」拖拽上传区（支持 .xlsx / .csv(UTF-8+GB18030) / .json）
   - 严格交互四件套：全局 [hidden] + 防冒泡 stopPropagation + value="" 重置 + buildSeq 异步锁
   - 待入库前 5 行标准化预览 + 默认「增量入库（追加+同作品刷新指标）」主按钮
   - 19 列字段映射面板：未上传时默认折叠为 4 分组摘要条，上传后自动展开并高亮必填缺失列
   - 异常隔离表覆盖全部 6 类行内修正 + 一键导出异常 CSV（BOM） + 一键忽略全部
   - 底部「底表作品速览（不失焦搜索 + 点击开抽屉）& 导入批次历史」双标签卡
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
  var mappingExpanded = false;
  var activeSubTab = "works"; // "works" | "batches"
  var worksPlatformFilter = "all";
  var worksSearchQuery = "";
  var worksShowAll = false;

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function platformLabel(pfId) {
    var list = (Rules && Rules.PLATFORMS) || [];
    var hit = list.find(function (p) { return p.id === pfId; });
    return hit ? hit.label : (pfId || "抖音");
  }

  function modeLabel(mode) {
    var map = {
      upsert: "增量刷新入库",
      append: "仅追加跳过重复",
      replace: "覆盖当前底表",
      "restore-merge": "备份合并恢复",
      "restore-replace": "备份覆盖恢复"
    };
    return map[mode] || mode || "本地导入";
  }

  function countByPlatform(works) {
    var counts = { douyin: 0, xiaohongshu: 0, bilibili: 0, weibo: 0 };
    (works || []).forEach(function (w) {
      if (counts[w.platform] !== undefined) counts[w.platform] += 1;
    });
    return counts;
  }

  function getFilteredPoolWorks() {
    var st = Store.getState();
    var all = st.works || [];
    var q = String(worksSearchQuery || "").trim().toLowerCase();
    return all.filter(function (w) {
      if (worksPlatformFilter !== "all" && w.platform !== worksPlatformFilter) return false;
      if (!q) return true;
      var hay = [w.workId, w.title, w.accountName, w.niche, (w.tags || []).join(" ")].join(" ").toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function renderWorksTableRowsHtml() {
    var filtered = getFilteredPoolWorks();
    var displayList = worksShowAll ? filtered : filtered.slice(0, 20);
    if (!displayList.length) {
      return (
        '<tr><td colspan="7" style="text-align:center;color:var(--ink-3);padding:24px;">' +
        '暂无匹配作品记录，试试清空筛选条件或导入新数据。' +
        '</td></tr>'
      );
    }
    return displayList.map(function (w) {
      return (
        '<tr class="is-clickable" data-open-work-id="' + esc(w.workId) + '">' +
        '  <td><span class="tag tag-blue">' + esc(platformLabel(w.platform)) + '</span></td>' +
        '  <td style="white-space:nowrap;"><strong>' + esc(w.accountName) + '</strong><div style="font-size:11px;color:var(--ink-3);">' + esc(w.workId) + '</div></td>' +
        '  <td style="max-width:260px;"><div class="m2-ellipsis-title" title="' + esc(w.title) + '">' + esc(w.title) + '</div></td>' +
        '  <td style="white-space:nowrap;color:var(--ink-2);font-size:12px;">' + esc(String(w.publishedAt || "").slice(0, 16)) + '</td>' +
        '  <td class="num-col">' + Number(w.views || 0).toLocaleString() + '</td>' +
        '  <td class="num-col">' + Number(w.completionRate || 0).toFixed(1) + '%</td>' +
        '  <td class="num-col">' + Number(w.retention3s || 0).toFixed(1) + '%</td>' +
        '</tr>'
      );
    }).join("");
  }

  function bindWorksRowClicks(container) {
    container.querySelectorAll("[data-open-work-id]").forEach(function (tr) {
      tr.addEventListener("click", function () {
        var wid = tr.getAttribute("data-open-work-id");
        if (wid && global.SMW_APP && typeof global.SMW_APP.openWorkDrawer === "function") {
          global.SMW_APP.openWorkDrawer(wid);
        }
      });
    });
  }

  function updateWorksListOnly(container) {
    var tbody = container.querySelector("#m2WorksTableBody");
    var metaEl = container.querySelector("#m2WorksFilterMeta");
    var moreBtn = container.querySelector("#btnM2ToggleAllWorks");
    var filtered = getFilteredPoolWorks();
    if (tbody) {
      tbody.innerHTML = renderWorksTableRowsHtml();
      bindWorksRowClicks(container);
    }
    if (metaEl) {
      metaEl.textContent = "匹配 " + filtered.length + " 条作品 · 点击任意行打开单篇复盘抽屉";
    }
    if (moreBtn) {
      if (filtered.length > 20) {
        moreBtn.hidden = false;
        moreBtn.textContent = worksShowAll ? "收起至前 20 条" : ("展开全部 " + filtered.length + " 条");
      } else {
        moreBtn.hidden = true;
      }
    }
  }

  function computePendingPreview(existingWorks) {
    if (!pendingImport) return null;
    var upsertRes = Importer.normalizeAndValidate(pendingImport.rawRows, pendingImport.mapping, existingWorks, { duplicateMode: "upsert" });
    var skipRes = Importer.normalizeAndValidate(pendingImport.rawRows, pendingImport.mapping, existingWorks, { duplicateMode: "skip" });

    var sampleRows = pendingImport.rawRows.slice(0, 5);
    var previewCheck = Importer.normalizeAndValidate(sampleRows, pendingImport.mapping, existingWorks, { duplicateMode: "upsert" });

    var statusByIdx = {};
    previewCheck.validRows.forEach(function (w) {
      statusByIdx[w.platform + "|" + w.workId] = { kind: "new", label: "新增", row: w };
    });
    previewCheck.updatedRows.forEach(function (w) {
      statusByIdx[w.platform + "|" + w.workId] = { kind: "update", label: "将刷新", row: w };
    });
    previewCheck.dirtyRows.forEach(function (d) {
      statusByIdx["__dirty__" + d.rowIndex] = { kind: "dirty", label: (d.reasons || []).join("；"), row: d.normalized };
    });

    var previewList = sampleRows.map(function (raw, idx) {
      var dirtyHit = previewCheck.dirtyRows.find(function (d) { return d.rowIndex === idx + 1; });
      if (dirtyHit) {
        return { kind: "dirty", label: (dirtyHit.reasons || []).join("；"), row: dirtyHit.normalized };
      }
      var one = Importer.normalizeAndValidate([raw], pendingImport.mapping, existingWorks, { duplicateMode: "upsert" });
      if (one.updatedRows.length) return { kind: "update", label: "将刷新指标", row: one.updatedRows[0] };
      if (one.validRows.length) return { kind: "new", label: "新增入库", row: one.validRows[0] };
      if (one.dirtyRows.length) return { kind: "dirty", label: (one.dirtyRows[0].reasons || []).join("；"), row: one.dirtyRows[0].normalized };
      return { kind: "new", label: "待校验", row: {} };
    });

    return {
      upsertSummary: upsertRes.summary,
      skipSummary: skipRes.summary,
      previewList: previewList
    };
  }

  function render(container) {
    if (!container) return;
    var st = Store.getState();
    var stats = st.importStats || { totalRows: 0, validCount: 0, updatedCount: 0, duplicateCount: 0, dirtyCount: 0 };
    var dirtyRows = st.dirtyRows || [];
    var works = st.works || [];
    var batches = st.importBatches || [];
    var poolMeta = st.poolMeta || { mode: "demo", storageEngine: "memory", lastSyncAt: null };
    var pfCounts = countByPlatform(works);

    var groups = (Rules && Rules.FIELD_GROUPS) || [];
    var coreFields = (Rules && Rules.CORE_FIELDS) || [];

    var activeHeaders = pendingImport ? pendingImport.headers : coreFields.map(function (f) { return f.label; });
    var activeMapping = pendingImport ? pendingImport.mapping : (function () {
      var m = {};
      coreFields.forEach(function (f) { m[f.key] = f.label; });
      return m;
    })();
    var mappedCount = Object.keys(activeMapping).filter(function (k) { return Boolean(activeMapping[k]); }).length;
    var missingRequired = coreFields.filter(function (f) { return f.required && !activeMapping[f.key]; });
    var usedHeaderSet = {};
    Object.keys(activeMapping).forEach(function (k) {
      if (activeMapping[k]) usedHeaderSet[activeMapping[k]] = true;
    });
    var unmappedHeaders = pendingImport ? pendingImport.headers.filter(function (h) { return !usedHeaderSet[h]; }) : [];

    var showFullMapping = Boolean(pendingImport) || mappingExpanded;
    var previewData = pendingImport ? computePendingPreview(works) : null;

    // 1. 引擎状态徽标
    var engineBadge = poolMeta.storageEngine === "indexeddb"
      ? (poolMeta.mode === "user"
          ? '<span class="tag tag-mint">' + Chars.renderIcon("check", { size: 12 }) + ' IndexedDB 已持久化</span>'
          : '<span class="tag tag-blue">IndexedDB 就绪 · 脱敏示例态</span>')
      : '<span class="tag tag-cream">内存降级模式</span>';

    // 2. 分组摘要条（折叠态）
    var mappingSummaryHtml =
      '<div class="m2-mapping-summary">' +
      groups.map(function (g) {
        var gFields = coreFields.filter(function (f) { return f.group === g.id; });
        var gMapped = gFields.filter(function (f) { return Boolean(activeMapping[f.key]); }).length;
        return (
          '<div class="m2-group-pill">' +
          '  <strong>' + esc(g.label) + '</strong>' +
          '  <span class="tag ' + (gMapped === gFields.length ? "tag-mint" : "tag-cream") + '">' + gMapped + '/' + gFields.length + '</span>' +
          '  <span class="m2-group-note">' + esc(g.note) + '</span>' +
          '</div>'
        );
      }).join("") +
      '</div>';

    // 3. 19 列完整映射面板（展开态或待入库态）
    var mappingGroupsHtml = groups.map(function (g) {
      var gFields = coreFields.filter(function (f) { return f.group === g.id; });
      var itemsHtml = gFields.map(function (f) {
        var curCol = activeMapping[f.key] || "";
        var isMissReq = Boolean(pendingImport && f.required && !curCol);
        var options = '<option value="">— 未映射 —</option>' + activeHeaders.map(function (h) {
          return '<option value="' + esc(h) + '"' + (curCol === h ? " selected" : "") + '>' + esc(h) + '</option>';
        }).join("");
        return (
          '<div class="field-map-item' + (isMissReq ? " is-missing-req" : "") + '">' +
          '  <label>' +
          '    <span>' + esc(f.label) + (f.required ? ' <span style="color:#E86658;">*</span>' : '') + '</span>' +
          '    <span class="tag ' + (curCol ? "tag-mint" : (isMissReq ? "tag-surge" : "tag-cream")) + '" style="font-size:10px;padding:0 5px;">' + (curCol ? "已配" : (isMissReq ? "必填缺失" : "待选")) + '</span>' +
          '  </label>' +
          '  <select class="select" data-map-key="' + esc(f.key) + '"' + (pendingImport ? "" : " disabled") + '>' + options + '</select>' +
          '</div>'
        );
      }).join("");
      return (
        '<div class="field-group-box">' +
        '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
        '    <strong>' + esc(g.label) + '（' + g.count + ' 项）</strong>' +
        '    <span style="font-size:11.5px;color:var(--ink-3);">' + esc(g.note) + '</span>' +
        '  </div>' +
        '  <div class="field-map-grid">' + itemsHtml + '</div>' +
        '</div>'
      );
    }).join("");

    var unmappedNoticeHtml = (pendingImport && (missingRequired.length || unmappedHeaders.length)) ? (
      '<div class="m2-map-hints">' +
      (missingRequired.length ? '<span class="tag tag-surge">必填未映射：' + esc(missingRequired.map(function (f) { return f.label; }).join("、")) + '</span>' : '') +
      (unmappedHeaders.length ? '<span class="tag tag-cream">未匹配源表头：' + esc(unmappedHeaders.slice(0, 8).join("、")) + (unmappedHeaders.length > 8 ? ' 等' + unmappedHeaders.length + '列' : '') + '</span>' : '') +
      '</div>'
    ) : "";

    // 4. 待入库横幅 + 前 5 行预览
    var pendingBanner = "";
    if (pendingImport && previewData) {
      var uSum = previewData.upsertSummary;
      var sSum = previewData.skipSummary;
      pendingBanner = (
        '<div class="m2-preview-box">' +
        '  <div class="notice-banner is-info" style="margin-bottom:12px;">' +
        '    <div style="flex:1;min-width:220px;">' +
        '      已解析 <strong>' + esc(pendingImport.fileName) + '</strong>（共 <strong>' + pendingImport.rawRows.length + '</strong> 行 · 引擎：<code>' + esc(pendingImport.engine) + '</code>）。' +
        '      预计增量模式：<strong>新增 ' + uSum.validCount + '</strong> / <strong>刷新 ' + uSum.updatedCount + '</strong> / <strong>隔离 ' + uSum.dirtyCount + '</strong>' +
        '      （跳过重复模式下可新增 ' + sSum.validCount + ' · 跳过 ' + sSum.duplicateCount + '）。' +
        '    </div>' +
        '    <div class="toolbar-group">' +
        '      <button type="button" id="btnCommitUpsert" class="btn btn-sm btn-primary">增量入库（追加+刷新指标）</button>' +
        '      <button type="button" id="btnCommitAppend" class="btn btn-sm btn-ghost">仅追加跳过重复</button>' +
        '      <button type="button" id="btnCommitReplace" class="btn btn-sm btn-cream">覆盖当前底表</button>' +
        '      <button type="button" id="btnCancelPending" class="btn btn-sm btn-ghost">取消</button>' +
        '    </div>' +
        '  </div>' +
        '  <div class="card-head" style="margin-bottom:8px;">' +
        '    <div class="card-title-group"><strong style="font-size:13px;">标准化预览（前 ' + previewData.previewList.length + ' 行）</strong><span class="tag">修改下方映射实时联动</span></div>' +
        '  </div>' +
        '  <div class="table-wrap">' +
        '    <table class="data-table">' +
        '      <thead><tr><th>平台</th><th>账号名</th><th>作品 ID</th><th>标题</th><th>发布时间</th><th class="num-col">播放量</th><th class="num-col">完播率</th><th>预计状态</th></tr></thead>' +
        '      <tbody>' +
        previewData.previewList.map(function (it) {
          var r = it.row || {};
          var badgeCls = it.kind === "dirty" ? "tag-surge" : (it.kind === "update" ? "tag-blue" : "tag-mint");
          return (
            '<tr class="' + (it.kind === "dirty" ? "is-dirty" : "") + '">' +
            '  <td>' + esc(platformLabel(r.platform)) + '</td>' +
            '  <td>' + esc(r.accountName || "-") + '</td>' +
            '  <td><code>' + esc(r.workId || "-") + '</code></td>' +
            '  <td style="max-width:220px;"><div class="m2-ellipsis-title">' + esc(r.title || "（空标题）") + '</div></td>' +
            '  <td style="white-space:nowrap;">' + esc(r.publishedAt || "（无）") + '</td>' +
            '  <td class="num-col">' + Number(r.views || 0).toLocaleString() + '</td>' +
            '  <td class="num-col">' + Number(r.completionRate || 0).toFixed(1) + '%</td>' +
            '  <td><span class="tag ' + badgeCls + '" style="white-space:normal;">' + esc(it.label) + '</span></td>' +
            '</tr>'
          );
        }).join("") +
        '      </tbody>' +
        '    </table>' +
        '  </div>' +
        '</div>'
      );
    }

    // 5. 异常隔离表（补全全部 6 类行内修正）
    var dirtyTableHtml = dirtyRows.length ? (
      '<div class="comic-card is-data m2-dirty-card">' +
      '  <div class="card-head">' +
      '    <div class="card-title-group">' +
      Chars.renderAvatar("maruko-sweat", { size: 40, alt: "异常提示" }) +
      '      <div>' +
      '        <h3 class="card-title">异常数据隔离表（' + dirtyRows.length + ' 条待处理）</h3>' +
      '        <div class="card-sub">覆盖全部 6 类校验：标题、发布时间、播放量、完播率%、3秒留存%、时长(秒)，修正通过后直接入库</div>' +
      '      </div>' +
      '    </div>' +
      '    <div class="toolbar-group">' +
      '      <button type="button" id="btnExportDirtyCsv" class="btn btn-sm btn-ghost">' + Chars.renderIcon("download", { size: 14 }) + ' 导出异常 CSV</button>' +
      '      <button type="button" id="btnIgnoreAllDirty" class="btn btn-sm btn-ghost">一键忽略全部</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="table-wrap">' +
      '    <table class="data-table m2-dirty-table">' +
      '      <thead><tr>' +
      '        <th>作品 ID / 账号</th>' +
      '        <th>隔离原因</th>' +
      '        <th>标题</th>' +
      '        <th>发布时间</th>' +
      '        <th>播放量</th>' +
      '        <th>完播(%)</th>' +
      '        <th>3秒留存(%)</th>' +
      '        <th>时长(秒)</th>' +
      '        <th>操作</th>' +
      '      </tr></thead>' +
      '      <tbody>' +
      dirtyRows.map(function (r) {
        var n = r.normalized || {};
        return (
          '<tr class="is-dirty" data-dirty-row="' + esc(r._rowId) + '">' +
          '  <td style="white-space:nowrap;"><strong>' + esc(n.workId) + '</strong><div style="font-size:11px;color:var(--ink-2);">' + esc(n.accountName) + '</div></td>' +
          '  <td style="min-width:150px;"><span style="color:#9A3412;font-weight:700;font-size:12px;">' + esc((r.reasons || []).join("；")) + '</span></td>' +
          '  <td><input class="input m2-fix-input" data-fix="title" type="text" value="' + esc(n.title) + '" placeholder="必填标题" style="width:150px;" /></td>' +
          '  <td><input class="input m2-fix-input" data-fix="publishedAt" type="text" value="' + esc(n.publishedAt) + '" placeholder="2026-12-28 19:00" style="width:136px;" /></td>' +
          '  <td><input class="input m2-fix-input tabular-nums" data-fix="views" type="number" value="' + (n.views || 0) + '" style="width:84px;" /></td>' +
          '  <td><input class="input m2-fix-input tabular-nums" data-fix="completionRate" type="number" step="0.1" value="' + (n.completionRate || 0) + '" style="width:72px;" /></td>' +
          '  <td><input class="input m2-fix-input tabular-nums" data-fix="retention3s" type="number" step="0.1" value="' + (n.retention3s || 0) + '" style="width:72px;" /></td>' +
          '  <td><input class="input m2-fix-input tabular-nums" data-fix="durationSec" type="number" value="' + (n.durationSec || 0) + '" style="width:68px;" /></td>' +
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
      '<div class="comic-card is-cream m2-clean-box">' +
      Chars.renderAvatar("maruko-flower", { size: 36, alt: "体检通过" }) +
      '  <div><strong>当前无异常隔离数据。</strong><div style="font-size:12px;color:var(--ink-2);">可点击上方「加载 3 条异常演练」体验异常检出、6 类行内修正与导出异常 CSV。</div></div>' +
      '</div>'
    );

    // 6. 底部双标签卡（底表作品速览 / 导入批次历史）
    var filteredWorks = getFilteredPoolWorks();
    var subPanelHtml = activeSubTab === "works" ? (
      '<div class="m2-works-toolbar">' +
      '  <div class="seg-tabs" role="group" aria-label="底表平台筛选">' +
      ((Rules && Rules.PLATFORMS) || []).map(function (p) {
        var cnt = p.id === "all" ? works.length : (pfCounts[p.id] || 0);
        return '<button type="button" class="pill-btn' + (worksPlatformFilter === p.id ? " is-active" : "") + '" data-m2-pf="' + p.id + '">' + esc(p.id === "all" ? "全部" : p.label) + ' (' + cnt + ')</button>';
      }).join("") +
      '  </div>' +
      '  <div class="m2-works-right">' +
      '    <div class="m1-search-box">' +
      Chars.renderIcon("search", { size: 14 }) +
      '      <input id="m2WorksSearchInput" class="m1-search-input" type="search" value="' + esc(worksSearchQuery) + '" placeholder="搜标题 / 账号 / 作品 ID / 标签…" />' +
      '    </div>' +
      '    <button type="button" id="btnM2GotoM3" class="btn btn-sm btn-ghost">去 M3 拆解</button>' +
      '    <button type="button" id="btnM2GotoM4" class="btn btn-sm btn-ghost">去 M4 复盘</button>' +
      '  </div>' +
      '</div>' +
      '<div id="m2WorksFilterMeta" class="m2-filter-meta">匹配 ' + filteredWorks.length + ' 条作品 · 点击任意行打开单篇复盘抽屉</div>' +
      '<div class="table-wrap">' +
      '  <table class="data-table">' +
      '    <thead><tr><th>平台</th><th>账号 / 作品 ID</th><th>标题</th><th>发布时间</th><th class="num-col">播放量</th><th class="num-col">完播率</th><th class="num-col">3秒留存</th></tr></thead>' +
      '    <tbody id="m2WorksTableBody">' + renderWorksTableRowsHtml() + '</tbody>' +
      '  </table>' +
      '</div>' +
      '<div style="text-align:center;margin-top:10px;">' +
      '  <button type="button" id="btnM2ToggleAllWorks" class="btn btn-sm btn-ghost"' + (filteredWorks.length > 20 ? "" : " hidden") + '>' + (worksShowAll ? "收起至前 20 条" : ("展开全部 " + filteredWorks.length + " 条")) + '</button>' +
      '</div>'
    ) : (
      batches.length ? (
        '<div class="table-wrap">' +
        '  <table class="data-table">' +
        '    <thead><tr><th>导入时间</th><th>文件名 / 来源</th><th>入库方式</th><th>解析引擎</th><th class="num-col">总行数</th><th class="num-col">新增</th><th class="num-col">刷新</th><th class="num-col">跳过</th><th class="num-col">隔离</th></tr></thead>' +
        '    <tbody>' +
        batches.map(function (b) {
          return (
            '<tr>' +
            '  <td style="white-space:nowrap;">' + esc(b.time) + '</td>' +
            '  <td><strong>' + esc(b.fileName) + '</strong></td>' +
            '  <td><span class="tag tag-blue">' + esc(modeLabel(b.mode)) + '</span></td>' +
            '  <td><code>' + esc(b.engine) + '</code></td>' +
            '  <td class="num-col">' + (b.totalRows || 0) + '</td>' +
            '  <td class="num-col">' + (b.validCount || 0) + '</td>' +
            '  <td class="num-col">' + (b.updatedCount || 0) + '</td>' +
            '  <td class="num-col">' + (b.duplicateCount || 0) + '</td>' +
            '  <td class="num-col">' + (b.dirtyCount || 0) + '</td>' +
            '</tr>'
          );
        }).join("") +
        '    </tbody>' +
        '  </table>' +
        '</div>'
      ) : (
        '<div class="comic-card is-cream" style="text-align:center;color:var(--ink-2);padding:24px;">' +
        '暂无真实导入批次记录（当前展示为内置脱敏示例数据）。导入任意本地文件或恢复备份后，将自动记录并持久化到浏览器 IndexedDB。' +
        '</div>'
      )
    );

    container.innerHTML =
      /* v3.0 手账头卡 */
      '<div class="m2-hero">' +
      '  <span class="washi-tape is-blue m1-hero-tape" aria-hidden="true"></span>' +
      '  <div class="m1-hero-inner">' +
      '    <div class="m1-hero-copy">' +
      '      <div class="m1-hero-title-row">' +
      '        <h2 class="m1-hero-title">数据导入与本地数据池</h2>' +
      engineBadge +
      '      </div>' +
      '      <p class="m1-hero-desc">纯本地零上传解析 <code>.xlsx</code> / <code>.csv</code>（自动识别 UTF-8 与 GBK 中文编码）/ <code>.json</code>；入库作品、异常队列与导入批次自动写入浏览器 <strong>IndexedDB</strong> 本地数据池，刷新页面不丢失。</p>' +
      '      <div class="m1-hero-actions">' +
      '        <button type="button" id="btnM2ChooseFile" class="btn btn-primary btn-sm">' + Chars.renderIcon("upload", { size: 14 }) + ' 选择数据文件</button>' +
      '        <input type="file" id="m2FileInput" accept=".xlsx,.xls,.csv,.json" hidden />' +
      '        <button type="button" id="btnM2LoadDemoDirty" class="btn btn-yellow btn-sm">加载 3 条异常演练</button>' +
      '        <button type="button" id="btnM2TplCsv" class="btn btn-ghost btn-sm">模板 CSV</button>' +
      '        <button type="button" id="btnM2TplJson" class="btn btn-ghost btn-sm">模板 JSON</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="m1-hero-mascot">' + Chars.renderAvatar("doraemon", { size: 84, alt: "哆啦A梦" }) + '</div>' +
      '  </div>' +
      '</div>' +

      /* 本地数据池状态条 */
      '<div class="m2-pool-bar">' +
      '  <div class="m2-pool-info">' +
      '    <span class="tag">底表 <strong>' + works.length + '</strong> 条</span>' +
      '    <span class="tag">抖音 ' + pfCounts.douyin + ' · 小红书 ' + pfCounts.xiaohongshu + ' · B站 ' + pfCounts.bilibili + ' · 微博 ' + pfCounts.weibo + '</span>' +
      '    <span class="tag">批次 ' + batches.length + ' 次</span>' +
      (poolMeta.lastSyncAt ? '<span style="font-size:11.5px;color:var(--ink-3);">最近落盘：' + esc(poolMeta.lastSyncAt) + '</span>' : '<span style="font-size:11.5px;color:var(--ink-3);">当前为内置脱敏示例快照</span>') +
      '  </div>' +
      '  <div class="toolbar-group">' +
      '    <button type="button" id="btnM2ExportPool" class="btn btn-sm btn-ghost">' + Chars.renderIcon("download", { size: 14 }) + ' 整库备份 JSON</button>' +
      '    <button type="button" id="btnM2ImportPool" class="btn btn-sm btn-ghost">' + Chars.renderIcon("upload", { size: 14 }) + ' 恢复备份</button>' +
      '    <input type="file" id="m2BackupFileInput" accept=".json" hidden />' +
      '    <button type="button" id="btnM2ResetPool" class="btn btn-sm btn-ghost">' + Chars.renderIcon("refresh", { size: 14 }) + ' 重置示例</button>' +
      '  </div>' +
      '</div>' +

      /* 四次元口袋拖拽上传区 */
      '<div id="m2Dropzone" class="dropzone">' +
      '  <div class="dropzone-main">' +
      Chars.renderAvatar("doraemon-pocket", { size: 54, alt: "四次元口袋" }) +
      '    <div>' +
      '      <h3 style="font-size:15px;font-weight:800;">拖入表格文件到这里 · 默认增量刷新同作品指标</h3>' +
      '      <div style="font-size:12.2px;color:var(--ink-2);margin-top:2px;">支持 <code>2026-1-5</code> / 中文日期 / Excel 序列号 / Unix 时间戳 / <code>1分30秒</code> / <code>1.2万</code> 与 <code>亿</code> 单位自动标准化。</div>' +
      '    </div>' +
      '  </div>' +
      '  <button type="button" id="btnM2DropPick" class="btn btn-cream btn-sm">从电脑选取文件</button>' +
      '</div>' +

      pendingBanner +

      /* 4 格体检摘要 KPI 带 */
      '<div class="kpi-strip m2-kpi-strip" style="margin-bottom:16px;">' +
      '  <div class="kpi-strip-item"><div class="kpi-label">本批体检总条数</div><div class="kpi-value tabular-nums">' + (stats.totalRows || 0) + '</div><div class="kpi-sub">含新增、刷新、跳过与隔离</div></div>' +
      '  <div class="kpi-strip-item is-highlight"><div class="kpi-label">底表有效样本</div><div class="kpi-value tabular-nums" style="color:var(--blue-text);">' + works.length + '</div><div class="kpi-sub">供 M3 / M4 / M5 实时复用</div></div>' +
      '  <div class="kpi-strip-item"><div class="kpi-label">去重 / 指标刷新</div><div class="kpi-value tabular-nums">' + ((stats.duplicateCount || 0) + (stats.updatedCount || 0)) + '</div><div class="kpi-sub">跳过 ' + (stats.duplicateCount || 0) + ' · 刷新 ' + (stats.updatedCount || 0) + '</div></div>' +
      '  <div class="kpi-strip-item" style="' + (dirtyRows.length ? "background:var(--c-warn-bg);" : "") + '"><div class="kpi-label">异常隔离待处理</div><div class="kpi-value tabular-nums">' + dirtyRows.length + '</div><div class="kpi-sub">' + (dirtyRows.length ? "支持 6 类行内修正" : "体检状态良好") + '</div></div>' +
      '</div>' +

      /* 19 列字段映射面板（未上传默认折叠） */
      '<div class="comic-card is-data">' +
      '  <div class="card-head" style="margin-bottom:' + (showFullMapping ? "12px" : "10px") + ';">' +
      '    <div class="card-title-group">' +
      '      <h3 class="card-title">19 项核心字段映射规范</h3>' +
      '      <span class="tag tag-mint">已识别 ' + mappedCount + ' / ' + coreFields.length + ' 列</span>' +
      '    </div>' +
      '    <div class="toolbar-group">' +
      '      <span class="card-sub">' + (pendingImport ? "已自动展开，可下拉修正对应列" : "未上传文件时自动折叠减负") + '</span>' +
      (pendingImport ? '' : '<button type="button" id="btnToggleM2Mapping" class="btn btn-sm btn-ghost">' + (mappingExpanded ? "收起 19 列详情" : "展开查看 19 列") + '</button>') +
      '    </div>' +
      '  </div>' +
      unmappedNoticeHtml +
      (showFullMapping ? '<div style="display:flex;flex-direction:column;gap:12px;">' + mappingGroupsHtml + '</div>' : mappingSummaryHtml) +
      '</div>' +

      dirtyTableHtml +

      /* 底部双标签卡：底表作品速览 & 导入批次历史 */
      '<div class="comic-card is-data" style="margin-top:16px;">' +
      '  <div class="card-head">' +
      '    <div class="seg-tabs m2-subtabs" role="tablist" aria-label="数据池详情切换">' +
      '      <button type="button" class="pill-btn' + (activeSubTab === "works" ? " is-active" : "") + '" data-m2-subtab="works">底表作品速览（' + works.length + '）</button>' +
      '      <button type="button" class="pill-btn' + (activeSubTab === "batches" ? " is-active" : "") + '" data-m2-subtab="batches">导入批次历史（' + batches.length + '）</button>' +
      '    </div>' +
      '    <span class="card-sub">' + (poolMeta.mode === "user" ? "已持久化于 smw_local_pool_v1" : "内置脱敏示例快照") + '</span>' +
      '  </div>' +
      subPanelHtml +
      '</div>';

    /* -------------------- 事件绑定（交互四件套严格落位） -------------------- */
    var fileInput = container.querySelector("#m2FileInput");
    var backupInput = container.querySelector("#m2BackupFileInput");
    var dropzone = container.querySelector("#m2Dropzone");

    fileInput.addEventListener("click", function (e) { e.stopPropagation(); });
    backupInput.addEventListener("click", function (e) { e.stopPropagation(); });

    container.querySelector("#btnM2ChooseFile").addEventListener("click", function (e) {
      e.stopPropagation();
      fileInput.click();
    });
    container.querySelector("#btnM2DropPick").addEventListener("click", function (e) {
      e.stopPropagation();
      fileInput.click();
    });
    container.querySelector("#btnM2ImportPool").addEventListener("click", function (e) {
      e.stopPropagation();
      backupInput.click();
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
        mappingExpanded = true;
        global.SMW_APP.toast("已解析 " + parsed.fileName + "（识别 " + mapRes.mappedCount + "/19 列），请预览后确认入库", "ok");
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

    backupInput.addEventListener("change", async function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      var seq = Store.nextSeq();
      try {
        var text = await file.text();
        if (seq !== Store.getState().buildSeq) return;
        var res = Store.importDataPoolJson(text, { replace: false });
        if (!res.ok) {
          global.SMW_APP.toast("恢复失败：" + res.error, "err");
          return;
        }
        global.SMW_APP.toast("备份恢复成功：新增 " + res.added + " 条，刷新 " + res.updated + " 条，当前共 " + res.totalWorks + " 条", "ok");
        render(container);
      } catch (err) {
        if (seq !== Store.getState().buildSeq) return;
        global.SMW_APP.toast("读取备份文件失败：" + (err && err.message ? err.message : String(err)), "err");
      }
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

    container.querySelector("#btnM2ExportPool").addEventListener("click", function () {
      var payload = Store.exportDataPoolJson();
      var stamp = new Date().toISOString().slice(0, 10);
      TopicEngine.triggerDownload("社媒本地数据池备份_" + stamp + ".json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
      global.SMW_APP.toast("已导出整库备份 JSON（共 " + payload.works.length + " 条作品）", "ok");
    });

    container.querySelector("#btnM2ResetPool").addEventListener("click", function () {
      var ok = true;
      if (Store.getState().poolMeta.mode === "user" && typeof global.confirm === "function") {
        ok = global.confirm("确认清空浏览器 IndexedDB 中保存的数据池并恢复 36 条脱敏示例？（建议先点击「整库备份 JSON」）");
      }
      if (!ok) return;
      pendingImport = null;
      Store.resetPoolToDemo(false).then(function () {
        global.SMW_APP.toast("已清空本地数据池并恢复脱敏示例", "ok");
        render(container);
      });
    });

    var toggleMapBtn = container.querySelector("#btnToggleM2Mapping");
    if (toggleMapBtn) {
      toggleMapBtn.addEventListener("click", function () {
        mappingExpanded = !mappingExpanded;
        render(container);
      });
    }

    if (pendingImport) {
      container.querySelectorAll("[data-map-key]").forEach(function (sel) {
        sel.addEventListener("change", function () {
          pendingImport.mapping[sel.getAttribute("data-map-key")] = sel.value;
          render(container);
        });
      });

      function doCommit(mode) {
        var replace = mode === "replace";
        var dupMode = mode === "upsert" ? "upsert" : "skip";
        var existing = replace ? [] : Store.getState().works;
        var res = Importer.normalizeAndValidate(pendingImport.rawRows, pendingImport.mapping, existing, { duplicateMode: dupMode });
        Store.commitImportedWorks({
          validRows: res.validRows,
          updatedRows: res.updatedRows,
          duplicateRows: res.duplicateRows,
          dirtyRows: res.dirtyRows,
          fileName: pendingImport.fileName,
          engine: pendingImport.engine,
          mode: mode,
          sourceLabel: "本地数据池：" + pendingImport.fileName,
          replace: replace
        });
        pendingImport = null;
        global.SMW_APP.toast(
          "入库完成（" + modeLabel(mode) + "）：新增 " + res.validRows.length + " 条，刷新 " + res.updatedRows.length + " 条，跳过 " + res.duplicateRows.length + " 条，隔离 " + res.dirtyRows.length + " 条",
          res.dirtyRows.length ? "warn" : "ok"
        );
        render(container);
      }

      container.querySelector("#btnCommitUpsert").addEventListener("click", function () { doCommit("upsert"); });
      container.querySelector("#btnCommitAppend").addEventListener("click", function () { doCommit("append"); });
      container.querySelector("#btnCommitReplace").addEventListener("click", function () { doCommit("replace"); });
      container.querySelector("#btnCancelPending").addEventListener("click", function () {
        pendingImport = null;
        render(container);
      });
    }

    var exportDirtyBtn = container.querySelector("#btnExportDirtyCsv");
    if (exportDirtyBtn) {
      exportDirtyBtn.addEventListener("click", function () {
        TopicEngine.triggerDownload("异常隔离数据待修正.csv", Importer.exportDirtyRowsCsv(dirtyRows), "text/csv;charset=utf-8");
        global.SMW_APP.toast("已导出带 UTF-8 BOM 的异常 CSV（" + dirtyRows.length + " 条）", "ok");
      });
    }

    var ignoreAllBtn = container.querySelector("#btnIgnoreAllDirty");
    if (ignoreAllBtn) {
      ignoreAllBtn.addEventListener("click", function () {
        var cnt = Store.clearDirtyRows();
        global.SMW_APP.toast("已忽略全部 " + cnt + " 条异常行", "ok");
        render(container);
      });
    }

    container.querySelectorAll("[data-action-fix]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var rowId = btn.getAttribute("data-action-fix");
        var tr = container.querySelector('[data-dirty-row="' + rowId + '"]');
        var patch = {
          title: tr.querySelector('[data-fix="title"]').value.trim(),
          publishedAt: tr.querySelector('[data-fix="publishedAt"]').value.trim(),
          views: Number(tr.querySelector('[data-fix="views"]').value) || 0,
          completionRate: Number(tr.querySelector('[data-fix="completionRate"]').value) || 0,
          retention3s: Number(tr.querySelector('[data-fix="retention3s"]').value) || 0,
          durationSec: Number(tr.querySelector('[data-fix="durationSec"]').value) || 0
        };
        var out = Store.fixDirtyRow(rowId, patch);
        if (out.ok) {
          global.SMW_APP.toast("已修正并入库：" + out.work.workId, "ok");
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

    container.querySelectorAll("[data-m2-subtab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeSubTab = btn.getAttribute("data-m2-subtab");
        render(container);
      });
    });

    container.querySelectorAll("[data-m2-pf]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        worksPlatformFilter = btn.getAttribute("data-m2-pf");
        worksShowAll = false;
        container.querySelectorAll("[data-m2-pf]").forEach(function (b) {
          b.classList.toggle("is-active", b.getAttribute("data-m2-pf") === worksPlatformFilter);
        });
        updateWorksListOnly(container);
      });
    });

    var searchInp = container.querySelector("#m2WorksSearchInput");
    if (searchInp) {
      searchInp.addEventListener("input", function () {
        worksSearchQuery = searchInp.value;
        updateWorksListOnly(container);
      });
    }

    var moreBtn = container.querySelector("#btnM2ToggleAllWorks");
    if (moreBtn) {
      moreBtn.addEventListener("click", function () {
        worksShowAll = !worksShowAll;
        updateWorksListOnly(container);
      });
    }

    var goM3 = container.querySelector("#btnM2GotoM3");
    if (goM3) goM3.addEventListener("click", function () { Modules.switchTo("m3"); });
    var goM4 = container.querySelector("#btnM2GotoM4");
    if (goM4) goM4.addEventListener("click", function () { Modules.switchTo("m4"); });

    bindWorksRowClicks(container);
  }

  Modules.register({
    id: "m2",
    viewId: "view-m2",
    topbarTitle: "数据导入体检",
    topbarSubtitle: "M2 · 纯本地解析 · IndexedDB 数据池与异常隔离",
    onEnter: render
  });

  Store.subscribe(function (_, reason) {
    if (Modules.getActiveId() === "m2" && (reason === "works" || reason === "dirty" || reason === "pool")) {
      var view = document.getElementById("view-m2");
      if (view && reason === "pool") {
        // 避免搜索框输入时被异步落盘回调整页重绘夺走焦点
        var activeEl = document.activeElement;
        if (activeEl && view.contains(activeEl) && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")) {
          return;
        }
      }
      render(view);
    }
  });
})(window);
