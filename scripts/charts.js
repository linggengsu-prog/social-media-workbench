/* ==========================================================================
   纯原生零外网依赖 SVG 图表引擎（scripts/charts.js）
   设计原则（装饰在壳、数据在芯）：
   - 纯白高对比底色、干净坐标轴、等宽对齐数字（tabular-nums）
   - 严禁背景网点/贴纸干扰阅读；内置统一悬停 Tooltip
   ========================================================================== */

(function (global) {
  "use strict";

  var tooltipEl = null;

  function ensureTooltip() {
    if (tooltipEl) return tooltipEl;
    tooltipEl = document.createElement("div");
    tooltipEl.className = "chart-tooltip";
    tooltipEl.hidden = true;
    document.body.appendChild(tooltipEl);
    return tooltipEl;
  }

  function showTooltip(evt, html) {
    var tip = ensureTooltip();
    tip.innerHTML = html;
    tip.hidden = false;
    var x = (evt.clientX || 0) + 14;
    var y = (evt.clientY || 0) + 14;
    if (x + 240 > window.innerWidth) x = Math.max(12, evt.clientX - 230);
    if (y + 120 > window.innerHeight) y = Math.max(12, evt.clientY - 100);
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }

  function hideTooltip() {
    if (tooltipEl) tooltipEl.hidden = true;
  }

  function escapeHtml(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /* -------------------- 1. M3 五维白盒评分雷达图（支持双博主叠图对比） -------------------- */
  function renderRadarChart(container, dimensions, compareOpts) {
    if (!container) return;
    if (!Array.isArray(dimensions) || dimensions.length < 3) {
      container.innerHTML = '<div class="chart-empty">暂无足够维度数据</div>';
      return;
    }

    var n = dimensions.length;
    var hasCompare = Boolean(
      compareOpts && Array.isArray(compareOpts.dimensions) && compareOpts.dimensions.length === n
    );

    var w = 440, h = hasCompare ? 314 : 290, cx = 220, cy = hasCompare ? 174 : 152, maxR = 86;

    function pointAt(idx, ratio) {
      var angle = (-Math.PI / 2) + (idx * 2 * Math.PI / n);
      return {
        x: cx + Math.cos(angle) * maxR * ratio,
        y: cy + Math.sin(angle) * maxR * ratio
      };
    }

    var gridSvg = "";
    [0.25, 0.5, 0.75, 1].forEach(function (lvl) {
      var pts = dimensions.map(function (_, i) {
        var p = pointAt(i, lvl);
        return p.x.toFixed(1) + "," + p.y.toFixed(1);
      }).join(" ");
      gridSvg += '<polygon points="' + pts + '" fill="' + (lvl === 1 ? "#FAF9F5" : "none") + '" stroke="rgba(63, 78, 99, 0.1)" stroke-width="1"/>';
    });

    var axesSvg = "";
    var labelsSvg = "";
    dimensions.forEach(function (d, i) {
      var outer = pointAt(i, 1);
      axesSvg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + outer.x.toFixed(1) + '" y2="' + outer.y.toFixed(1) + '" stroke="rgba(63, 78, 99, 0.1)" stroke-width="1" stroke-dasharray="3,3"/>';
      var lp = pointAt(i, 1.25);
      var anchor = "middle";
      if (lp.x < cx - 28) anchor = "end";
      else if (lp.x > cx + 28) anchor = "start";
      labelsSvg += '<text x="' + lp.x.toFixed(1) + '" y="' + (lp.y + 4).toFixed(1) + '" text-anchor="' + anchor + '" class="svg-axis-label" font-weight="600">' + escapeHtml(d.label.replace("与泛化空间", "")) + '</text>';
      if (hasCompare) {
        var cScore = compareOpts.dimensions[i].score || 0;
        labelsSvg += '<text x="' + lp.x.toFixed(1) + '" y="' + (lp.y + 18).toFixed(1) + '" text-anchor="' + anchor + '" class="svg-num-badge"><tspan fill="#2F8EE5">' + d.score + '</tspan><tspan fill="#8390A3"> / </tspan><tspan fill="#E86F8E">' + cScore + '</tspan></text>';
      } else {
        labelsSvg += '<text x="' + lp.x.toFixed(1) + '" y="' + (lp.y + 18).toFixed(1) + '" text-anchor="' + anchor + '" class="svg-num-badge" fill="#2F8EE5">' + d.score + '分</text>';
      }
    });

    var compareSvg = "";
    var compareDotsSvg = "";
    var legendSvg = "";
    if (hasCompare) {
      var pLabel = escapeHtml(String(compareOpts.primaryLabel || "当前博主").slice(0, 12));
      var cLabel = escapeHtml(String(compareOpts.label || "对比博主").slice(0, 12));
      legendSvg =
        '<g class="radar-legend">' +
        '  <circle cx="112" cy="16" r="4.5" fill="#2F8EE5"/>' +
        '  <text x="122" y="20" font-size="11" font-weight="700" fill="#273244">' + pLabel + '</text>' +
        '  <line x1="226" y1="16" x2="246" y2="16" stroke="#E86F8E" stroke-width="2" stroke-dasharray="4,2"/>' +
        '  <circle cx="236" cy="16" r="3.5" fill="#FFFFFF" stroke="#E86F8E" stroke-width="2"/>' +
        '  <text x="253" y="20" font-size="11" font-weight="700" fill="#B83D5E">' + cLabel + '</text>' +
        '</g>';

      var cPts = compareOpts.dimensions.map(function (cd, i) {
        var cp = pointAt(i, Math.max(0.08, Math.min(1, (cd.score || 0) / 100)));
        return cp.x.toFixed(1) + "," + cp.y.toFixed(1);
      }).join(" ");
      compareSvg = '<polygon class="radar-compare-poly" points="' + cPts + '" fill="rgba(232, 111, 142, 0.14)" stroke="#E86F8E" stroke-width="2" stroke-dasharray="5,3" stroke-linejoin="round"/>';

      compareOpts.dimensions.forEach(function (cd, i) {
        var cp = pointAt(i, Math.max(0.08, Math.min(1, (cd.score || 0) / 100)));
        compareDotsSvg += '<circle class="chart-dot-compare" data-idx="' + i + '" cx="' + cp.x.toFixed(1) + '" cy="' + cp.y.toFixed(1) + '" r="3.8" fill="#FFFFFF" stroke="#E86F8E" stroke-width="2" style="cursor:pointer;"/>';
      });
    }

    var dataPts = dimensions.map(function (d, i) {
      var p = pointAt(i, Math.max(0.08, Math.min(1, (d.score || 0) / 100)));
      return p.x.toFixed(1) + "," + p.y.toFixed(1);
    }).join(" ");

    var dotsSvg = "";
    dimensions.forEach(function (d, i) {
      var p = pointAt(i, Math.max(0.08, Math.min(1, (d.score || 0) / 100)));
      dotsSvg += '<circle class="chart-dot" data-idx="' + i + '" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.2" fill="#FFFFFF" stroke="#2F8EE5" stroke-width="2.2" style="cursor:pointer;"/>';
    });

    container.innerHTML =
      '<svg viewBox="0 0 ' + w + ' ' + h + '" class="smw-svg-chart" role="img" aria-label="五维白盒评分雷达图">' +
      legendSvg + gridSvg + axesSvg + compareSvg +
      '<polygon points="' + dataPts + '" fill="rgba(47, 142, 229, 0.17)" stroke="#2F8EE5" stroke-width="2.2" stroke-linejoin="round"/>' +
      compareDotsSvg + dotsSvg + labelsSvg +
      '</svg>';

    container.querySelectorAll(".chart-dot").forEach(function (dot) {
      var idx = Number(dot.getAttribute("data-idx"));
      var d = dimensions[idx];
      dot.addEventListener("mousemove", function (e) {
        var extra = "";
        if (hasCompare) {
          var cd = compareOpts.dimensions[idx];
          var diff = (d.score || 0) - (cd.score || 0);
          var diffText = (diff > 0 ? "+" : "") + diff;
          extra = "<div style='margin-top:4px;font-size:11.5px;color:#B83D5E;'>对比 " + escapeHtml(compareOpts.label || "对比博主") + "：" + cd.score + " 分（分差 " + diffText + "）</div>";
        }
        showTooltip(e, "<strong>" + escapeHtml(d.label) + "：" + d.score + " 分</strong><div style='margin-top:4px;font-size:12px;color:#5B5E71;'>" + escapeHtml(d.rawText) + "</div>" + extra);
      });
      dot.addEventListener("mouseleave", hideTooltip);
    });

    if (hasCompare) {
      container.querySelectorAll(".chart-dot-compare").forEach(function (dot) {
        var idx = Number(dot.getAttribute("data-idx"));
        var cd = compareOpts.dimensions[idx];
        var d = dimensions[idx];
        var diff = (d.score || 0) - (cd.score || 0);
        dot.addEventListener("mousemove", function (e) {
          showTooltip(
            e,
            "<strong>" + escapeHtml(compareOpts.label || "对比博主") + " · " + escapeHtml(cd.label) + "：" + cd.score + " 分</strong>" +
            "<div style='margin-top:4px;font-size:12px;color:#5B5E71;'>" + escapeHtml(cd.rawText) + "</div>" +
            "<div style='margin-top:4px;font-size:11.5px;color:#1B6EC2;'>当前博主：" + d.score + " 分（领先 " + (diff > 0 ? "+" : "") + diff + "）</div>"
          );
        });
        dot.addEventListener("mouseleave", hideTooltip);
      });
    }
  }

  /* -------------------- 2. M4 时长 vs 完播率曲线图 -------------------- */
  function renderDurationCurve(container, curveData) {
    if (!container) return;
    if (!Array.isArray(curveData) || !curveData.some(function (d) { return d.count > 0; })) {
      container.innerHTML = '<div class="chart-empty">当前筛选条件下暂无时长样本</div>';
      return;
    }

    var w = 480, h = 246, padL = 56, padR = 38, padT = 30, padB = 42;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var rawMax = Math.max.apply(null, curveData.map(function (d) { return d.avgCompletion || 0; }));
    var maxVal = Math.max(60, Math.ceil(rawMax / 20) * 20);

    var innerPad = 24;
    var stepX = curveData.length > 1 ? (plotW - innerPad * 2) / (curveData.length - 1) : 0;
    var bandW = Math.min(76, (plotW / curveData.length) * 0.72);

    var yTicksSvg = "";
    for (var t = 0; t <= 3; t++) {
      var tv = Math.round((maxVal * t) / 3);
      var ty = padT + plotH - (tv / maxVal) * plotH;
      yTicksSvg += '<line x1="' + padL + '" y1="' + ty.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + ty.toFixed(1) + '" stroke="#ECE8DF" stroke-width="1"/>';
      yTicksSvg += '<text x="' + (padL - 10) + '" y="' + (ty + 4).toFixed(1) + '" text-anchor="end" class="svg-tick-text">' + tv + '%</text>';
    }

    var goldenSvg = "";
    var pts = [];
    var xLabelsSvg = "";
    curveData.forEach(function (d, i) {
      var cx = curveData.length > 1 ? padL + innerPad + i * stepX : padL + plotW / 2;
      var cy = padT + plotH - ((d.avgCompletion || 0) / maxVal) * plotH;
      pts.push({ x: cx, y: cy, d: d });
      if (d.isGolden) {
        goldenSvg += '<rect x="' + (cx - bandW / 2).toFixed(1) + '" y="' + padT + '" width="' + bandW.toFixed(1) + '" height="' + plotH + '" rx="8" fill="rgba(255, 212, 59, 0.24)" stroke="#F59F00" stroke-width="1.2" stroke-dasharray="4,3"/>';
        goldenSvg += '<text x="' + cx.toFixed(1) + '" y="' + (padT - 10) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#B45309">★ 黄金秒数区间</text>';
      }
      xLabelsSvg += '<text x="' + cx.toFixed(1) + '" y="' + (h - 21) + '" text-anchor="middle" class="svg-axis-label" font-weight="600">' + escapeHtml(d.label) + '</text>';
      xLabelsSvg += '<text x="' + cx.toFixed(1) + '" y="' + (h - 6) + '" text-anchor="middle" class="svg-tick-text">(' + d.count + '条)</text>';
    });

    var linePath = pts.map(function (p, i) { return (i === 0 ? "M" : "L") + p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");
    var areaPath = linePath + " L" + pts[pts.length - 1].x.toFixed(1) + "," + (padT + plotH) + " L" + pts[0].x.toFixed(1) + "," + (padT + plotH) + " Z";

    var dotsSvg = pts.map(function (p, i) {
      var fill = p.d.isGolden ? "#E86658" : "#2F8EE5";
      return (
        '<circle class="dur-dot" data-idx="' + i + '" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (p.d.isGolden ? 5.2 : 4.2) + '" fill="' + fill + '" stroke="#FFFFFF" stroke-width="2" style="cursor:pointer;"/>' +
        (p.d.count > 0 ? '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 10).toFixed(1) + '" text-anchor="middle" class="svg-num-badge" fill="#273244">' + p.d.avgCompletion + '%</text>' : '')
      );
    }).join("");

    container.innerHTML =
      '<svg viewBox="0 0 ' + w + ' ' + h + '" class="smw-svg-chart" role="img" aria-label="时长与完播率曲线图">' +
      yTicksSvg + goldenSvg +
      '<path d="' + areaPath + '" fill="rgba(0, 149, 232, 0.12)"/>' +
      '<path d="' + linePath + '" fill="none" stroke="#0095E8" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>' +
      dotsSvg + xLabelsSvg +
      '</svg>';

    container.querySelectorAll(".dur-dot").forEach(function (dot) {
      var d = curveData[Number(dot.getAttribute("data-idx"))];
      dot.addEventListener("mousemove", function (e) {
        showTooltip(e,
          "<strong>时长段：" + escapeHtml(d.label) + (d.isGolden ? "（黄金区间）" : "") + "</strong>" +
          "<div style='margin-top:4px;font-size:12px;'>平均完播率：" + d.avgCompletion + "%<br/>平均播放量：" + d.avgViews.toLocaleString() + "<br/>样本数：" + d.count + " 条</div>"
        );
      });
      dot.addEventListener("mouseleave", hideTooltip);
    });
  }

  /* -------------------- 3. M4 完播率 × 涨粉率四象限散点图 -------------------- */
  function renderQuadrantScatter(container, qData, onPointClick) {
    if (!container) return;
    var pts = (qData && qData.points) || [];
    if (!pts.length) {
      container.innerHTML = '<div class="chart-empty">当前筛选条件下暂无散点样本</div>';
      return;
    }

    var w = 480, h = 248, padL = 46, padR = 20, padT = 18, padB = 38;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;

    var minX = Math.max(0, Math.floor((Math.min.apply(null, pts.map(function (p) { return p.x; })) - 4) / 5) * 5);
    var maxX = Math.ceil((Math.max.apply(null, pts.map(function (p) { return p.x; })) + 4) / 5) * 5;
    if (maxX <= minX) maxX = minX + 10;

    var maxY = Math.max(4, Math.ceil((Math.max.apply(null, pts.map(function (p) { return p.y; })) + 2) / 2) * 2);
    var minY = 0;

    function sx(v) { return padL + ((v - minX) / (maxX - minX)) * plotW; }
    function sy(v) { return padT + plotH - ((v - minY) / (maxY - minY)) * plotH; }

    var mx = Math.max(padL, Math.min(w - padR, sx(qData.midX)));
    var my = Math.max(padT, Math.min(padT + plotH, sy(qData.midY)));

    // 四象限柔和底色
    var bgSvg =
      '<rect x="' + mx.toFixed(1) + '" y="' + padT + '" width="' + (w - padR - mx).toFixed(1) + '" height="' + (my - padT).toFixed(1) + '" fill="#ECFDF5"/>' +
      '<rect x="' + padL + '" y="' + padT + '" width="' + (mx - padL).toFixed(1) + '" height="' + (my - padT).toFixed(1) + '" fill="#EFF6FF"/>' +
      '<rect x="' + mx.toFixed(1) + '" y="' + my.toFixed(1) + '" width="' + (w - padR - mx).toFixed(1) + '" height="' + (padT + plotH - my).toFixed(1) + '" fill="#FFFBEB"/>' +
      '<rect x="' + padL + '" y="' + my.toFixed(1) + '" width="' + (mx - padL).toFixed(1) + '" height="' + (padT + plotH - my).toFixed(1) + '" fill="#FEF2F2"/>';

    var qLabels =
      '<text x="' + (w - padR - 6) + '" y="' + (padT + 14) + '" text-anchor="end" font-size="10.5" font-weight="700" fill="#047857">高完播高涨粉 · 核心复用</text>' +
      '<text x="' + (padL + 6) + '" y="' + (padT + 14) + '" text-anchor="start" font-size="10.5" font-weight="700" fill="#1D4ED8">低完播高涨粉 · 优开头</text>' +
      '<text x="' + (w - padR - 6) + '" y="' + (padT + plotH - 7) + '" text-anchor="end" font-size="10.5" font-weight="700" fill="#B45309">高完播低涨粉 · 补引导</text>' +
      '<text x="' + (padL + 6) + '" y="' + (padT + plotH - 7) + '" text-anchor="start" font-size="10.5" font-weight="700" fill="#B91C1C">双低 · 淘汰</text>';

    var guideLines =
      '<line x1="' + mx.toFixed(1) + '" y1="' + padT + '" x2="' + mx.toFixed(1) + '" y2="' + (padT + plotH) + '" stroke="#64748B" stroke-width="1.2" stroke-dasharray="4,3"/>' +
      '<line x1="' + padL + '" y1="' + my.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + my.toFixed(1) + '" stroke="#64748B" stroke-width="1.2" stroke-dasharray="4,3"/>' +
      '<rect x="' + padL + '" y="' + padT + '" width="' + plotW + '" height="' + plotH + '" fill="none" stroke="#CBD5E1" stroke-width="1"/>';

    var colorMap = { high_high: "#10B981", high_low: "#F59E0B", low_high: "#3B82F6", low_low: "#EF4444" };
    var dotsSvg = pts.map(function (p, i) {
      var r = Math.max(4.2, Math.min(8.5, 3.8 + Math.sqrt((p.views || 0) / 30000)));
      return '<circle class="quad-dot" data-idx="' + i + '" cx="' + sx(p.x).toFixed(1) + '" cy="' + sy(p.y).toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + (colorMap[p.quadrant] || "#64748B") + '" fill-opacity="0.86" stroke="#FFFFFF" stroke-width="1.5" style="cursor:pointer;"/>';
    }).join("");

    var axesLabels =
      '<text x="' + (padL + plotW / 2) + '" y="' + (h - 8) + '" text-anchor="middle" class="svg-axis-label" font-weight="600">完播率（%，虚线为中位数 ' + qData.midX + '%）</text>' +
      '<text x="14" y="' + (padT + plotH / 2) + '" text-anchor="middle" class="svg-axis-label" font-weight="600" transform="rotate(-90 14 ' + (padT + plotH / 2) + ')">千播涨粉(人)</text>' +
      '<text x="' + padL + '" y="' + (h - 22) + '" text-anchor="start" class="svg-tick-text">' + minX + '%</text>' +
      '<text x="' + (w - padR) + '" y="' + (h - 22) + '" text-anchor="end" class="svg-tick-text">' + maxX + '%</text>' +
      '<text x="' + (padL - 6) + '" y="' + (padT + 8) + '" text-anchor="end" class="svg-tick-text">' + maxY + '</text>' +
      '<text x="' + (padL - 6) + '" y="' + (padT + plotH) + '" text-anchor="end" class="svg-tick-text">' + minY + '</text>';

    container.innerHTML =
      '<svg viewBox="0 0 ' + w + ' ' + h + '" class="smw-svg-chart" role="img" aria-label="完播率与千播涨粉率四象限散点图">' +
      bgSvg + guideLines + qLabels + dotsSvg + axesLabels +
      '</svg>';

    container.querySelectorAll(".quad-dot").forEach(function (dot) {
      var p = pts[Number(dot.getAttribute("data-idx"))];
      dot.addEventListener("mousemove", function (e) {
        showTooltip(e,
          "<strong>" + escapeHtml(p.title.slice(0, 22)) + "</strong>" +
          "<div style='margin-top:4px;font-size:12px;'>账号：" + escapeHtml(p.accountName) +
          "<br/>完播率：" + p.x + "% · 千播涨粉：" + p.y + " 人<br/>播放量：" + Number(p.views).toLocaleString() +
          "<br/><span style='color:#0095E8;'>点击打开复盘归因抽屉 →</span></div>"
        );
      });
      dot.addEventListener("mouseleave", hideTooltip);
      dot.addEventListener("click", function () {
        hideTooltip();
        if (typeof onPointClick === "function") onPointClick(p.workId);
      });
    });
  }

  /* -------------------- 4. M4 发布时段热力图 -------------------- */
  function renderPublishHeatmap(container, hmData) {
    if (!container) return;
    if (!hmData || !Array.isArray(hmData.cells)) {
      container.innerHTML = '<div class="chart-empty">暂无发布时段数据</div>';
      return;
    }
    var days = hmData.daysLabels || [];
    var slots = hmData.slots || [];
    var maxC = hmData.maxCompletion || 40;

    var html = '<div class="heatmap-wrap">';
    html += '<div class="heatmap-grid" role="table" aria-label="发布时段完播热力图">';
    html += '<div class="hm-head"></div>';
    slots.forEach(function (s) {
      html += '<div class="hm-head">' + escapeHtml(s.label) + '</div>';
    });

    days.forEach(function (dayLabel, dIdx) {
      html += '<div class="hm-day">' + escapeHtml(dayLabel) + '</div>';
      slots.forEach(function (slot, sIdx) {
        var cell = hmData.cells.find(function (c) { return c.dayIdx === dIdx && c.slotIdx === sIdx; }) || { count: 0, avgCompletion: 0, avgViews: 0 };
        var ratio = maxC > 0 && cell.count > 0 ? Math.min(1, cell.avgCompletion / maxC) : 0;
        var bg = cell.count === 0
          ? "#F5F3EC"
          : (cell.isTop ? "#FFD43B" : "rgba(0, 149, 232, " + (0.16 + ratio * 0.72).toFixed(2) + ")");
        var fg = cell.count === 0 ? "#9A9DAD" : (cell.isTop ? "#1F1D2B" : (ratio > 0.62 ? "#FFFFFF" : "#1F1D2B"));
        var tip = cell.count
          ? (dayLabel + " " + slot.label + "：均完播 " + cell.avgCompletion + "% · " + cell.count + " 条 · 均播 " + cell.avgViews.toLocaleString())
          : (dayLabel + " " + slot.label + "：无发布样本");

        html += '<div class="hm-cell' + (cell.isTop ? " is-top" : "") + '" style="background:' + bg + ';color:' + fg + ';" title="' + escapeHtml(tip) + '">';
        html += cell.count ? (cell.isTop ? "★ " : "") + cell.avgCompletion + "%" : "—";
        html += '</div>';
      });
    });

    html += '</div>';
    if (hmData.topCell && hmData.topCell.count > 0) {
      html += '<div class="hm-legend">最优发布时段：<strong class="tabular-nums">' + escapeHtml(hmData.topCell.dayLabel + " · " + hmData.topCell.slotLabel) + '（均完播 ' + hmData.topCell.avgCompletion + '%）</strong></div>';
    }
    html += '</div>';
    container.innerHTML = html;
  }

  /* -------------------- 5. M4 平台 / 内容形式横向对比条 -------------------- */
  function renderCompareBars(container, cmpData) {
    if (!container) return;
    var items = (cmpData && cmpData.items) || [];
    if (!items.length) {
      container.innerHTML = '<div class="chart-empty">暂无可对比指标样本</div>';
      return;
    }

    var maxV = Math.max.apply(null, items.map(function (it) { return it.value || 0; })) || 1;
    var colors = ["#2F8EE5", "#E86F8E", "#49B886", "#E5AE3A", "#8B7CE8", "#5BB8D4"];

    var html = '<div class="compare-bars">';
    items.forEach(function (it, idx) {
      var pct = Math.max(4, Math.round((it.value / maxV) * 100));
      html +=
        '<div class="cmp-row">' +
        '  <div class="cmp-label">' + escapeHtml(it.label) + ' <span class="cmp-count">(' + it.count + '条)</span></div>' +
        '  <div class="cmp-track">' +
        '    <div class="cmp-fill" style="width:' + pct + '%;background:' + colors[idx % colors.length] + ';"></div>' +
        '  </div>' +
        '  <div class="cmp-val tabular-nums">' + it.value.toFixed(1) + escapeHtml(it.unit || "%") + '</div>' +
        '</div>';
    });
    html += '<div class="cmp-note">口径：' + escapeHtml(cmpData.formula || "") + '</div>';
    html += '</div>';
    container.innerHTML = html;
  }

  global.SMW_Charts = {
    renderRadarChart: renderRadarChart,
    renderDurationCurve: renderDurationCurve,
    renderQuadrantScatter: renderQuadrantScatter,
    renderPublishHeatmap: renderPublishHeatmap,
    renderCompareBars: renderCompareBars,
    hideTooltip: hideTooltip
  };
})(window);
