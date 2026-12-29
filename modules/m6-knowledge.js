/* ==========================================================================
   M6 个人知识库（modules/m6-knowledge.js）
   精细化全功能版：
   - 四格 KPI 统计带（总卡片/置顶精选/L4行动完成度/分类与标签）
   - 分类标签页 + 状态筛选 + 点击 #标签 聚合 + 不失焦全文搜索 + 排序
   - 置顶星标 / 就地新建与编辑（含个人复盘笔记）/ 删除
   - L4 行动清单逐条勾选打钩与完成度实时局部更新
   - 一键送去 M5 选题发散 / 单卡复制与导出 MD / 筛选导出 MD / JSON 备份与去重导入
   - 预置 3 张脱敏示范卡，支持一键清空示例（绝不误删用户卡片）与恢复示例
   ========================================================================== */

(function (global) {
  "use strict";

  var Store = global.SMW_Store;
  var Chars = global.SMW_Characters;
  var Modules = global.SMW_Modules;

  var localState = {
    category: "all",
    status: "all", // all | pinned | user | demo | import | todo | done
    tag: "",
    query: "",
    sort: "pinned_latest", // pinned_latest | todo_first | category
    editingCardId: null, // null = creating new
    editorOpen: false
  };

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function safeFilename(name) {
    return String(name || "knowledge").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 48) || "knowledge";
  }

  function downloadFile(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  function copyTextSafe(text, onDone) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        if (onDone) onDone(true);
      }).catch(function () {
        fallbackCopy(text, onDone);
      });
    } else {
      fallbackCopy(text, onDone);
    }
  }

  function fallbackCopy(text, onDone) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (onDone) onDone(ok);
    } catch (e) {
      if (onDone) onDone(false);
    }
  }

  function getActionStats(card) {
    var items = Array.isArray(card.actionItems) ? card.actionItems : [];
    var done = items.filter(function (it) { return Boolean(it && it.done); }).length;
    return {
      total: items.length,
      done: done,
      pending: items.length - done,
      pct: items.length ? Math.round((done / items.length) * 100) : 0
    };
  }

  function getOriginMeta(origin) {
    if (origin === "demo") return { label: "脱敏示例", cls: "tag-steady" };
    if (origin === "import") return { label: "备份导入", cls: "tag-blue" };
    return { label: "我的沉淀", cls: "tag-mint" };
  }

  function getFilteredCards(allCards) {
    var q = String(localState.query || "").trim().toLowerCase();
    var filtered = allCards.filter(function (c) {
      if (localState.category !== "all" && c.category !== localState.category) return false;
      if (localState.tag && !(c.tags || []).some(function (t) { return t === localState.tag; })) return false;
      var ast = getActionStats(c);
      if (localState.status === "pinned" && !c.pinned) return false;
      if (localState.status === "user" && c.origin !== "user") return false;
      if (localState.status === "demo" && c.origin !== "demo") return false;
      if (localState.status === "import" && c.origin !== "import") return false;
      if (localState.status === "todo" && ast.pending <= 0) return false;
      if (localState.status === "done" && !(ast.total > 0 && ast.pending === 0)) return false;
      if (q) {
        var actText = (c.actionItems || []).map(function (a) { return a.text; }).join(" ");
        var hay = [c.title, c.category, c.principle, c.framework, c.pitfall, c.personalNote, c.sourceTitle, c.sourceAuthor, actText, (c.tags || []).join(" ")].join(" ").toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });

    return filtered.slice().sort(function (a, b) {
      if (localState.sort === "todo_first") {
        var pa = getActionStats(a).pending;
        var pb = getActionStats(b).pending;
        if (pa !== pb) return pb - pa;
      } else if (localState.sort === "category") {
        var cmp = String(a.category || "").localeCompare(String(b.category || ""), "zh-CN");
        if (cmp !== 0) return cmp;
      }
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return String(b.savedAt || "").localeCompare(String(a.savedAt || ""));
    });
  }

  function buildKpiHtml(allCards) {
    var userCnt = 0;
    var demoCnt = 0;
    var importCnt = 0;
    var pinnedCnt = 0;
    var actTotal = 0;
    var actDone = 0;
    var catSet = {};
    var tagSet = {};
    allCards.forEach(function (c) {
      if (c.origin === "demo") demoCnt++;
      else if (c.origin === "import") importCnt++;
      else userCnt++;
      if (c.pinned) pinnedCnt++;
      if (c.category) catSet[c.category] = true;
      (c.tags || []).forEach(function (t) { tagSet[t] = true; });
      var st = getActionStats(c);
      actTotal += st.total;
      actDone += st.done;
    });
    var actPct = actTotal ? Math.round((actDone / actTotal) * 100) : 0;
    var subBreakdown = "我的沉淀 " + userCnt + (importCnt ? " · 导入 " + importCnt : "") + " · 示例 " + demoCnt;

    return (
      '<div class="kpi-strip-item">' +
      '  <div class="kpi-label">知识卡片总数</div>' +
      '  <div class="kpi-value tabular-nums">' + allCards.length + ' 张</div>' +
      '  <div class="kpi-sub">' + esc(subBreakdown) + '</div>' +
      '</div>' +
      '<div class="kpi-strip-item is-highlight">' +
      '  <div class="kpi-label">置顶精选卡片</div>' +
      '  <div class="kpi-value tabular-nums" style="color:var(--blue-text);">' + pinnedCnt + ' 张</div>' +
      '  <div class="kpi-sub">高频复习优先展示</div>' +
      '</div>' +
      '<div class="kpi-strip-item">' +
      '  <div class="kpi-label">L4 行动完成度</div>' +
      '  <div class="kpi-value tabular-nums" style="color:var(--mint-text);">' + actPct + '%</div>' +
      '  <div class="kpi-sub tabular-nums">已完成 ' + actDone + ' / ' + actTotal + ' 项</div>' +
      '</div>' +
      '<div class="kpi-strip-item">' +
      '  <div class="kpi-label">分类与标签覆盖</div>' +
      '  <div class="kpi-value tabular-nums">' + Object.keys(catSet).length + ' / ' + Object.keys(tagSet).length + '</div>' +
      '  <div class="kpi-sub">分类数 / 独立 #标签</div>' +
      '</div>'
    );
  }

  function buildCardsHtml(cards, totalCount) {
    if (!totalCount) {
      return (
        '<div class="comic-card is-cream m6-empty-state">' +
        Chars.renderAvatar("doraemon-bell", { size: 50, alt: "空知识库" }) +
        '  <div style="font-weight:800;font-size:15px;color:var(--ink);margin-top:8px;">个人知识库目前为空</div>' +
        '  <div style="font-size:12.5px;color:var(--ink-2);margin-top:4px;">可前往「03 拆解与模式决策」存入 L3 知识卡片，或直接点击上方「+ 新建知识卡」与「恢复 3 张示范卡」。</div>' +
        '  <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px;">' +
        '    <button type="button" id="btnM6EmptyGotoM3" class="btn btn-primary btn-sm">去 M3 拆解沉淀</button>' +
        '    <button type="button" id="btnM6EmptyRestore" class="btn btn-cream btn-sm">恢复 3 张示范卡</button>' +
        '  </div>' +
        '</div>'
      );
    }
    if (!cards.length) {
      return (
        '<div class="comic-card is-cream m6-empty-state">' +
        '  <div style="font-weight:800;font-size:14px;color:var(--ink);">当前筛选条件下没有匹配的知识卡片</div>' +
        '  <div style="font-size:12px;color:var(--ink-2);margin-top:4px;">可清空搜索词、切换「全部分类」或取消当前选中的标签。</div>' +
        '  <button type="button" id="btnM6ResetFilters" class="btn btn-ghost btn-sm" style="margin-top:10px;">重置全部筛选</button>' +
        '</div>'
      );
    }

    return '<div class="m6-card-grid">' + cards.map(function (c) {
      var om = getOriginMeta(c.origin);
      var ast = getActionStats(c);
      var checkListHtml = (c.actionItems && c.actionItems.length)
        ? (
          '<div class="m6-checklist-wrap">' +
          '  <div class="m6-cl-head">' +
          '    <span>L4 行动清单</span>' +
          '    <span class="tabular-nums m6-cl-progress" data-cl-stat="' + esc(c.id) + '">' + ast.done + '/' + ast.total + '（' + ast.pct + '%）</span>' +
          '  </div>' +
          '  <div class="energy-bar" style="height:5px;margin-bottom:6px;"><div class="energy-fill" data-cl-bar="' + esc(c.id) + '" style="width:' + ast.pct + '%;background:' + (ast.pct === 100 ? "#45B684" : "#2F8EE5") + ';"></div></div>' +
          '  <div class="m6-checklist">' + c.actionItems.map(function (act, idx) {
              return (
                '<label class="m6-check-row' + (act.done ? " is-done" : "") + '">' +
                '  <input type="checkbox" data-m6-check="' + esc(c.id + "|" + idx) + '"' + (act.done ? " checked" : "") + ' />' +
                '  <span>' + esc(act.text) + '</span>' +
                '</label>'
              );
            }).join("") + '</div>' +
          '</div>'
        )
        : '';

      var tagsHtml = (c.tags || []).map(function (t) {
        var active = localState.tag === t;
        return '<button type="button" class="tag m6-tag-btn' + (active ? " tag-blue" : "") + '" data-m6-tag="' + esc(t) + '">#' + esc(t) + '</button>';
      }).join("");

      return (
        '<article class="m6-card' + (c.pinned ? " is-pinned" : "") + '" data-m6-card-id="' + esc(c.id) + '">' +
        '  <div class="m6-card-top">' +
        '    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
        '      <span class="tag ' + om.cls + '">' + esc(om.label) + '</span>' +
        '      <span class="tag tag-blue">' + esc(c.category || "通用方法论") + '</span>' +
        (c.pinned ? '<span class="tag tag-pink">已置顶</span>' : '') +
        '    </div>' +
        '    <button type="button" class="btn btn-icon btn-ghost m6-pin-btn' + (c.pinned ? " is-on" : "") + '" data-m6-pin="' + esc(c.id) + '" title="' + (c.pinned ? "取消置顶" : "置顶精选") + '" aria-label="置顶卡片">' + Chars.renderIcon("pin", { size: 14 }) + '</button>' +
        '  </div>' +
        '  <h3 class="m6-card-title">' + esc(c.title) + '</h3>' +
        '  <div class="m6-card-meta">' +
        (c.sourceTitle ? '来源：' + esc(c.sourceTitle) : '手动沉淀卡片') +
        (c.sourceAuthor ? '（' + esc(c.sourceAuthor) + '）' : '') +
        ' · ' + esc(c.savedAt || "") +
        (c.sourceUrl ? ' · <a href="' + esc(c.sourceUrl) + '" target="_blank" rel="noopener noreferrer" class="m6-src-link">原链接 ↗</a>' : '') +
        '  </div>' +
        (c.principle ? '<div class="m6-field"><strong>核心原理：</strong>' + esc(c.principle) + '</div>' : '') +
        (c.framework ? '<div class="m6-field"><strong>可复用框架：</strong>' + esc(c.framework) + '</div>' : '') +
        (c.pitfall ? '<div class="m6-field"><strong>避坑红线：</strong>' + esc(c.pitfall) + '</div>' : '') +
        (c.personalNote ? '<div class="m6-note-box"><strong>个人复盘笔记：</strong>' + esc(c.personalNote) + '</div>' : '') +
        checkListHtml +
        (tagsHtml ? '<div class="m6-card-tags">' + tagsHtml + '</div>' : '') +
        '  <div class="m6-card-foot">' +
        '    <div class="m6-foot-left">' +
        '      <button type="button" class="btn btn-ghost btn-sm" data-m6-edit="' + esc(c.id) + '">' + Chars.renderIcon("edit", { size: 12 }) + '<span>编辑</span></button>' +
        '      <button type="button" class="btn btn-door btn-sm" data-m6-send-m5="' + esc(c.id) + '">' + Chars.renderIcon("send", { size: 12 }) + '<span>送去 M5 选题</span></button>' +
        '    </div>' +
        '    <div class="m6-foot-right">' +
        '      <button type="button" class="btn btn-ghost btn-sm" data-m6-copy="' + esc(c.id) + '" title="复制 Markdown">' + Chars.renderIcon("copy", { size: 12 }) + '<span>复制</span></button>' +
        '      <button type="button" class="btn btn-ghost btn-sm" data-m6-export="' + esc(c.id) + '">导出 MD</button>' +
        '      <button type="button" class="btn btn-ghost btn-sm m6-del-btn" data-m6-del="' + esc(c.id) + '" aria-label="删除卡片">' + Chars.renderIcon("trash", { size: 12 }) + '</button>' +
        '    </div>' +
        '  </div>' +
        '</article>'
      );
    }).join("") + '</div>';
  }

  function render(container) {
    if (!container) return;
    var allCards = Store.listKnowledgeCards();

    // 分类计数
    var catCounts = {};
    var tagCounts = {};
    var demoCount = 0;
    allCards.forEach(function (c) {
      if (c.origin === "demo") demoCount++;
      var cat = c.category || "通用方法论";
      catCounts[cat] = (catCounts[cat] || 0) + 1;
      (c.tags || []).forEach(function (t) {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      });
    });
    if (localState.category !== "all" && !catCounts[localState.category]) {
      localState.category = "all";
    }
    if (localState.tag && !tagCounts[localState.tag]) {
      localState.tag = "";
    }

    var catTabsHtml =
      '<button type="button" class="m1-niche-pill' + (localState.category === "all" ? " is-active" : "") + '" data-m6-cat="all">全部分类<span class="m1-niche-cnt">' + allCards.length + '</span></button>' +
      Object.keys(catCounts).map(function (cat) {
        return '<button type="button" class="m1-niche-pill' + (localState.category === cat ? " is-active" : "") + '" data-m6-cat="' + esc(cat) + '">' + esc(cat) + '<span class="m1-niche-cnt">' + catCounts[cat] + '</span></button>';
      }).join("");

    var statuses = [
      { id: "all", label: "全部" },
      { id: "pinned", label: "已置顶" },
      { id: "user", label: "我的沉淀" },
      { id: "demo", label: "脱敏示例" },
      { id: "todo", label: "待办行动" },
      { id: "done", label: "行动已清零" }
    ];
    var statusTabsHtml = statuses.map(function (st) {
      return '<button type="button" class="pill-btn' + (localState.status === st.id ? " is-active" : "") + '" data-m6-status="' + st.id + '">' + st.label + '</button>';
    }).join("");

    var tagKeys = Object.keys(tagCounts).sort(function (a, b) { return tagCounts[b] - tagCounts[a]; }).slice(0, 14);
    var tagCloudHtml = tagKeys.length
      ? (
        '<div class="m6-tag-cloud" id="m6TagCloud">' +
        '  <span class="m6-tag-label">热门标签：</span>' +
        tagKeys.map(function (t) {
          var on = localState.tag === t;
          return '<button type="button" class="tag m6-tag-btn' + (on ? " tag-blue" : "") + '" data-m6-cloud-tag="' + esc(t) + '">#' + esc(t) + ' ' + tagCounts[t] + '</button>';
        }).join("") +
        (localState.tag ? '<button type="button" class="text-link-btn" id="btnM6ClearTag" style="font-size:11.5px;">清除标签</button>' : '') +
        '</div>'
      )
      : '';

    var filtered = getFilteredCards(allCards);

    container.innerHTML =
      '<section class="m6-hero">' +
      '  <div class="m6-hero-text">' +
      '    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '      <h2 class="m6-hero-title">个人知识库 · 方法沉淀与行动闭环</h2>' +
      '      <span class="tag tag-mint">跨领域通用卡片</span>' +
      '    </div>' +
      '    <p class="m6-hero-sub">集中管理从「03 拆解与模式决策」存入的 L3 知识卡片与手动新建卡片，支持编辑个人复盘笔记、逐条打钩追踪 L4 行动项、一键送去 M5 发散选题与 JSON/Markdown 双格式备份。</p>' +
      '  </div>' +
      '  <div class="m6-hero-actions">' +
      '    <button type="button" id="btnM6NewCard" class="btn btn-primary btn-sm">' + Chars.renderIcon("plus", { size: 14 }) + '<span>新建知识卡</span></button>' +
      '    <button type="button" id="btnM6ImportJson" class="btn btn-cream btn-sm">' + Chars.renderIcon("upload", { size: 14 }) + '<span>导入 JSON</span></button>' +
      '    <button type="button" id="btnM6ExportJson" class="btn btn-ghost btn-sm">' + Chars.renderIcon("download", { size: 14 }) + '<span>备份 JSON</span></button>' +
      '    <button type="button" id="btnM6ExportFilteredMd" class="btn btn-ghost btn-sm">' + Chars.renderIcon("file", { size: 14 }) + '<span>导出筛选 MD</span></button>' +
      '    <input type="file" id="m6JsonFileInput" accept=".json,application/json" style="display:none;" aria-hidden="true" />' +
      '  </div>' +
      '</section>' +

      '<div id="m6KpiStrip" class="kpi-strip m6-kpi-strip">' + buildKpiHtml(allCards) + '</div>' +

      '<section class="comic-card is-data m6-filter-box">' +
      '  <div class="m6-cat-row">' + catTabsHtml + '</div>' +
      '  <div class="m6-filter-row">' +
      '    <div class="seg-tabs" role="group" aria-label="知识卡片状态筛选">' + statusTabsHtml + '</div>' +
      '    <div class="m6-filter-right">' +
      '      <div class="m1-search-box">' +
      Chars.renderIcon("search", { size: 14, className: "m1-search-icon" }) +
      '        <input type="search" id="m6SearchInput" class="input m1-search-input" value="' + esc(localState.query) + '" placeholder="搜标题 / 原理 / 笔记 / 行动项 / 标签..." aria-label="搜索个人知识库" />' +
      '      </div>' +
      '      <select id="m6SortSelect" class="select" aria-label="知识卡片排序">' +
      '        <option value="pinned_latest"' + (localState.sort === "pinned_latest" ? " selected" : "") + '>置顶优先 · 最新</option>' +
      '        <option value="todo_first"' + (localState.sort === "todo_first" ? " selected" : "") + '>待办行动优先</option>' +
      '        <option value="category"' + (localState.sort === "category" ? " selected" : "") + '>按分类聚合</option>' +
      '      </select>' +
      '    </div>' +
      '  </div>' +
      tagCloudHtml +
      '  <div class="m6-demo-bar">' +
      '    <span id="m6MatchInfo" class="tag tag-cream tabular-nums">匹配 ' + filtered.length + ' / ' + allCards.length + ' 张</span>' +
      '    <div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      (demoCount > 0
        ? '<button type="button" id="btnM6ClearDemo" class="btn btn-ghost btn-sm" style="padding:4px 10px;font-size:11.5px;">清空脱敏示例（' + demoCount + '）</button>'
        : '') +
      '      <button type="button" id="btnM6RestoreDemo" class="btn btn-ghost btn-sm" style="padding:4px 10px;font-size:11.5px;">恢复 3 张示范卡</button>' +
      '    </div>' +
      '  </div>' +
      '</section>' +

      '<div id="m6CardGrid">' + buildCardsHtml(filtered, allCards.length) + '</div>' +

      '<div class="m3-boundary-note" style="margin-top:16px;">' +
      Chars.renderIcon("info", { size: 14 }) +
      '<span><strong>存储与全栈演进说明：</strong>当前全部知识卡片持久化保存在浏览器本地 <code>localStorage（smw-knowledge-base-v1）</code>，切换页面或刷新不会丢失；建议定期点击右上角「备份 JSON」。后续接入后端后将无缝切换至预留槽位 <code>' +
      esc((global.SMW_FULLSTACK_API_SLOT && global.SMW_FULLSTACK_API_SLOT.endpoints && global.SMW_FULLSTACK_API_SLOT.endpoints.knowledge) || "/api/knowledge") +
      '</code>。</span>' +
      '</div>' +

      '<div id="m6EditorMask" class="overlay-mask" hidden>' +
      '  <div class="modal-box m6-editor-modal" role="dialog" aria-modal="true" aria-labelledby="m6EditorTitle">' +
      '    <div class="card-head" style="margin-bottom:10px;">' +
      '      <h2 id="m6EditorTitle" class="card-title">新建知识卡片</h2>' +
      '      <button type="button" id="btnCloseM6Editor" class="btn btn-sm btn-icon btn-ghost" aria-label="关闭编辑弹窗">✕</button>' +
      '    </div>' +
      '    <form id="m6EditorForm" class="m6-editor-form">' +
      '      <div class="m6-form-grid">' +
      '        <label class="m6-form-label">卡片标题 *' +
      '          <input type="text" id="m6EditTitle" class="input" required placeholder="例如：面试项目追问排查模板" />' +
      '        </label>' +
      '        <label class="m6-form-label">所属分类' +
      '          <input type="text" id="m6EditCategory" class="input" placeholder="例如：经验复盘 / 能力校准" />' +
      '        </label>' +
      '      </div>' +
      '      <label class="m6-form-label">核心原理' +
      '        <textarea id="m6EditPrinciple" class="textarea" rows="2" placeholder="提炼事物背后的关键因果或判断逻辑..."></textarea>' +
      '      </label>' +
      '      <label class="m6-form-label">可复用框架' +
      '        <textarea id="m6EditFramework" class="textarea" rows="2" placeholder="例如：1. 明确目标 → 2. 拆解变量 → 3. 验证结果"></textarea>' +
      '      </label>' +
      '      <label class="m6-form-label">避坑红线' +
      '        <textarea id="m6EditPitfall" class="textarea" rows="2" placeholder="记录容易踩坑的误区或前提边界..."></textarea>' +
      '      </label>' +
      '      <label class="m6-form-label">个人复盘笔记（仅本人批注）' +
      '        <textarea id="m6EditNote" class="textarea" rows="2" placeholder="结合自己当前项目/经历写下心得或待验证想法..."></textarea>' +
      '      </label>' +
      '      <label class="m6-form-label">L4 行动清单（每行一条）' +
      '        <textarea id="m6EditActions" class="textarea" rows="3" placeholder="第 1 条可执行动作&#10;第 2 条可执行动作"></textarea>' +
      '      </label>' +
      '      <div class="m6-form-grid">' +
      '        <label class="m6-form-label">标签（逗号或空格分隔）' +
      '          <input type="text" id="m6EditTags" class="input" placeholder="复盘, 效率, 模板" />' +
      '        </label>' +
      '        <label class="m6-form-label">来源作品标题' +
      '          <input type="text" id="m6EditSourceTitle" class="input" placeholder="选填：如原视频/文章标题" />' +
      '        </label>' +
      '      </div>' +
      '      <div class="m6-form-grid">' +
      '        <label class="m6-form-label">来源作者' +
      '          <input type="text" id="m6EditSourceAuthor" class="input" placeholder="选填：如 @作者名" />' +
      '        </label>' +
      '        <label class="m6-form-label">来源链接' +
      '          <input type="text" id="m6EditSourceUrl" class="input" placeholder="选填：https://..." />' +
      '        </label>' +
      '      </div>' +
      '      <label style="display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:700;cursor:pointer;">' +
      '        <input type="checkbox" id="m6EditPinned" /> 置顶为精选卡片' +
      '      </label>' +
      '      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">' +
      '        <button type="button" id="btnCancelM6Editor" class="btn btn-ghost btn-sm">取消</button>' +
      '        <button type="submit" class="btn btn-primary btn-sm">保存卡片</button>' +
      '      </div>' +
      '    </form>' +
      '  </div>' +
      '</div>';

    bindEvents(container);
  }

  function refreshGridPartial(container) {
    var allCards = Store.listKnowledgeCards();
    var filtered = getFilteredCards(allCards);
    var gridEl = container.querySelector("#m6CardGrid");
    var infoEl = container.querySelector("#m6MatchInfo");
    var kpiEl = container.querySelector("#m6KpiStrip");
    if (kpiEl) kpiEl.innerHTML = buildKpiHtml(allCards);
    if (infoEl) infoEl.textContent = "匹配 " + filtered.length + " / " + allCards.length + " 张";
    if (gridEl) gridEl.innerHTML = buildCardsHtml(filtered, allCards.length);
    bindCardEvents(container);
  }

  function openEditor(container, cardOrNull) {
    var mask = container.querySelector("#m6EditorMask");
    if (!mask) return;
    localState.editorOpen = true;
    localState.editingCardId = cardOrNull ? cardOrNull.id : null;
    container.querySelector("#m6EditorTitle").textContent = cardOrNull ? "编辑知识卡片" : "新建知识卡片";
    container.querySelector("#m6EditTitle").value = cardOrNull ? (cardOrNull.title || "") : "";
    container.querySelector("#m6EditCategory").value = cardOrNull ? (cardOrNull.category || "") : "通用方法论";
    container.querySelector("#m6EditPrinciple").value = cardOrNull ? (cardOrNull.principle || "") : "";
    container.querySelector("#m6EditFramework").value = cardOrNull ? (cardOrNull.framework || "") : "";
    container.querySelector("#m6EditPitfall").value = cardOrNull ? (cardOrNull.pitfall || "") : "";
    container.querySelector("#m6EditNote").value = cardOrNull ? (cardOrNull.personalNote || "") : "";
    container.querySelector("#m6EditActions").value = cardOrNull && Array.isArray(cardOrNull.actionItems)
      ? cardOrNull.actionItems.map(function (a) { return a.text; }).join("\n")
      : "";
    container.querySelector("#m6EditTags").value = cardOrNull && Array.isArray(cardOrNull.tags) ? cardOrNull.tags.join(", ") : "";
    container.querySelector("#m6EditSourceTitle").value = cardOrNull ? (cardOrNull.sourceTitle || "") : "";
    container.querySelector("#m6EditSourceAuthor").value = cardOrNull ? (cardOrNull.sourceAuthor || "") : "";
    container.querySelector("#m6EditSourceUrl").value = cardOrNull ? (cardOrNull.sourceUrl || "") : "";
    container.querySelector("#m6EditPinned").checked = Boolean(cardOrNull && cardOrNull.pinned);
    mask.hidden = false;
    setTimeout(function () {
      var ti = container.querySelector("#m6EditTitle");
      if (ti) ti.focus();
    }, 40);
  }

  function closeEditor(container) {
    var mask = container.querySelector("#m6EditorMask");
    if (mask) mask.hidden = true;
    localState.editorOpen = false;
    localState.editingCardId = null;
  }

  function bindCardEvents(container) {
    var emptyM3 = container.querySelector("#btnM6EmptyGotoM3");
    if (emptyM3) emptyM3.addEventListener("click", function () { Modules.switchTo("m3"); });
    var emptyRestore = container.querySelector("#btnM6EmptyRestore");
    if (emptyRestore) {
      emptyRestore.addEventListener("click", function () {
        var added = Store.restoreDemoKnowledgeCards();
        global.SMW_APP.toast("已恢复 " + added + " 张脱敏示范卡", "ok");
        render(container);
      });
    }
    var resetBtn = container.querySelector("#btnM6ResetFilters");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        localState.category = "all";
        localState.status = "all";
        localState.tag = "";
        localState.query = "";
        render(container);
      });
    }

    container.querySelectorAll("[data-m6-pin]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-m6-pin");
        var res = Store.toggleKnowledgePin(id);
        if (res.ok) {
          global.SMW_APP.toast(res.card.pinned ? "已置顶精选卡片" : "已取消置顶", "ok");
          render(container);
        }
      });
    });

    container.querySelectorAll("[data-m6-check]").forEach(function (chk) {
      chk.addEventListener("change", function () {
        var parts = String(chk.getAttribute("data-m6-check") || "").split("|");
        if (parts.length !== 2) return;
        var cardId = parts[0];
        var idx = Number(parts[1]);
        var res = Store.toggleKnowledgeActionItem(cardId, idx);
        if (!res.ok) return;
        var labelRow = chk.closest(".m6-check-row");
        if (labelRow) labelRow.classList.toggle("is-done", res.done);
        var st = getActionStats(res.card);
        var statEl = container.querySelector('[data-cl-stat="' + cardId + '"]');
        var barEl = container.querySelector('[data-cl-bar="' + cardId + '"]');
        if (statEl) statEl.textContent = st.done + "/" + st.total + "（" + st.pct + "%）";
        if (barEl) {
          barEl.style.width = st.pct + "%";
          barEl.style.background = st.pct === 100 ? "#45B684" : "#2F8EE5";
        }
        var kpiEl = container.querySelector("#m6KpiStrip");
        if (kpiEl) kpiEl.innerHTML = buildKpiHtml(Store.listKnowledgeCards());
      });
    });

    container.querySelectorAll("[data-m6-tag]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var t = btn.getAttribute("data-m6-tag");
        localState.tag = localState.tag === t ? "" : t;
        render(container);
      });
    });

    container.querySelectorAll("[data-m6-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-m6-edit");
        var hit = Store.listKnowledgeCards().find(function (c) { return c.id === id; });
        if (hit) openEditor(container, hit);
      });
    });

    container.querySelectorAll("[data-m6-send-m5]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-m6-send-m5");
        var hit = Store.listKnowledgeCards().find(function (c) { return c.id === id; });
        if (!hit) return;
        var created = Store.addHotspot({
          platform: "douyin",
          title: hit.title,
          heatScore: 86,
          level: "新晋",
          niche: hit.category || "综合",
          angleHint: hit.framework || hit.principle,
          summary: hit.principle + (hit.personalNote ? "（个人批注：" + hit.personalNote + "）" : ""),
          tags: (hit.tags && hit.tags.length ? hit.tags : ["知识库联动"]).slice(0, 5),
          hookScript: hit.principle ? ("关于「" + hit.title + "」，记住这一个核心判断：" + hit.principle.slice(0, 38)) : "",
          beatOutline: (hit.actionItems && hit.actionItems.length)
            ? hit.actionItems.slice(0, 3).map(function (a, i) { return "步骤 " + (i + 1) + "：" + a.text; })
            : undefined,
          origin: "manual"
        });
        if (created) Store.sendHotspotToM5(created.id);
        Modules.switchTo("m5");
        global.SMW_APP.toast("已将知识卡送入 M5 发散选题", "ok");
      });
    });

    container.querySelectorAll("[data-m6-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-m6-copy");
        var hit = Store.listKnowledgeCards().find(function (c) { return c.id === id; });
        if (!hit) return;
        var md = Store.exportKnowledgeMarkdown(hit);
        copyTextSafe(md, function (ok) {
          global.SMW_APP.toast(ok ? "已复制 Markdown 到剪贴板" : "复制失败，请使用导出 MD 按钮", ok ? "ok" : "warn");
        });
      });
    });

    container.querySelectorAll("[data-m6-export]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-m6-export");
        var hit = Store.listKnowledgeCards().find(function (c) { return c.id === id; });
        if (!hit) return;
        downloadFile(safeFilename(hit.title) + ".md", "\uFEFF" + Store.exportKnowledgeMarkdown(hit), "text/markdown;charset=utf-8");
        global.SMW_APP.toast("已导出单张知识卡片 Markdown", "ok");
      });
    });

    container.querySelectorAll("[data-m6-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-m6-del");
        if (Store.removeKnowledgeCard(id)) {
          global.SMW_APP.toast("已删除该知识卡片", "ok");
          render(container);
        }
      });
    });
  }

  function bindEvents(container) {
    var newBtn = container.querySelector("#btnM6NewCard");
    if (newBtn) newBtn.addEventListener("click", function () { openEditor(container, null); });

    var importBtn = container.querySelector("#btnM6ImportJson");
    var fileInp = container.querySelector("#m6JsonFileInput");
    if (importBtn && fileInp) {
      importBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        fileInp.click();
      });
      fileInp.addEventListener("click", function (e) { e.stopPropagation(); });
      fileInp.addEventListener("change", function (e) {
        e.stopPropagation();
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          var res = Store.importKnowledgeJson(String(reader.result || ""));
          if (res.error) {
            global.SMW_APP.toast(res.error, "err");
          } else {
            global.SMW_APP.toast("导入完成：新增 " + res.added + " 张，去重跳过 " + res.duplicated + " 张", "ok");
            render(container);
          }
        };
        reader.readAsText(file, "UTF-8");
        e.target.value = "";
      });
    }

    var exportJsonBtn = container.querySelector("#btnM6ExportJson");
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener("click", function () {
        var payload = Store.exportKnowledgeJson();
        downloadFile("个人知识库备份_" + payload.total + "张.json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
        global.SMW_APP.toast("已导出 JSON 备份（" + payload.total + " 张）", "ok");
      });
    }

    var exportFilteredBtn = container.querySelector("#btnM6ExportFilteredMd");
    if (exportFilteredBtn) {
      exportFilteredBtn.addEventListener("click", function () {
        var list = getFilteredCards(Store.listKnowledgeCards());
        if (!list.length) {
          global.SMW_APP.toast("当前筛选无卡片可导出", "warn");
          return;
        }
        downloadFile("个人知识库_筛选导出_" + list.length + "张.md", "\uFEFF" + Store.exportKnowledgeMarkdown(list), "text/markdown;charset=utf-8");
        global.SMW_APP.toast("已导出筛选结果 Markdown（" + list.length + " 张）", "ok");
      });
    }

    container.querySelectorAll("[data-m6-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        localState.category = btn.getAttribute("data-m6-cat");
        render(container);
      });
    });
    container.querySelectorAll("[data-m6-status]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        localState.status = btn.getAttribute("data-m6-status");
        render(container);
      });
    });
    container.querySelectorAll("[data-m6-cloud-tag]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var t = btn.getAttribute("data-m6-cloud-tag");
        localState.tag = localState.tag === t ? "" : t;
        render(container);
      });
    });
    var clearTagBtn = container.querySelector("#btnM6ClearTag");
    if (clearTagBtn) {
      clearTagBtn.addEventListener("click", function () {
        localState.tag = "";
        render(container);
      });
    }

    var searchEl = container.querySelector("#m6SearchInput");
    if (searchEl) {
      searchEl.addEventListener("input", function (e) {
        localState.query = e.target.value;
        refreshGridPartial(container);
      });
    }

    var sortEl = container.querySelector("#m6SortSelect");
    if (sortEl) {
      sortEl.addEventListener("change", function (e) {
        localState.sort = e.target.value;
        refreshGridPartial(container);
      });
    }

    var clearDemoBtn = container.querySelector("#btnM6ClearDemo");
    if (clearDemoBtn) {
      clearDemoBtn.addEventListener("click", function () {
        var removed = Store.clearDemoKnowledgeCards();
        global.SMW_APP.toast("已清空 " + removed + " 张脱敏示例（你的个人沉淀均保留）", "ok");
        render(container);
      });
    }

    var restoreDemoBtn = container.querySelector("#btnM6RestoreDemo");
    if (restoreDemoBtn) {
      restoreDemoBtn.addEventListener("click", function () {
        var added = Store.restoreDemoKnowledgeCards();
        global.SMW_APP.toast(added > 0 ? "已补回 " + added + " 张脱敏示范卡" : "3 张示范卡已在库中", "ok");
        render(container);
      });
    }

    var mask = container.querySelector("#m6EditorMask");
    var closeBtn = container.querySelector("#btnCloseM6Editor");
    var cancelBtn = container.querySelector("#btnCancelM6Editor");
    if (closeBtn) closeBtn.addEventListener("click", function () { closeEditor(container); });
    if (cancelBtn) cancelBtn.addEventListener("click", function () { closeEditor(container); });
    if (mask) mask.addEventListener("click", function (e) { if (e.target === e.currentTarget) closeEditor(container); });

    var form = container.querySelector("#m6EditorForm");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var title = container.querySelector("#m6EditTitle").value.trim();
        if (!title) {
          global.SMW_APP.toast("请填写知识卡片标题", "warn");
          return;
        }
        var existingCard = localState.editingCardId
          ? Store.listKnowledgeCards().find(function (c) { return c.id === localState.editingCardId; })
          : null;
        var prevDoneMap = {};
        if (existingCard && Array.isArray(existingCard.actionItems)) {
          existingCard.actionItems.forEach(function (a) { prevDoneMap[a.text] = Boolean(a.done); });
        }
        var rawLines = container.querySelector("#m6EditActions").value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        var nextActions = rawLines.map(function (t) {
          return { text: t, done: Boolean(prevDoneMap[t]) };
        });
        var payload = {
          title: title,
          category: container.querySelector("#m6EditCategory").value.trim() || "通用方法论",
          principle: container.querySelector("#m6EditPrinciple").value.trim(),
          framework: container.querySelector("#m6EditFramework").value.trim(),
          pitfall: container.querySelector("#m6EditPitfall").value.trim(),
          personalNote: container.querySelector("#m6EditNote").value.trim(),
          actionItems: nextActions,
          tags: container.querySelector("#m6EditTags").value,
          sourceTitle: container.querySelector("#m6EditSourceTitle").value.trim(),
          sourceAuthor: container.querySelector("#m6EditSourceAuthor").value.trim(),
          sourceUrl: container.querySelector("#m6EditSourceUrl").value.trim(),
          pinned: container.querySelector("#m6EditPinned").checked
        };
        if (localState.editingCardId) {
          var upd = Store.updateKnowledgeCard(localState.editingCardId, payload);
          if (upd.ok) global.SMW_APP.toast("已保存卡片修改", "ok");
        } else {
          var sav = Store.saveKnowledgeCard(Object.assign({ origin: "user" }, payload));
          if (sav.saved) global.SMW_APP.toast("已新建知识卡片", "ok");
          else if (sav.duplicate) global.SMW_APP.toast("已存在同名同来源卡片（已去重）", "warn");
        }
        closeEditor(container);
        render(container);
      });
    }

    bindCardEvents(container);
  }

  Modules.register({
    id: "m6",
    viewId: "view-m6",
    topbarTitle: "个人知识库",
    topbarSubtitle: "M6 · 跨领域知识卡片沉淀、行动闭环与多格式导出",
    onEnter: render
  });
})(window);
