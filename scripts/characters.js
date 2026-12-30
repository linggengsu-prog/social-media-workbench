/* ==========================================================================
   角色贴纸、细线矢量图标与手账装饰组件（scripts/characters.js）
   v3.0 卡通动漫手账版：
   - 默认启用高还原透明 PNG 贴纸（assets/characters/*.png），加载失败自动无感回退内联 SVG
   - 统一 1.65px 细线矢量 SVG 图标库（淘汰 Emoji 替代功能图标）
   - 内置丝带勋章、金色小皇冠、四角星闪光等手账灵魂装饰原语
   ========================================================================== */

(function (global) {
  "use strict";

  var preferPng = true;
  try {
    var qs = new URLSearchParams(global.location.search || "");
    if (qs.get("stickers") === "svg") preferPng = false;
  } catch (e) {}

  var PNG_AVAILABLE = {
    "doraemon": true,
    "shinchan": true,
    "maruko": true,
    "maruko-sweat": true
  };

  /* -------------------- 统一 1.65px 细线矢量图标库 -------------------- */
  var ICONS = {
    "grid": '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    "spark": '<path d="M12 3v3.5M12 17.5V21M4.9 4.9l2.5 2.5M16.6 16.6l2.5 2.5M3 12h3.5M17.5 12H21M19.1 4.9l-2.5 2.5M7.4 16.6l-2.5 2.5"/><circle cx="12" cy="12" r="3"/>',
    "upload": '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    "compass": '<circle cx="12" cy="12" r="9"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/>',
    "star": '<polygon points="12 2.5 14.9 8.6 21.5 9.5 16.7 14.1 17.9 20.6 12 17.5 6.1 20.6 7.3 14.1 2.5 9.5 9.1 8.6 12 2.5"/>',
    "chart": '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-3.5"/>',
    "send": '<path d="M22 2 11 13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    "shield": '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    "cpu": '<rect x="5" y="5" width="14" height="14" rx="3"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
    "lock": '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    "unlock": '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
    "check": '<path d="m5 12 4.5 4.5L19 7"/>',
    "x": '<path d="M18 6 6 18M6 6l12 12"/>',
    "menu": '<path d="M4 7h16M4 12h16M4 17h16"/>',
    "panel": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    "file": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    "download": '<path d="M12 3v12m0 0-4-4m4 4 4-4M5 20h14"/>',
    "refresh": '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    "info": '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    "arrow-right": '<path d="M5 12h14m0 0-5-5m5 5-5 5"/>',
    "search": '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    "trash": '<path d="M4 7h16M9 7V4h6v3M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13"/>',
    "book": '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 7h7M9 11h5"/>',
    "pin": '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 1 1 0 0 0 0-2H8a1 1 0 0 0 0 2 1 1 0 0 1 1 1z"/>',
    "edit": '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>',
    "copy": '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'
  };

  function renderIcon(name, opts) {
    opts = opts || {};
    var size = opts.size || 16;
    var cls = opts.className ? " " + opts.className : "";
    var body = ICONS[name] || ICONS["star"];
    return '<svg class="ui-icon' + cls + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  /* -------------------- 手账灵魂装饰原语 -------------------- */
  function renderCrown() {
    return (
      '<svg class="crown-topper" viewBox="0 0 116 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path d="M18 22L22 28L12 37L38 35L35 23L18 22Z" fill="#F69BB5" stroke="#B65B76" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M98 22L94 28L104 37L78 35L81 23L98 22Z" fill="#F69BB5" stroke="#B65B76" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M58 2V9M36 9L41 14M80 9L75 14" stroke="#F5B82E" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M32 36L27 18L44 26L58 11L72 26L89 18L84 36H32Z" fill="#FFD966" stroke="#B67E1E" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M34 32H82" stroke="#F0A526" stroke-width="2.2" stroke-linecap="round"/>' +
      '<circle cx="27" cy="17" r="2.8" fill="#FFF3B0" stroke="#B67E1E" stroke-width="1.6"/>' +
      '<circle cx="58" cy="10" r="3.2" fill="#FFF3B0" stroke="#B67E1E" stroke-width="1.6"/>' +
      '<circle cx="89" cy="17" r="2.8" fill="#FFF3B0" stroke="#B67E1E" stroke-width="1.6"/>' +
      '<path d="M58 21L60 25L64 25.5L61 28L62 32L58 30L54 32L55 28L52 25.5L56 25L58 21Z" fill="#FF7B9C"/>' +
      '<path d="M12 12L13.5 16L17.5 17.5L13.5 19L12 23L10.5 19L6.5 17.5L10.5 16L12 12Z" fill="#FFE066" stroke="#C7962B" stroke-width="1"/>' +
      '<path d="M104 11L105.5 14.5L109 16L105.5 17.5L104 21L102.5 17.5L99 16L102.5 14.5L104 11Z" fill="#FFE066" stroke="#C7962B" stroke-width="1"/>' +
      '</svg>'
    );
  }

  function renderSakuraDecor(size) {
    size = size || 22;
    return (
      '<svg class="sakura-deco" width="' + size + '" height="' + size + '" viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<path d="M16 4C18.5 4 20 8.5 18 13C22.5 11.5 26.5 13 26.5 16C26.5 19 22 20.5 18 18.5C20 23 18.5 27.5 16 27.5C13.5 27.5 12 23 14 18.5C10 20.5 5.5 19 5.5 16C5.5 13 9.5 11.5 14 13C12 8.5 13.5 4 16 4Z" fill="#FFD1DE" stroke="#DE8EA6" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<circle cx="16" cy="16" r="2.6" fill="#FFE38A" stroke="#D1A13D" stroke-width="1.1"/>' +
      '</svg>'
    );
  }

  /* 手账线圈笔记本 + 斜放红笔高清矢量图标 */
  function renderNotebookIcon(size) {
    size = size || 34;
    return (
      '<svg class="notebook-deco" width="' + size + '" height="' + size + '" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<g transform="rotate(-10 22 24)">' +
      '<rect x="13" y="8" width="24" height="31" rx="2.5" fill="#E8CD96" stroke="#6E4E38" stroke-width="2"/>' +
      '<rect x="10" y="6" width="24" height="31" rx="2.5" fill="#FFF6D6" stroke="#6E4E38" stroke-width="2"/>' +
      '<line x1="16" y1="15" x2="29" y2="15" stroke="#B68B64" stroke-width="1.5" stroke-linecap="round"/>' +
      '<line x1="16" y1="21" x2="29" y2="21" stroke="#B68B64" stroke-width="1.5" stroke-linecap="round"/>' +
      '<line x1="16" y1="27" x2="26" y2="27" stroke="#B68B64" stroke-width="1.5" stroke-linecap="round"/>' +
      '<path d="M7.5 12h4.5M7.5 18h4.5M7.5 24h4.5M7.5 30h4.5" stroke="#6E4E38" stroke-width="2.1" stroke-linecap="round"/>' +
      '</g>' +
      '<g transform="rotate(36 33 27)">' +
      '<rect x="30" y="12" width="6.2" height="22" rx="1.6" fill="#E86A78" stroke="#6E4E38" stroke-width="1.8"/>' +
      '<rect x="30" y="11" width="6.2" height="4.2" rx="1" fill="#F9B8C2" stroke="#6E4E38" stroke-width="1.4"/>' +
      '<path d="M30 34L33.1 40L36.2 34H30Z" fill="#FFE7C4" stroke="#6E4E38" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M32 38L33.1 40L34.2 38H32Z" fill="#6E4E38"/>' +
      '</g>' +
      '</svg>'
    );
  }

  function renderSparkle(size, color) {
    size = size || 16;
    color = color || "#FFE066";
    return (
      '<svg class="sparkle-deco" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" fill="' + color + '" stroke="#5B7390" stroke-width="1.6" stroke-linejoin="round"/>' +
      '</svg>'
    );
  }

  /* 飘尾丝带勋章（96红 / 93粉 / 91金） */
  function renderRibbonMedal(score, rankIdx) {
    var palettes = [
      { ring: "#EF7B6C", fill: "#FFD7CE", text: "#7F2920", ribbon: "#E86658", stroke: "#9F4035" },
      { ring: "#F18FA6", fill: "#FFE1E8", text: "#852D46", ribbon: "#E97390", stroke: "#9E4058" },
      { ring: "#F1C453", fill: "#FFF4CC", text: "#78530E", ribbon: "#E5B13A", stroke: "#9C711B" }
    ];
    var p = palettes[rankIdx % 3];
    return (
      '<span class="ribbon-medal" aria-label="热度分 ' + score + '">' +
      '<svg viewBox="0 0 46 52" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M15 29L10 49L18 44.5L22.5 50L23 30Z" fill="' + p.ribbon + '" stroke="' + p.stroke + '" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M31 29L36 49L28 44.5L23.5 50L23 30Z" fill="' + p.ribbon + '" stroke="' + p.stroke + '" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<circle cx="23" cy="21" r="17" fill="' + p.ring + '" stroke="' + p.stroke + '" stroke-width="1.8"/>' +
      '<circle cx="23" cy="21" r="13" fill="' + p.fill + '" stroke="' + p.stroke + '" stroke-width="1.3" stroke-dasharray="2.5 2"/>' +
      '<text x="23" y="25.5" text-anchor="middle" font-size="13.5" font-weight="800" fill="' + p.text + '" style="font-variant-numeric:tabular-nums;">' + score + '</text>' +
      '</svg>' +
      '</span>'
    );
  }

  /* -------------------- 道具图标（柔和描边 SVG 兜底） -------------------- */
  var INK = "#3B4D63";
  var SVG_MAP = {
    "doraemon": function () {
      return '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<circle cx="32" cy="32" r="26" fill="#2B95E5" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<ellipse cx="32" cy="37" rx="21" ry="18" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2"/>' +
        '<ellipse cx="25.5" cy="22" rx="6" ry="7.2" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2"/>' +
        '<ellipse cx="38.5" cy="22" rx="6" ry="7.2" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="27" cy="22.5" r="2" fill="' + INK + '"/><circle cx="37" cy="22.5" r="2" fill="' + INK + '"/>' +
        '<circle cx="32" cy="29.5" r="4" fill="#EF5B5B" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M32 33.5V44M19 40C24 47 40 47 45 40" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>' +
        '<rect x="15" y="50" width="34" height="5.5" rx="2.7" fill="#EF5B5B" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<circle cx="32" cy="53" r="4.5" fill="#FFD966" stroke="' + INK + '" stroke-width="1.8"/></svg>';
    },
    "doraemon-bell": function () {
      return '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<rect x="10" y="15" width="44" height="9" rx="4.5" fill="#EF6B6B" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<circle cx="32" cy="36" r="19" fill="#FFD966" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<path d="M14 32H50" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
        '<circle cx="32" cy="42" r="3.8" fill="' + INK + '"/><line x1="32" y1="45" x2="32" y2="54" stroke="' + INK + '" stroke-width="2.4"/></svg>';
    },
    "doraemon-door": function () {
      return '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<rect x="14" y="7" width="36" height="50" rx="4" fill="#FF8FA3" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<rect x="20" y="13" width="24" height="40" rx="2" fill="#D8F0FF" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<circle cx="40" cy="35" r="2.6" fill="#FFD966" stroke="' + INK + '" stroke-width="1.6"/></svg>';
    },
    "doraemon-pocket": function () {
      return '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<rect x="8" y="10" width="48" height="44" rx="14" fill="#5DB2FF" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<path d="M14 26H50C50 40 42 48 32 48C22 48 14 40 14 26Z" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M19 31H45C45 39 39 44 32 44C25 44 19 39 19 31Z" fill="#EAF5FF" stroke="' + INK + '" stroke-width="1.8"/></svg>';
    },
    "doraemon-copter": function () {
      return '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<ellipse cx="32" cy="18" rx="24" ry="5" fill="#FFD966" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<rect x="29" y="18" width="6" height="26" rx="3" fill="#FFD966" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M23 47C23 42 27 40 32 40C37 40 41 42 41 47V50H23V47Z" fill="#FFA94D" stroke="' + INK + '" stroke-width="2.2"/></svg>';
    },
    "shinchan": function () { return SVG_MAP["doraemon"](); },
    "shinchan-confused": function () { return SVG_MAP["doraemon-bell"](); },
    "shinchan-chocobi": function () {
      return '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<polygon points="32,7 54,19.5 54,44.5 32,57 10,44.5 10,19.5" fill="#63D2A2" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<polygon points="32,16 36,27 47,27.5 38,34 41,45 32,39 23,45 26,34 17,27.5 28,27" fill="#FFD966" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    },
    "shinchan-hero": function () { return renderCrown(); },
    "maruko": function () { return SVG_MAP["doraemon"](); },
    "maruko-sweat": function () { return SVG_MAP["doraemon"](); },
    "maruko-flower": function () {
      return '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<circle cx="32" cy="18" r="9.5" fill="#FF8FA3" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="45" cy="28" r="9.5" fill="#FF8FA3" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="40" cy="44" r="9.5" fill="#FF8FA3" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="24" cy="44" r="9.5" fill="#FF8FA3" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="19" cy="28" r="9.5" fill="#FF8FA3" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="32" cy="32" r="9.5" fill="#FFE066" stroke="' + INK + '" stroke-width="2.2"/></svg>';
    },
    "maruko-hat": function () {
      return '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M16 36C16 20 23 13 32 13C41 13 48 20 48 36H16Z" fill="#FFE066" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<rect x="8" y="36" width="48" height="9" rx="4.5" fill="#FFD966" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<path d="M16 32H48" stroke="#E86658" stroke-width="3.5"/></svg>';
    }
  };

  function getSvg(key) {
    var fn = SVG_MAP[key] || SVG_MAP["doraemon"];
    return fn();
  }

  function renderAvatar(key, opts) {
    opts = opts || {};
    var size = opts.size || 36;
    var cls = opts.className ? " " + opts.className : "";
    var title = opts.title ? ' title="' + opts.title + '"' : "";

    // 若为 4 张高清透明角色贴纸且 preferPng 开启，优先渲染 PNG，失败无感回退 SVG
    var pngKey = key;
    if (key === "shinchan-confused") pngKey = "maruko-sweat";
    if (preferPng && PNG_AVAILABLE[pngKey]) {
      return (
        '<span class="char-avatar' + cls + '" style="width:' + size + 'px;height:' + size + 'px;"' + title + '>' +
        '<img src="assets/characters/' + pngKey + '.png" alt="' + (opts.alt || pngKey) + '" ' +
        'style="width:100%;height:100%;object-fit:contain;display:block;" ' +
        'onerror="this.style.display=\'none\';if(this.nextElementSibling){this.nextElementSibling.style.display=\'inline-flex\';}" />' +
        '<span class="char-svg-fallback" style="display:none;width:100%;height:100%;align-items:center;justify-content:center;">' + getSvg(key) + '</span>' +
        '</span>'
      );
    }

    return (
      '<span class="char-avatar' + cls + '" style="width:' + size + 'px;height:' + size + 'px;"' + title + '>' +
      getSvg(key) +
      '</span>'
    );
  }

  global.SMW_Characters = {
    getSvg: getSvg,
    renderAvatar: renderAvatar,
    renderIcon: renderIcon,
    renderCrown: renderCrown,
    renderSakuraDecor: renderSakuraDecor,
    renderNotebookIcon: renderNotebookIcon,
    renderSparkle: renderSparkle,
    renderRibbonMedal: renderRibbonMedal,
    enablePngStickers: function (flag) { preferPng = Boolean(flag); },
    keys: Object.keys(SVG_MAP)
  };
})(window);
