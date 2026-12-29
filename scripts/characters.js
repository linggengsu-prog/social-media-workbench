/* ==========================================================================
   童年卡通角色与经典道具 SVG 库（scripts/characters.js）
   设计：
   - 默认内置精致多色手绘粗描边内联 SVG（零外部依赖，file:// 永不裂图）。
   - 同时封装 renderAvatar(key, opts)：自动尝试读取 assets/characters/{key}.png，
     存在则升级显示高清贴纸，不存在或加载失败则毫秒级无感回退到内置 SVG。
   - 使用 data-asset-probe 机制避免控制台红字噪音？注意 <img> 在 file:// 下
     无文件仍可能产生加载失败回调，因此默认启用 svgMode，仅当用户在 URL 传
     ?stickers=png 或调用 enablePngStickers(true) 时尝试加载外部 PNG。
   ========================================================================== */

(function (global) {
  "use strict";

  var preferPng = false;
  try {
    var qs = new URLSearchParams(global.location.search || "");
    if (qs.get("stickers") === "png") preferPng = true;
    if (global.localStorage && localStorage.getItem("smw-stickers") === "png") preferPng = true;
  } catch (e) {}

  var INK = "#1F1D2B";

  var SVG_MAP = {
    /* 哆啦A梦：圆润蓝白猫型机器人笑脸 */
    "doraemon": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<circle cx="32" cy="32" r="27" fill="#0095E8" stroke="' + INK + '" stroke-width="3.2"/>' +
        '<ellipse cx="32" cy="37" rx="22" ry="19" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<ellipse cx="25" cy="21" rx="6.2" ry="7.6" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<ellipse cx="39" cy="21" rx="6.2" ry="7.6" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<circle cx="27.2" cy="22" r="2.2" fill="' + INK + '"/>' +
        '<circle cx="36.8" cy="22" r="2.2" fill="' + INK + '"/>' +
        '<circle cx="28" cy="21" r="0.8" fill="#FFFFFF"/>' +
        '<circle cx="37.6" cy="21" r="0.8" fill="#FFFFFF"/>' +
        '<circle cx="32" cy="29" r="4.5" fill="#FF4D4F" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<circle cx="30.5" cy="27.5" r="1.2" fill="#FFFFFF"/>' +
        '<path d="M32 33.5V45" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M19 41C24 49 40 49 45 41" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M11 33L22 35M10 38L21 38M12 43L22 41" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M53 33L42 35M54 38L43 38M52 43L42 41" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>' +
        '<rect x="13" y="51" width="38" height="6" rx="3" fill="#FF4D4F" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<circle cx="32" cy="54" r="5" fill="#FFD43B" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<line x1="27.5" y1="53" x2="36.5" y2="53" stroke="' + INK + '" stroke-width="1.6"/>' +
        '<circle cx="32" cy="55.6" r="1.2" fill="' + INK + '"/>' +
        '</svg>'
      );
    },

    /* 铃铛 */
    "doraemon-bell": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<rect x="8" y="14" width="48" height="10" rx="5" fill="#FF4D4F" stroke="' + INK + '" stroke-width="3"/>' +
        '<circle cx="32" cy="36" r="20" fill="#FFD43B" stroke="' + INK + '" stroke-width="3.2"/>' +
        '<path d="M13 31H51" stroke="' + INK + '" stroke-width="2.8" stroke-linecap="round"/>' +
        '<path d="M14 35H50" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="32" cy="43" r="4.2" fill="' + INK + '"/>' +
        '<line x1="32" y1="45" x2="32" y2="55" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M21 25C24 21 29 20 34 21" stroke="#FFF9DB" stroke-width="3" stroke-linecap="round"/>' +
        '</svg>'
      );
    },

    /* 粉色任意门 */
    "doraemon-door": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<rect x="12" y="6" width="40" height="52" rx="4" fill="#FF6B8B" stroke="' + INK + '" stroke-width="3.2"/>' +
        '<rect x="18" y="12" width="28" height="44" rx="2" fill="#FF8FA3" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<rect x="22" y="17" width="20" height="35" rx="1.5" fill="#D0EBFF" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M22 42L32 34L42 40V52H22V42Z" fill="#74C0FC"/>' +
        '<circle cx="37" cy="24" r="3.2" fill="#FFD43B"/>' +
        '<circle cx="43" cy="36" r="2.6" fill="#FFD43B" stroke="' + INK + '" stroke-width="1.8"/>' +
        '</svg>'
      );
    },

    /* 四次元口袋 */
    "doraemon-pocket": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<rect x="6" y="10" width="52" height="46" rx="14" fill="#0095E8" stroke="' + INK + '" stroke-width="3.2"/>' +
        '<path d="M12 24C12 18 20 15 32 15C44 15 52 18 52 24V30C52 44 43 52 32 52C21 52 12 44 12 30V24Z" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<path d="M17 31H47C47 41 40 47 32 47C24 47 17 41 17 31Z" fill="#F1F7FC" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/>' +
        '<circle cx="25" cy="24" r="2.5" fill="#FFD43B" stroke="' + INK + '" stroke-width="1.6"/>' +
        '<circle cx="39" cy="22" r="2" fill="#FF6B8B"/>' +
        '<path d="M32 19L33.2 22.5L36.5 23.5L33.2 24.5L32 28L30.8 24.5L27.5 23.5L30.8 22.5Z" fill="#FFD43B" stroke="' + INK + '" stroke-width="1.2"/>' +
        '</svg>'
      );
    },

    /* 竹蜻蜓 */
    "doraemon-copter": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<ellipse cx="32" cy="18" rx="25" ry="5.5" fill="#FFD43B" stroke="' + INK + '" stroke-width="3"/>' +
        '<line x1="12" y1="18" x2="27" y2="18" stroke="#FFF9DB" stroke-width="2.2" stroke-linecap="round"/>' +
        '<line x1="37" y1="18" x2="52" y2="18" stroke="#FFF9DB" stroke-width="2.2" stroke-linecap="round"/>' +
        '<rect x="29" y="18" width="6" height="27" rx="3" fill="#FFD43B" stroke="' + INK + '" stroke-width="2.8"/>' +
        '<path d="M22 47C22 42 26.5 40 32 40C37.5 40 42 42 42 47V50H22V47Z" fill="#FF922B" stroke="' + INK + '" stroke-width="2.8"/>' +
        '<circle cx="32" cy="17" r="4" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2.2"/>' +
        '</svg>'
      );
    },

    /* 蜡笔小新：粗眉元气脸 */
    "shinchan": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M12 24C12 12 22 7 34 7C47 7 54 14 54 25V31H12V24Z" fill="' + INK + '"/>' +
        '<path d="M12 26C10 26 8 30 9 35C10 39 12 40 14 39" fill="#FFDFC4" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<path d="M14 26C14 19 23 15 35 16C46 17 53 23 53 33C53 43 50 51 40 53C27 56 14 50 14 38C14 34 14 29 14 26Z" fill="#FFDFC4" stroke="' + INK + '" stroke-width="3"/>' +
        '<ellipse cx="44" cy="40" rx="5.5" ry="4" fill="#FFA8A8" opacity="0.72"/>' +
        '<ellipse cx="21" cy="41" rx="4.5" ry="3.2" fill="#FFA8A8" opacity="0.6"/>' +
        '<path d="M18 22L28 24" stroke="' + INK + '" stroke-width="5.2" stroke-linecap="round"/>' +
        '<path d="M35 24L47 21" stroke="' + INK + '" stroke-width="5.2" stroke-linecap="round"/>' +
        '<ellipse cx="24" cy="33" rx="3.4" ry="4.2" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2"/>' +
        '<ellipse cx="40" cy="33" rx="3.4" ry="4.2" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="24.6" cy="33.5" r="2.2" fill="' + INK + '"/>' +
        '<circle cx="39.4" cy="33.5" r="2.2" fill="' + INK + '"/>' +
        '<path d="M29 45C31 48 36 48 38 45" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" fill="#FF4D4F"/>' +
        '<rect x="19" y="52" width="26" height="8" rx="4" fill="#FF4D4F" stroke="' + INK + '" stroke-width="2.4"/>' +
        '</svg>'
      );
    },

    /* 蜡笔小新歪头疑惑（M3 样本<3保护卡） */
    "shinchan-confused": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<g transform="rotate(-8 32 34)">' +
        '<path d="M12 24C12 13 21 8 33 8C45 8 52 15 52 25V31H12V24Z" fill="' + INK + '"/>' +
        '<path d="M13 27C13 20 22 16 34 17C45 18 51 24 51 34C51 44 47 51 37 53C24 55 13 49 13 38V27Z" fill="#FFDFC4" stroke="' + INK + '" stroke-width="3"/>' +
        '<path d="M18 22L27 26" stroke="' + INK + '" stroke-width="4.8" stroke-linecap="round"/>' +
        '<path d="M34 25L45 20" stroke="' + INK + '" stroke-width="4.8" stroke-linecap="round"/>' +
        '<circle cx="23.5" cy="34" r="3" fill="' + INK + '"/>' +
        '<circle cx="38.5" cy="34" r="3" fill="' + INK + '"/>' +
        '<circle cx="32" cy="45" r="2.6" fill="#FF6B8B" stroke="' + INK + '" stroke-width="2"/>' +
        '</g>' +
        '<circle cx="53" cy="14" r="8" fill="#FFD600" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<text x="53" y="18" text-anchor="middle" font-size="11" font-weight="900" fill="' + INK + '">?</text>' +
        '</svg>'
      );
    },

    /* 巧克比星盒 */
    "shinchan-chocobi": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<polygon points="32,6 56,20 56,44 32,58 8,44 8,20" fill="#20C997" stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round"/>' +
        '<polygon points="32,14 48,23.5 48,40.5 32,50 16,40.5 16,23.5" fill="#FF6B8B" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<polygon points="32,19 35.4,28 45,28.5 37.5,34.4 39.8,43.5 32,38.4 24.2,43.5 26.5,34.4 19,28.5 28.6,28" fill="#FFD600" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
        '</svg>'
      );
    },

    /* 动感超人勋章 */
    "shinchan-hero": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<polygon points="32,4 39.5,20 57,22 44,34 47.5,52 32,43 16.5,52 20,34 7,22 24.5,20" fill="#FFD600" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="30" r="13" fill="#FF4D4F" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<path d="M26 30L31 21L38 30L33 39Z" fill="#0095E8" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="30" r="3" fill="#FFFFFF"/>' +
        '</svg>'
      );
    },

    /* 樱桃小丸子：锯齿刘海笑脸 */
    "maruko": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M10 34C10 16 19 8 32 8C45 8 54 16 54 34V43C54 47 50 49 46 49H18C14 49 10 47 10 43V34Z" fill="' + INK + '"/>' +
        '<circle cx="32" cy="36" r="18" fill="#FFE6D5" stroke="' + INK + '" stroke-width="2.8"/>' +
        '<path d="M14 29L18 22L22 28L26 21L31 28L35 20L39 28L44 21L49 29C49 16 42 10 32 10C22 10 14 16 14 29Z" fill="' + INK + '"/>' +
        '<ellipse cx="20" cy="39" rx="4.2" ry="2.8" fill="#FF8FA3" opacity="0.8"/>' +
        '<ellipse cx="44" cy="39" rx="4.2" ry="2.8" fill="#FF8FA3" opacity="0.8"/>' +
        '<circle cx="24" cy="34" r="2.8" fill="' + INK + '"/>' +
        '<circle cx="40" cy="34" r="2.8" fill="' + INK + '"/>' +
        '<path d="M27 42C29 46 35 46 37 42" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M20 51H44L47 59H17L20 51Z" fill="#E63946" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path d="M25 51H39L36 56H28L25 51Z" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2"/>' +
        '</svg>'
      );
    },

    /* 小丸子经典额头竖黑线冒冷汗（M2 脏数据隔离卡） */
    "maruko-sweat": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M10 34C10 16 19 8 32 8C45 8 54 16 54 34V43C54 47 50 49 46 49H18C14 49 10 47 10 43V34Z" fill="' + INK + '"/>' +
        '<circle cx="32" cy="36" r="18" fill="#EEF2FF" stroke="' + INK + '" stroke-width="2.8"/>' +
        '<path d="M14 29L19 22L23 28L28 21L33 28L38 21L43 28L49 29C49 16 42 10 32 10C22 10 14 16 14 29Z" fill="' + INK + '"/>' +
        '<path d="M20 20V31M25 18V30M30 18V29M35 18V30M40 19V30M45 21V31" stroke="#3B4261" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M21 37H27" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M37 37H43" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M27 45C29.5 42.5 34.5 42.5 37 45" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M51 20C51 20 57 28 57 32C57 35.3 54.3 38 51 38C47.7 38 45 35.3 45 32C45 28 51 20 51 20Z" fill="#74C0FC" stroke="' + INK + '" stroke-width="2.2"/>' +
        '</svg>'
      );
    },

    /* 小红花印章（M4 归因标记 & M5 手账盖章） */
    "maruko-flower": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<circle cx="32" cy="17" r="10" fill="#FF4D4F" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<circle cx="46" cy="28" r="10" fill="#FF4D4F" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<circle cx="41" cy="45" r="10" fill="#FF4D4F" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<circle cx="23" cy="45" r="10" fill="#FF4D4F" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<circle cx="18" cy="28" r="10" fill="#FF4D4F" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<circle cx="32" cy="32" r="10.5" fill="#FFE066" stroke="' + INK + '" stroke-width="2.8"/>' +
        '<circle cx="28.5" cy="30.5" r="1.6" fill="' + INK + '"/>' +
        '<circle cx="35.5" cy="30.5" r="1.6" fill="' + INK + '"/>' +
        '<path d="M28.5 35C30 37.5 34 37.5 35.5 35" stroke="' + INK + '" stroke-width="1.9" stroke-linecap="round"/>' +
        '</svg>'
      );
    },

    /* 小丸子小黄帽 */
    "maruko-hat": function () {
      return (
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M16 36C16 20 23 13 32 13C41 13 48 20 48 36H16Z" fill="#FFE066" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="7" y="36" width="50" height="10" rx="5" fill="#FFD43B" stroke="' + INK + '" stroke-width="3"/>' +
        '<path d="M16 32H48" stroke="#E63946" stroke-width="4"/>' +
        '<circle cx="32" cy="12" r="3.2" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2"/>' +
        '</svg>'
      );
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
    var svgHtml = getSvg(key);

    if (preferPng) {
      return (
        '<span class="char-avatar' + cls + '" style="width:' + size + 'px;height:' + size + 'px;"' + title + '>' +
        '<img src="assets/characters/' + key + '.png" alt="' + (opts.alt || key) + '" ' +
        'style="width:100%;height:100%;object-fit:contain;" ' +
        'onerror="this.style.display=\'none\';if(this.nextElementSibling){this.nextElementSibling.style.display=\'inline-flex\';}" />' +
        '<span class="char-svg-fallback" style="display:none;width:100%;height:100%;align-items:center;justify-content:center;">' + svgHtml + '</span>' +
        '</span>'
      );
    }

    return (
      '<span class="char-avatar' + cls + '" style="width:' + size + 'px;height:' + size + 'px;"' + title + '>' +
      svgHtml +
      '</span>'
    );
  }

  global.SMW_Characters = {
    getSvg: getSvg,
    renderAvatar: renderAvatar,
    enablePngStickers: function (flag) { preferPng = Boolean(flag); },
    keys: Object.keys(SVG_MAP)
  };
})(window);
