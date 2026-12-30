/* ==========================================================================
   自动化回归自检清单（scripts/selftest.js）
   工程铁律：从第 1 个模块起维护回归断言；每修复一个真 Bug，必补一条新断言。
   当前基线：T-01 ~ T-36（36 项确定性断言）。
   ========================================================================== */

(function (global) {
  "use strict";

  function assert(condition, passMsg, failMsg) {
    return {
      passed: Boolean(condition),
      detail: condition ? passMsg : failMsg
    };
  }

  function runAll() {
    var R = global.SMW_RULES;
    var A = global.SMW_ModelAdapter;
    var S = global.SMW_SAMPLES;
    var I = global.SMW_Importer;
    var ST = global.SMW_StrategyEngine;
    var AN = global.SMW_AnalyticsEngine;
    var TP = global.SMW_TopicEngine;
    var Store = global.SMW_Store;

    var tests = [
      {
        id: "T-01",
        name: "规则版本化与 19 项核心字段完整性",
        run: function () {
          var count = R && Array.isArray(R.CORE_FIELDS) ? R.CORE_FIELDS.length : 0;
          return assert(
            R && R.rulesetVersion && count === 19,
            "已加载规则 v" + R.rulesetVersion + "，全量 19 项核心字段定义齐全。",
            "规则缺失或字段数量异常：实际 " + count + " 项。"
          );
        }
      },
      {
        id: "T-02",
        name: "ModelAdapter 契约合规与内存级 API Key 保护",
        run: function () {
          if (!A) return assert(false, "", "SMW_ModelAdapter 未加载");
          var prevCfg = A.getConfig();
          A.updateConfig({ mode: "offline_mock", apiKey: "TEST-SECRET-KEY-999" });
          var rawLs = "";
          try { rawLs = localStorage.getItem(A.STORAGE_KEY) || ""; } catch (e) {}
          var leaked = rawLs.indexOf("TEST-SECRET-KEY-999") >= 0;
          var hasMem = A.getConfig().hasApiKeyInMemory;
          // 还原清理测试 Key
          A.updateConfig({ mode: prevCfg.mode, clearKey: true });
          return assert(
            !leaked && hasMem,
            "API Key 仅驻留内存变量，localStorage 未出现明文泄漏。",
            "安全检查失败：leaked=" + leaked + ", hasMem=" + hasMem
          );
        }
      },
      {
        id: "T-03",
        name: "M2 全量 19 列别名表头自动映射",
        run: function () {
          var headers = ["渠道", "博主", "作品编号", "文案标题", "发布日期", "视频时长", "话题", "播放量", "完播率(%)", "前3秒留存", "人均观看", "点赞数", "留言", "收藏量", "分享", "新增粉丝", "粉丝数", "总作品数", "领域"];
          var mapped = I.autoMapHeaders(headers);
          return assert(
            mapped.mappedCount === 19,
            "19 列中英文同义别名表头实现 19/19 自动映射。",
            "映射数量不足：" + mapped.mappedCount + "/19，未映射：" + mapped.unmappedHeaders.join(",")
          );
        }
      },
      {
        id: "T-04",
        name: "M2 重复作品自动去重拦截",
        run: function () {
          var base = S.works.slice(0, 2);
          var dupInput = [
            { platform: "douyin", accountName: base[0].accountName, workId: base[0].workId, title: base[0].title, publishedAt: base[0].publishedAt, views: base[0].views, completionRate: base[0].completionRate },
            { platform: "douyin", accountName: "@新账号", workId: "DY-UNIQUE-999", title: "唯一新作品", publishedAt: "2026-12-28 19:00", views: 5000, completionRate: 32 }
          ];
          var res = I.normalizeAndValidate(dupInput, {}, base);
          return assert(
            res.duplicateRows.length === 1 && res.validRows.length === 1,
            "重复作品（" + base[0].workId + "）被精准拦截去重，仅放行 1 条新记录。",
            "去重异常：dup=" + res.duplicateRows.length + ", valid=" + res.validRows.length
          );
        }
      },
      {
        id: "T-05",
        name: "M2 三类典型脏数据精准隔离检出",
        run: function () {
          var map = I.autoMapHeaders(Object.keys((S.demoDirtyRows && S.demoDirtyRows[0]) || {})).mapping;
          var res = I.normalizeAndValidate(S.demoDirtyRows || [], map, []);
          var allReasons = res.dirtyRows.map(function (r) { return r.reasons.join("；"); }).join(" | ");
          var hasComp = allReasons.indexOf("完播率异常") >= 0;
          var hasDate = allReasons.indexOf("缺发布日期") >= 0;
          var hasZero = allReasons.indexOf("0 播放量却存在互动") >= 0;
          return assert(
            res.dirtyRows.length === 3 && hasComp && hasDate && hasZero,
            "3 条演练脏数据（完播>100%、缺日期、0播放有互动）全部隔离并附中文原因。",
            "隔离失败：count=" + res.dirtyRows.length + ", reasons=" + allReasons
          );
        }
      },
      {
        id: "T-06",
        name: "M3 博主样本 < 3 条触发小样本保护",
        run: function () {
          var smallWorks = S.works.filter(function (w) { return w.accountName === "@新芽试水号" && w.platform === "douyin"; });
          var report = ST.evaluateCreator(smallWorks);
          return assert(
            smallWorks.length === 2 && report.insufficient === true && !report.verdict,
            "对标 @新芽试水号（抖音 2 条）正确触发保护，不强行输出模式结论。",
            "小样本保护失败：sample=" + smallWorks.length + ", insufficient=" + report.insufficient
          );
        }
      },
      {
        id: "T-07",
        name: "M3 垂直型与矩阵型白盒 5 维评分及依据输出",
        run: function () {
          var az = ST.evaluateCreator(S.works.filter(function (w) { return w.accountName === "@阿哲效率实验室"; }));
          var xc = ST.evaluateCreator(S.works.filter(function (w) { return w.accountName === "@小橙好物清单"; }));
          var ok = !az.insufficient && az.verdict === "vertical" &&
            !xc.insufficient && xc.verdict === "matrix" &&
            az.dimensions.length === 5 && az.dimensions.every(function (d) { return Boolean(d.formula && d.rawText); });
          return assert(
            ok,
            "@阿哲效率实验室判「垂直深耕(" + az.verticalScore + " vs " + az.matrixScore + ")」，@小橙好物清单判「矩阵赛马(" + xc.verticalScore + " vs " + xc.matrixScore + ")」，5 维依据齐全。",
            "判定异常：az=" + az.verdict + "(" + az.verticalScore + "/" + az.matrixScore + "), xc=" + xc.verdict + "(" + xc.verticalScore + "/" + xc.matrixScore + ")"
          );
        }
      },
      {
        id: "T-08",
        name: "M4 剔除极端爆款开关生效并记录排除对象",
        run: function () {
          var dy = S.works.filter(function (w) { return w.platform === "douyin"; });
          var withOut = AN.computeDashboard(dy, { platform: "douyin", excludeOutliers: false });
          var noOut = AN.computeDashboard(dy, { platform: "douyin", excludeOutliers: true });
          return assert(
            noOut.excludedWorks.length === 1 && noOut.usedCount === withOut.usedCount - 1,
            "开启剔除后已排除极端爆款「" + noOut.excludedWorks[0].workId + "」（" + noOut.excludedWorks[0].views + " 播放），基准线同步重算。",
            "剔除逻辑未生效：excluded=" + noOut.excludedWorks.length + ", used=" + noOut.usedCount + "/" + withOut.usedCount
          );
        }
      },
      {
        id: "T-09",
        name: "M4 多平台自适应核心指标切换（三连/收藏/转发/完播）",
        run: function () {
          var b = AN.computeDashboard(S.works, { platform: "bilibili" });
          var x = AN.computeDashboard(S.works, { platform: "xiaohongshu" });
          var w = AN.computeDashboard(S.works, { platform: "weibo" });
          var d = AN.computeDashboard(S.works, { platform: "douyin" });
          var ok = b.compare.metricLabel.indexOf("三连") >= 0 &&
            x.compare.metricLabel.indexOf("收藏") >= 0 &&
            w.compare.metricLabel.indexOf("转发") >= 0 &&
            d.compare.metricLabel.indexOf("完播") >= 0;
          return assert(
            ok,
            "各平台指标准确映射：抖音→" + d.compare.metricLabel + " / 小红书→" + x.compare.metricLabel + " / B站→" + b.compare.metricLabel + " / 微博→" + w.compare.metricLabel + "。",
            "映射错误：" + [d.compare.metricLabel, x.compare.metricLabel, b.compare.metricLabel, w.compare.metricLabel].join(" / ")
          );
        }
      },
      {
        id: "T-10",
        name: "M5 权重归一化防除零与动态重排",
        run: function () {
          var zeroNorm = TP.normalizeWeights({ completion: 0, heat: 0, growth: 0, efficiency: 0 });
          var byHeat = TP.rankTopics(S.hotspots, S.works, { completion: 0, heat: 100, growth: 0, efficiency: 0 });
          var topHeat = byHeat.items[0].hotspot.heatScore;
          var maxHeat = Math.max.apply(null, S.hotspots.map(function (h) { return h.heatScore; }));
          return assert(
            zeroNorm.usedDefaultFallback === true && zeroNorm.normalized.completion === 0.4 && topHeat === maxHeat,
            "全 0 权重安全回退默认 40/35/15/10；100% 热度权重下首位精确命中最高热度 " + topHeat + "。",
            "权重计算异常：fallback=" + zeroNorm.usedDefaultFallback + ", topHeat=" + topHeat + "/" + maxHeat
          );
        }
      },
      {
        id: "T-11",
        name: "M5 无约束发散一次性产出 5 角度卡片",
        run: function () {
          var angles = TP.buildOfflineAngles({ topicTitle: "年底复盘汇报三列对比法", audienceLabel: "职场提效" });
          var ok = Array.isArray(angles) && angles.length === 5 && angles.every(function (a) {
            return Boolean(a.angleName && a.hook && a.outline && a.cta);
          });
          return assert(
            ok,
            "一次性生成 5 张完整切入角度卡片：" + angles.map(function (a) { return a.angleName; }).join(" / ") + "。",
            "发散角度不足或字段缺失：count=" + (angles ? angles.length : 0)
          );
        }
      },
      {
        id: "T-12",
        name: "M5 人工复核门禁锁定与解锁逻辑",
        run: function () {
          var prev = Object.assign({}, Store.getState().m5Draft.reviewChecks);
          Store.setReviewCheck("factCheck", true);
          Store.setReviewCheck("safetyCheck", false);
          Store.setReviewCheck("humanRefCheck", true);
          var lockedMid = !Store.isReviewUnlocked();
          Store.setReviewCheck("safetyCheck", true);
          var unlockedAll = Store.isReviewUnlocked();
          // 还原状态
          Object.keys(prev).forEach(function (k) { Store.setReviewCheck(k, prev[k]); });
          return assert(
            lockedMid && unlockedAll,
            "勾 2/3 时保持导出锁定，勾满 3/3 后精确解锁。",
            "门禁状态异常：lockedMid=" + lockedMid + ", unlockedAll=" + unlockedAll
          );
        }
      },
      {
        id: "T-13",
        name: "M5 四类导出生成器与 CSV UTF-8 BOM 防乱码",
        run: function () {
          var azReport = ST.evaluateCreator(S.works.filter(function (w) { return w.accountName === "@阿哲效率实验室"; }));
          var ess = ST.extractWorkEssence(S.works[0], S.works);
          var ranked = TP.rankTopics(S.hotspots, S.works, R.TOPIC_RULES.defaultWeights).items;
          var angles = TP.buildOfflineAngles({ topicTitle: "测试选题", audienceLabel: "职场提效" });
          var anchor = TP.buildAudienceAnchor("职场提效", S.works);

          var md1 = TP.exportBreakdownMarkdown(azReport, ess);
          var md2 = TP.exportStrategyMarkdown(azReport);
          var csv = TP.exportScheduleCsv(ranked, angles, anchor);
          var json = TP.exportSnapshotJson(Store.getState());
          var hasBom = csv.charCodeAt(0) === 0xFEFF;
          var validJson = Boolean(JSON.parse(json).schemaVersion);

          return assert(
            md1.length > 50 && md2.length > 50 && hasBom && validJson,
            "Markdown 拆解/建议书、带 UTF-8 BOM（0xFEFF）的 CSV 及 JSON 快照全部校验通过。",
            "导出校验失败：hasBom=" + hasBom + ", validJson=" + validJson
          );
        }
      },
      {
        id: "T-14",
        name: "交互四件套：buildSeq 递增序号锁与 [hidden] CSS 生效",
        run: function () {
          var s1 = Store.nextSeq();
          var s2 = Store.nextSeq();
          var probe = document.createElement("div");
          probe.hidden = true;
          document.body.appendChild(probe);
          var disp = global.getComputedStyle(probe).display;
          document.body.removeChild(probe);
          return assert(
            s2 > s1 && disp === "none",
            "buildSeq 严格递增（" + s1 + " → " + s2 + "），全局 [hidden] 强制 display:none 生效。",
            "安全锁异常：seq=" + s1 + "->" + s2 + ", hidden display=" + disp
          );
        }
      },
      {
        id: "T-15",
        name: "4 套童年主题皮肤切换与 data-skin 属性同步",
        run: function () {
          var prevSkin = Store.getState().skin;
          var allOk = true;
          var visited = [];
          (R.SKINS || []).forEach(function (sk) {
            Store.setSkin(sk.id);
            var attr = document.documentElement.getAttribute("data-skin");
            visited.push(attr);
            if (attr !== sk.id) allOk = false;
          });
          Store.setSkin(prevSkin);
          return assert(
            allOk && visited.length === 4,
            "4 套皮肤（" + visited.join(" / ") + "）全部实时切换并同步根节点属性。",
            "皮肤切换异常：" + visited.join(" / ")
          );
        }
      },
      {
        id: "T-16",
        name: "回归锁：雷达图宽画布防裁切 & 曲线图安全内缩（防视觉重叠 Bug 复发）",
        run: function () {
          var boxR = document.createElement("div");
          var boxC = document.createElement("div");
          var az = ST.evaluateCreator(S.works.filter(function (w) { return w.accountName === "@阿哲效率实验室"; }));
          var dash = AN.computeDashboard(S.works, { platform: "all" });
          global.SMW_Charts.renderRadarChart(boxR, az.dimensions);
          global.SMW_Charts.renderDurationCurve(boxC, dash.durationCurve);
          var rSvg = boxR.querySelector("svg");
          var cSvg = boxC.querySelector("svg");
          var rVb = rSvg ? rSvg.getAttribute("viewBox") : "";
          var rWidth = rVb ? Number(rVb.split(/\s+/)[2]) : 0;
          var cFirstDot = cSvg ? cSvg.querySelector(".dur-dot") : null;
          var cFirstX = cFirstDot ? Number(cFirstDot.getAttribute("cx")) : 0;
          return assert(
            rWidth >= 420 && cFirstX >= 70,
            "雷达图 viewBox 宽=" + rWidth + "（>=420 防左标签裁切），曲线图首点 x=" + cFirstX + "（>=70 防与 Y 轴刻度重叠）。",
            "图布局回归异常：radarWidth=" + rWidth + ", curveFirstX=" + cFirstX
          );
        }
      },
      {
        id: "T-17",
        name: "回归锁：v3.0 默认 00 总览首页、破框金皇冠与丝带勋章渲染",
        run: function () {
          var v0 = document.getElementById("view-m0");
          var hasCrown = Boolean(v0 && v0.querySelector(".crown-topper"));
          var wfCount = v0 ? v0.querySelectorAll(".m0-wf-card").length : 0;
          var medalCount = v0 ? v0.querySelectorAll(".ribbon-medal").length : 0;
          return assert(
            wfCount === 4 && hasCrown && medalCount === 3,
            "00 总览包含 4 张工作流卡片、1 枚破框金皇冠与 3 枚飘尾丝带勋章。",
            "总览结构异常：wfCount=" + wfCount + ", hasCrown=" + hasCrown + ", medals=" + medalCount
          );
        }
      },
      {
        id: "T-18",
        name: "回归锁：v3.0 去除粗黑硬阴影 & 高清角色素材路径挂载",
        run: function () {
          var probe = document.createElement("div");
          probe.className = "comic-card";
          document.body.appendChild(probe);
          var shadow = global.getComputedStyle(probe).boxShadow || "";
          document.body.removeChild(probe);
          var noHardShadow = shadow.indexOf("4px 4px 0px") < 0 && shadow.indexOf("3px 3px 0px") < 0;
          var heroImg = document.querySelector(".m0-hero-art img");
          var heroOk = Boolean(heroImg && (heroImg.getAttribute("src") || "").indexOf("hero-banner.png") >= 0);
          var avImg = document.querySelector("#brandAvatarSlot img");
          var avOk = Boolean(avImg && (avImg.getAttribute("src") || "").indexOf("doraemon.png") >= 0);
          return assert(
            noHardShadow && heroOk && avOk,
            "核心卡片采用柔雾弥散阴影（无硬黑投影），横幅与角色 PNG 路径正确挂载。",
            "视觉红线异常：shadow=" + shadow + ", heroOk=" + heroOk + ", avOk=" + avOk
          );
        }
      },
      {
        id: "T-19",
        name: "回归锁：全站简体中文字体统一（禁止日文字体混排导致粗细跳变）",
        run: function () {
          var rootStyle = global.getComputedStyle(document.documentElement);
          var fd = rootStyle.getPropertyValue("--font-display") || "";
          var fb = rootStyle.getPropertyValue("--font-body") || "";
          var bad = /M PLUS Rounded|YouYuan/i.test(fd + " " + fb);
          var hasSc = /Noto Sans SC/i.test(fd) && /Noto Sans SC/i.test(fb);
          return assert(
            !bad && hasSc,
            "标题与正文统一走 Fredoka（数字/英文）+ Noto Sans SC（全量简体中文），零混排跳字。",
            "字体栈异常：display=" + fd + ", body=" + fb
          );
        }
      },
      {
        id: "T-20",
        name: "回归锁：Hero 嵌入式全幅背景与破框和纸胶带不被裁切",
        run: function () {
          var hero = document.querySelector(".m0-hero");
          var bg = document.querySelector(".m0-hero-bg");
          var clouds = document.querySelector(".m0-hero-clouds");
          var ov = hero ? global.getComputedStyle(hero).overflow : "";
          return assert(
            Boolean(hero && bg && clouds && ov === "visible"),
            "Hero 外框 overflow:visible 保留破框斜胶带，内层 .m0-hero-bg 独立圆角裁剪并包含云朵嵌入层。",
            "Hero 结构异常：hasBg=" + Boolean(bg) + ", hasClouds=" + Boolean(clouds) + ", overflow=" + ov
          );
        }
      },
      {
        id: "T-21",
        name: "M1 热点 JSON 解析（含 BOM 剥离）、平台归一化、热度钳制与去重",
        run: function () {
          var slot = global.SMW_HOTSPOT_API_SLOT;
          if (!slot || typeof slot.parseHotspotsText !== "function") {
            return assert(false, "", "SMW_HOTSPOT_API_SLOT.parseHotspotsText 未定义");
          }
          var arrFromBom = slot.parseHotspotsText('\uFEFF{"hotspots":[{"platform":"小红书","title":"T21测试热点","heatScore":180,"level":"未知"}]}');
          var arrFromList = slot.parseHotspotsText('[{"platform":"b站","title":"T21数组热点","heatScore":-10}]');
          var prevHotspots = Store.getState().hotspots.slice();
          var prevSnap = Store.getState().snapshotTime;
          var prevImport = Store.getLastHotspotImport();
          var added1 = Store.importHotspots(arrFromBom.concat(arrFromList), "T21测试", "json");
          var added2 = Store.importHotspots(arrFromBom, "T21重复", "json");
          var dupStat = Store.getLastHotspotImport();
          var item1 = Store.getState().hotspots.find(function (h) { return h.title === "T21测试热点"; });
          var item2 = Store.getState().hotspots.find(function (h) { return h.title === "T21数组热点"; });
          // 还原状态
          Store.getState().hotspots = prevHotspots;
          Store.getState().snapshotTime = prevSnap;
          Store.getState().lastHotspotImport = prevImport;

          var ok = added1 === 2 && added2 === 0 && dupStat && dupStat.duplicated === 1 &&
            item1 && item1.platform === "xiaohongshu" && item1.heatScore === 100 && item1.level === "新晋" &&
            item2 && item2.platform === "bilibili" && item2.heatScore === 1;
          return assert(
            ok,
            "BOM 剥离、数组/对象双格式、平台别名归一化、热度 1-100 钳制与重复去重全部通过。",
            "解析/去重异常：added1=" + added1 + ", added2=" + added2 + ", dup=" + (dupStat && dupStat.duplicated)
          );
        }
      },
      {
        id: "T-22",
        name: "M1 速记上墙、按 ID 删除、传送 M5 与快照槽位契约",
        run: function () {
          var slot = global.SMW_HOTSPOT_API_SLOT;
          var prevHotspots = Store.getState().hotspots.slice();
          var prevSnap = Store.getState().snapshotTime;
          var prevSel = Store.getState().m5Draft.selectedHotspotId;
          var prevSrc = Store.getState().m5Draft.sourceType;

          var created = Store.addHotspot({ platform: "douyin", title: "T22速记测试", heatScore: 88, level: "飙升" });
          Store.sendHotspotToM5(created.id);
          var sentOk = Store.getState().m5Draft.selectedHotspotId === created.id && Store.getState().m5Draft.sourceType === "hotspot";
          var removed = Store.removeHotspot(created.id);
          var fallbackOk = Store.getState().m5Draft.selectedHotspotId !== created.id;

          // 还原状态
          Store.getState().hotspots = prevHotspots;
          Store.getState().snapshotTime = prevSnap;
          Store.getState().m5Draft.selectedHotspotId = prevSel;
          Store.getState().m5Draft.sourceType = prevSrc;

          var slotOk = Boolean(slot && slot.endpoint === "data/hotspots.json" && typeof slot.fetchSnapshot === "function" && typeof slot.buildTemplateJson === "function");
          return assert(
            Boolean(created && sentOk && removed && fallbackOk && slotOk),
            "速记上墙、传送 M5、按 ID 删除自动回退预选与 SMW_HOTSPOT_API_SLOT 契约校验通过。",
            "状态联动异常：sentOk=" + sentOk + ", removed=" + removed + ", fallbackOk=" + fallbackOk + ", slotOk=" + slotOk
          );
        }
      },
      {
        id: "T-23",
        name: "M1 v3.0 精修视图结构、搜索框与隐藏文件输入框校验",
        run: function () {
          var prevId = global.SMW_Modules.getActiveId();
          var m1El = document.getElementById("view-m1");
          var m1Def = global.SMW_Modules.list().find(function (m) { return m.id === "m1"; });
          if (m1Def && m1El) m1Def.onEnter(m1El);

          var hasHero = Boolean(m1El && m1El.querySelector(".m1-hero"));
          var hasKpi = Boolean(m1El && m1El.querySelector(".kpi-strip"));
          var hasSearch = Boolean(m1El && m1El.querySelector("#m1SearchInput"));
          var hasForm = Boolean(m1El && m1El.querySelector("#m1QuickAddForm"));
          var cardCount = m1El ? m1El.querySelectorAll(".hotspot-card").length : 0;
          var fileInp = m1El ? m1El.querySelector("#m1HotspotFileInput") : null;
          var fileHidden = Boolean(fileInp && global.getComputedStyle(fileInp).display === "none");

          if (prevId && prevId !== "m1") {
            global.SMW_Modules.switchTo(prevId);
          }
          return assert(
            hasHero && hasKpi && hasSearch && hasForm && cardCount >= 1 && fileHidden,
            "M1 视图含手账头卡、四格指标带、无失焦搜索框、速记表单、" + cardCount + " 张热点卡且文件输入框安全隐藏。",
            "M1 结构异常：hero=" + hasHero + ", kpi=" + hasKpi + ", search=" + hasSearch + ", form=" + hasForm + ", cards=" + cardCount + ", fileHidden=" + fileHidden
          );
        }
      },
      {
        id: "T-24",
        name: "M1 赛道分类、14 条热点详案完整度与详案抽屉开合校验",
        run: function () {
          var prevId = global.SMW_Modules.getActiveId();
          var m1El = document.getElementById("view-m1");
          var m1Def = global.SMW_Modules.list().find(function (m) { return m.id === "m1"; });
          if (m1Def && m1El) m1Def.onEnter(m1El);

          var nicheBtns = m1El ? m1El.querySelectorAll("[data-m1-niche]").length : 0;
          var allEnriched = (S.hotspots || []).every(function (h) {
            var eh = Store.enrichHotspot(h);
            return Boolean(eh.summary && eh.targetAudience && eh.hookScript && Array.isArray(eh.beatOutline) && eh.beatOutline.length === 3 && eh.pitfalls);
          });
          var firstOpenBtn = m1El ? m1El.querySelector("[data-open-hs]") : null;
          if (firstOpenBtn) firstOpenBtn.click();
          var mask = m1El ? m1El.querySelector("#m1DetailDrawerMask") : null;
          var openedOk = Boolean(mask && !mask.hidden && m1El.querySelector("#m1HookScriptText"));
          var closeBtn = m1El ? m1El.querySelector("#btnCloseM1Drawer") : null;
          if (closeBtn) closeBtn.click();
          var closedOk = Boolean(mask && mask.hidden);
          var cardSliceCount = m1El ? m1El.querySelectorAll(".hotspot-card").length : 0;

          if (prevId && prevId !== "m1") global.SMW_Modules.switchTo(prevId);
          return assert(
            nicheBtns >= 4 && allEnriched && openedOk && closedOk && cardSliceCount <= 6,
            "赛道分类(" + nicheBtns + ")、精选前" + cardSliceCount + "张减负、全部热点详案字段齐全及抽屉开合校验通过。",
            "详案/分类异常：nicheBtns=" + nicheBtns + ", allEnriched=" + allEnriched + ", opened=" + openedOk + ", closed=" + closedOk + ", cards=" + cardSliceCount
          );
        }
      },
      {
        id: "T-25",
        name: "SMW_VideoAnalyzer 链接/口令解析与零虚构数据边界校验",
        run: function () {
          var VA = global.SMW_VideoAnalyzer;
          if (!VA) return assert(false, "", "SMW_VideoAnalyzer 未加载");
          var pDy = VA.parseVideoLink("7.48 复制打开抖音，看看【为什么你的PPT总被说没重点】 https://v.douyin.com/iY8x9kQ/ #职场提效 #PPT");
          var pBv = VA.parseVideoLink("https://www.bilibili.com/video/BV1xx411c7mD");
          var rDemo = VA.analyzeVideo({ urlOrText: VA.DEMO_LINKS[0].url });
          var rExt = VA.analyzeVideo({ urlOrText: "https://www.douyin.com/video/9999999999 【测试真实外部标题】 #测试" });
          var ok = pDy.platform === "douyin" && pDy.extractedTitle.indexOf("PPT") >= 0 && pDy.extractedTags.length === 2 &&
            pBv.platform === "bilibili" && pBv.workId === "BV1xx411c7mD" &&
            rDemo.ok && rDemo.mode === "demo_matched" && rDemo.hasMetrics === true &&
            rExt.ok && rExt.mode === "live_link_parsed" && rExt.hasMetrics === false && rExt.metrics === null;
          return assert(
            ok,
            "抖音口令/B站 BV 号精准识别，内置演示映射完整数据，外部链接不编造虚假播放/完播数。",
            "解析异常：pDy=" + pDy.platform + "/" + pDy.extractedTags.length + ", pBv=" + pBv.workId + ", demo=" + rDemo.mode + ", extMetrics=" + rExt.hasMetrics
          );
        }
      },
      {
        id: "T-26",
        name: "M3 视频链接即时分析台 DOM 渲染与现场触发报告校验",
        run: function () {
          var prevId = global.SMW_Modules.getActiveId();
          var m3El = document.getElementById("view-m3");
          var m3Def = global.SMW_Modules.list().find(function (m) { return m.id === "m3"; });
          if (m3Def && m3El) m3Def.onEnter(m3El);

          var inp = m3El ? m3El.querySelector("#m3VideoUrlInput") : null;
          var btn = m3El ? m3El.querySelector("#btnM3AnalyzeVideo") : null;
          var slot = m3El ? m3El.querySelector("#m3AnalyzeResultSlot") : null;
          var demoChips = m3El ? m3El.querySelectorAll("[data-demo-url]").length : 0;
          if (inp && btn && global.SMW_VideoAnalyzer) {
            inp.value = global.SMW_VideoAnalyzer.DEMO_LINKS[1].url;
            btn.click();
          }
          var hasFormula = Boolean(slot && slot.querySelector(".m3-formula-box"));
          var hasBeats = slot ? slot.querySelectorAll(".m3-beat-card").length : 0;
          var hookPill = slot ? slot.querySelector(".tag-pink") : null;
          var formulaEl = slot ? slot.querySelector(".m3-formula-box") : null;
          var hookConsistent = Boolean(hookPill && formulaEl && formulaEl.textContent.indexOf(hookPill.textContent.trim()) >= 0);

          if (prevId && prevId !== "m3") global.SMW_Modules.switchTo(prevId);
          return assert(
            Boolean(inp && btn && demoChips === 3 && hasFormula && hasBeats === 3 && hookConsistent),
            "M3 分析台含 3 枚示例胶囊，点击立即分析后渲染出一致的钩子标签、爆款结构公式与 3 步复刻分镜。",
            "分析台异常：demoChips=" + demoChips + ", hasFormula=" + hasFormula + ", beats=" + hasBeats + ", hookConsistent=" + hookConsistent
          );
        }
      },
      {
        id: "T-27",
        name: "回归锁：抖音图文面经口令精准解析（防误判为口播视频）",
        run: function () {
          var VA = global.SMW_VideoAnalyzer;
          var raw = "3.82 复制打开抖音，看看【26秋招战魂的图文作品】携程agent一面挂。抄袭必究 https://v.douyin.com/EM7H7pwUmjg/ 05/31 gbN:/ T@l.pq :1pm";
          var res = VA.analyzeVideo({ urlOrText: raw });
          var ok = res.ok &&
            res.parsed.authorName === "26秋招战魂" &&
            res.mediaType === "image_text" &&
            res.mediaTypeLabel === "图文作品" &&
            res.title.indexOf("携程agent一面挂") >= 0 &&
            res.title.indexOf("gbN:/") < 0 &&
            res.title.indexOf("抄袭必究") < 0 &&
            res.genre.id === "interview_exp" &&
            res.productionAnalysis.pacingStructure.indexOf("口播") < 0 &&
            res.productionAnalysis.pacingStructure.indexOf("18–45") < 0 &&
            res.contentAnalysis.hasSourceText === false;
          return assert(
            ok,
            "图文面经口令精准识别作者（26秋招战魂）、真标题（携程agent一面挂）、载体（图文作品）、体裁（求职/面试经验复盘），绝不误判为口播。",
            "解析异常：author=" + res.parsed.authorName + ", media=" + res.mediaType + ", title=" + res.title + ", genre=" + (res.genre && res.genre.id)
          );
        }
      },
      {
        id: "T-28",
        name: "回归锁：M3 双视角拆解卡片渲染与正文精华提炼",
        run: function () {
          var VA = global.SMW_VideoAnalyzer;
          var res = VA.analyzeVideo({
            urlOrText: "https://v.douyin.com/EM7H7pwUmjg/ 看看【26秋招战魂的图文作品】携程agent一面挂",
            scriptText: "先问了自我介绍和实习里做的 Agent 工作流。重点追问了 RAG 召回率低怎么排查！最后提醒大家不要只会背八股，一定要把项目指标说清楚。"
          });
          var prevId = global.SMW_Modules.getActiveId();
          var m3El = document.getElementById("view-m3");
          var m3Def = global.SMW_Modules.list().find(function (m) { return m.id === "m3"; });
          if (m3Def && m3El) m3Def.onEnter(m3El);
          var inp = m3El ? m3El.querySelector("#m3VideoUrlInput") : null;
          var sEl = m3El ? m3El.querySelector("#m3ExtraScript") : null;
          var btn = m3El ? m3El.querySelector("#btnM3AnalyzeVideo") : null;
          if (inp && sEl && btn) {
            inp.value = "3.82 复制打开抖音，看看【26秋招战魂的图文作品】携程agent一面挂。抄袭必究 https://v.douyin.com/EM7H7pwUmjg/ 05/31 gbN:/ T@l.pq :1pm";
            sEl.value = "先问了自我介绍和实习里的 Agent 工作流。重点追问 RAG 召回率低怎么排查！最后提醒项目指标一定要量化。";
            btn.click();
          }
          var viewBoxes = m3El ? m3El.querySelectorAll(".m3-dual-grid .m3-view-box").length : 0;
          var ok = res.contentAnalysis.hasSourceText === true && res.contentAnalysis.keyPoints.length >= 2 && viewBoxes === 2;
          if (prevId && prevId !== "m3") global.SMW_Modules.switchTo(prevId);
          return assert(
            ok,
            "带正文拆解可提炼 " + res.contentAnalysis.keyPoints.length + " 条精华要点，M3 页面双视角卡片（2/2）正常渲染。",
            "双视角异常：hasText=" + res.contentAnalysis.hasSourceText + ", points=" + res.contentAnalysis.keyPoints.length + ", viewBoxes=" + viewBoxes
          );
        }
      },
      {
        id: "T-29",
        name: "通用全领域四层深度分析（L1–L4）与全栈接口槽位校验",
        run: function () {
          var VA = global.SMW_VideoAnalyzer;
          var slot = global.SMW_FULLSTACK_API_SLOT;
          var jobRaw = "先问了自我介绍和实习里的 Agent 工作流。重点追问 RAG 召回率低怎么排查！最后提醒不要只会背八股，项目指标一定要量化。";
          var rJob = VA.analyzeVideo({
            urlOrText: "https://v.douyin.com/EM7H7pwUmjg/ 看看【26秋招战魂的图文作品】携程agent一面挂",
            scriptText: jobRaw
          });
          var techRaw = "充电头标着 100W 为啥充手机还是很慢？因为线材没带 E-Marker 芯片且不支持 PPS 协议。记住三步排查法：先查协议、再看线材参数、最后测实际功率，避免花冤枉钱。";
          var rTech = VA.analyzeVideo({
            urlOrText: "https://www.bilibili.com/video/BV1test999 【快充慢怎么回事】",
            scriptText: techRaw
          });
          var rNoText = VA.analyzeVideo({
            urlOrText: "https://v.douyin.com/EM7H7pwUmjg/ 看看【26秋招战魂的图文作品】携程agent一面挂"
          });
          var dj = rJob.deepAnalysis;
          var dt = rTech.deepAnalysis;
          var dn = rNoText.deepAnalysis;
          var jobNotCopy = Boolean(dj && dj.l2Intents && dj.l2Intents.length >= 2 && jobRaw.indexOf(dj.l2Intents[0].insight) < 0);
          var jobHonestQuant = Boolean(dj && dj.l2Intents.every(function (x) { return x.insight.indexOf("文中出现具体数值") < 0; }));
          var techOk = Boolean(dt && dt.l1Context && dt.l1Context.stages.length === 3 && dt.l2Intents.length >= 2 && dt.l3KnowledgeCards.length >= 1 && dt.l4ActionItems.length >= 2);
          var noTextSafe = Boolean(dn && dn.hasSourceText === false && Array.isArray(dn.l3KnowledgeCards) && dn.l3KnowledgeCards.length === 0);
          var slotOk = Boolean(slot && slot.endpoints && slot.endpoints.extract === "/api/extract" && slot.endpoints.analyze === "/api/analyze" && slot.endpoints.knowledge === "/api/knowledge");
          var ok = Boolean(dj && dj.l1Context.stages.length === 3 && dj.l3KnowledgeCards.length >= 1 && dj.l4ActionItems.length >= 2 && jobNotCopy && jobHonestQuant && techOk && noTextSafe && slotOk);
          return assert(
            ok,
            "跨领域（求职复盘 + 数码排障）四层推理均产出 L1(3阶段)/L2(非原句复述洞察且不虚构数值)/L3(知识卡)/L4(验收清单)，无正文零杜撰且全栈 3 槽位齐全。",
            "四层分析异常：jobNotCopy=" + jobNotCopy + ", jobHonestQuant=" + jobHonestQuant + ", techOk=" + techOk + ", noTextSafe=" + noTextSafe + ", slotOk=" + slotOk
          );
        }
      },
      {
        id: "T-30",
        name: "个人知识库存取、去重、Markdown 勾选态导出与 M3/M6 渲染校验",
        run: function () {
          var prevKb = Store.listKnowledgeCards();
          var prevRaw = null;
          try { prevRaw = localStorage.getItem("smw-knowledge-base-v1"); } catch (e) {}
          var testCard = {
            id: "KB-TEST-T30",
            title: "T30_测试知识卡片",
            category: "自动化验证",
            principle: "用可验证指标替代空泛表述。",
            framework: "1. 定基线 → 2. 做对照 → 3. 留证据",
            pitfall: "避免只记结论不记前提。",
            personalNote: "T30 个人批注",
            actionItems: [{ text: "补充 1 组对比数据", done: true }, { text: "写复盘总结", done: false }],
            tags: ["测试", "量化"],
            sourceTitle: "T30自动化用例",
            sourceUrl: "https://example.com/t30",
            sourceAuthor: "@测试作者"
          };
          var res1 = Store.saveKnowledgeCard(testCard);
          var res2 = Store.saveKnowledgeCard(testCard);
          var md = Store.exportKnowledgeMarkdown(res1.card);
          var prevId = global.SMW_Modules.getActiveId();
          var m3El = document.getElementById("view-m3");
          var m3Def = global.SMW_Modules.list().find(function (m) { return m.id === "m3"; });
          if (m3Def && m3El) m3Def.onEnter(m3El);
          var hasM3Bar = Boolean(m3El && m3El.querySelector("#m3KbBar") && m3El.querySelector("#btnM3GotoM6"));
          var m6El = document.getElementById("view-m6");
          var m6Def = global.SMW_Modules.list().find(function (m) { return m.id === "m6"; });
          if (m6Def && m6El) m6Def.onEnter(m6El);
          var m6ShowsCard = Boolean(m6El && m6El.querySelector("#m6CardGrid") && m6El.querySelector("#m6CardGrid").textContent.indexOf("T30_测试知识卡片") >= 0);
          var removed = Store.removeKnowledgeCard(res1.card ? res1.card.id : "KB-TEST-T30");
          Store.getState().knowledgeBase = prevKb;
          try {
            if (prevRaw === null) localStorage.removeItem("smw-knowledge-base-v1");
            else localStorage.setItem("smw-knowledge-base-v1", prevRaw);
          } catch (e) {}
          if (prevId && prevId !== "m3" && prevId !== "m6") global.SMW_Modules.switchTo(prevId);
          var mdOk = md.indexOf("# T30_测试知识卡片") === 0 && md.indexOf("- [x] ") >= 0 && md.indexOf("- [ ] ") >= 0 && md.indexOf("个人复盘笔记") >= 0;
          var ok = res1.saved === true && res2.saved === false && res2.duplicate === true && mdOk && hasM3Bar && m6ShowsCard && removed;
          return assert(
            ok,
            "知识卡片写入、去重拦截、Markdown（含 - [x]/- [ ] 与个人笔记）导出、M3 快捷条与 M6 独立视图渲染全部通过。",
            "知识库异常：s1=" + res1.saved + ", dup=" + res2.duplicate + ", mdOk=" + mdOk + ", hasM3Bar=" + hasM3Bar + ", m6Shows=" + m6ShowsCard + ", rm=" + removed
          );
        }
      },
      {
        id: "T-31",
        name: "M6 精细化能力锁：3 张脱敏示范卡、编辑置顶、L4 勾选与清空示例不误删",
        run: function () {
          var prevKb = Store.listKnowledgeCards();
          var prevRaw = null;
          try { prevRaw = localStorage.getItem("smw-knowledge-base-v1"); } catch (e) {}

          var demoCnt = (Store.DEMO_KNOWLEDGE_CARDS || []).length;
          Store.getState().knowledgeBase = [];
          var restored = Store.restoreDemoKnowledgeCards();
          var userSave = Store.saveKnowledgeCard({
            title: "T31_用户专属沉淀",
            category: "我的测试",
            principle: "测试用户卡片不被清空示例误删",
            actionItems: [{ text: "执行一次验证", done: false }],
            origin: "user"
          });
          var editRes = Store.updateKnowledgeCard(userSave.card.id, { personalNote: "T31 复盘笔记已更新" });
          var pinRes = Store.toggleKnowledgePin(userSave.card.id);
          var chkRes = Store.toggleKnowledgeActionItem(userSave.card.id, 0);
          var clearedDemo = Store.clearDemoKnowledgeCards();
          var afterClear = Store.listKnowledgeCards();
          var userKept = afterClear.length === 1 && afterClear[0].id === userSave.card.id && afterClear[0].pinned === true && afterClear[0].actionItems[0].done === true && afterClear[0].personalNote === "T31 复盘笔记已更新";

          // 还原状态与 localStorage
          Store.getState().knowledgeBase = prevKb;
          try {
            if (prevRaw === null) localStorage.removeItem("smw-knowledge-base-v1");
            else localStorage.setItem("smw-knowledge-base-v1", prevRaw);
          } catch (e) {}

          var ok = demoCnt === 3 && restored === 3 && editRes.ok && pinRes.ok && chkRes.ok && clearedDemo === 3 && userKept;
          return assert(
            ok,
            "3 张示范卡恢复、用户卡编辑笔记/置顶/L4 勾选持久化及清空示例不误删用户卡全部通过。",
            "M6 能力异常：demoCnt=" + demoCnt + ", restored=" + restored + ", cleared=" + clearedDemo + ", userKept=" + userKept
          );
        }
      },
      {
        id: "T-32",
        name: "M6 侧边栏入口、JSON 备份导出与去重回导、隐藏文件输入框校验",
        run: function () {
          var prevKb = Store.listKnowledgeCards();
          var prevRaw = null;
          var prevHotspots = Store.getState().hotspots.slice();
          var prevSel = Store.getState().m5Draft.selectedHotspotId;
          try { prevRaw = localStorage.getItem("smw-knowledge-base-v1"); } catch (e) {}

          var navBtn = document.querySelector('[data-module-id="m6"]');
          var badge = document.getElementById("badgeM6");
          var prevId = global.SMW_Modules.getActiveId();
          var m6El = document.getElementById("view-m6");
          var m6Def = global.SMW_Modules.list().find(function (m) { return m.id === "m6"; });
          if (m6Def && m6El) m6Def.onEnter(m6El);

          var fileInp = m6El ? m6El.querySelector("#m6JsonFileInput") : null;
          var fileHidden = Boolean(fileInp && global.getComputedStyle(fileInp).display === "none");
          var hasKpi = Boolean(m6El && m6El.querySelector(".m6-kpi-strip"));
          var hasSearch = Boolean(m6El && m6El.querySelector("#m6SearchInput"));

          var backup = Store.exportKnowledgeJson();
          var impDup = Store.importKnowledgeJson("\uFEFF" + JSON.stringify(backup));
          var impNew = Store.importKnowledgeJson(JSON.stringify([{ title: "T32_新导入卡片", category: "测试导入", principle: "JSON 回导验证" }]));

          // 还原状态
          Store.getState().knowledgeBase = prevKb;
          Store.getState().hotspots = prevHotspots;
          Store.getState().m5Draft.selectedHotspotId = prevSel;
          try {
            if (prevRaw === null) localStorage.removeItem("smw-knowledge-base-v1");
            else localStorage.setItem("smw-knowledge-base-v1", prevRaw);
          } catch (e) {}
          if (prevId && prevId !== "m6") global.SMW_Modules.switchTo(prevId);

          var ok = Boolean(navBtn && badge && fileHidden && hasKpi && hasSearch && backup.schemaVersion === "1.0" && impDup.added === 0 && impDup.duplicated === backup.total && impNew.added === 1);
          return assert(
            ok,
            "侧边栏 06 入口、隐藏 JSON 文件框、KPI 与搜索栏、BOM 兼容 JSON 备份去重回导（重复 " + impDup.duplicated + " / 新增 " + impNew.added + "）全部通过。",
            "M6 集成异常：nav=" + Boolean(navBtn) + ", fileHidden=" + fileHidden + ", impDup=" + impDup.added + "/" + impDup.duplicated + ", impNew=" + impNew.added
          );
        }
      },
      {
        id: "T-33",
        name: "M2 日期补零/中文日期/时间戳/中文时长/亿单位与 CSV 双编码解码校验",
        run: function () {
          var d1 = I.normalizeDate("2026-1-5");
          var d2 = I.normalizeDate("2026年12月8日 9:5");
          var d3 = I.normalizeDate("2026.2.9");
          var d4 = I.normalizeDate(1735689600); // 10 位 Unix 秒时间戳
          var dur1 = I.parseDuration("1分30秒");
          var dur2 = I.parseDuration("1小时2分3秒");
          var num1 = I.parseNumber("1.2亿");
          var utf8Bytes = new TextEncoder().encode("平台,标题\n抖音,编码测试");
          var csvDecoded = I.decodeCsvBuffer(utf8Bytes);
          // 构造 GB18030 的 "抖音" 二进制字节（B6 B6 D2 F4）
          var gbBytes = new Uint8Array([0xB6, 0xB6, 0xD2, 0xF4]);
          var gbDecoded = I.decodeCsvBuffer(gbBytes);
          var d1Valid = I.validateWork({ title: "测试", publishedAt: d1, completionRate: 30, retention3s: 60, views: 100, durationSec: dur1 }).length === 0;
          var ok = d1 === "2026-01-05 12:00" &&
            d2 === "2026-12-08 09:05" &&
            d3 === "2026-02-09 12:00" &&
            /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(d4) &&
            dur1 === 90 && dur2 === 3723 && num1 === 120000000 &&
            csvDecoded.indexOf("编码测试") >= 0 &&
            gbDecoded === "抖音" && d1Valid;
          return assert(
            ok,
            "日期补零（" + d1 + "）、中文日期（" + d2 + "）、时间戳、中文时长（" + dur1 + "s/" + dur2 + "s）、亿单位与 UTF-8/GB18030 回退解码全部通过。",
            "解析修复异常：d1=" + d1 + ", d2=" + d2 + ", d3=" + d3 + ", d4=" + d4 + ", dur=" + dur1 + "/" + dur2 + ", num=" + num1 + ", gb=" + gbDecoded
          );
        }
      },
      {
        id: "T-34",
        name: "M2 Upsert 指标刷新、6 类脏数据隔离修正与异常 CSV（BOM）导出",
        run: function () {
          var base = [Object.assign({}, S.works[0])];
          var refreshInput = [
            Object.assign({}, base[0], { views: base[0].views + 55555, completionRate: 48.8 })
          ];
          var upRes = I.normalizeAndValidate(refreshInput, {}, base, { duplicateMode: "upsert" });
          var dirtyInput = [
            { platform: "douyin", workId: "D-TITLE", title: "", publishedAt: "2026-12-28 19:00", views: 1000, completionRate: 30, retention3s: 60, durationSec: 30 },
            { platform: "douyin", workId: "D-RET", title: "留存超界", publishedAt: "2026-12-28 19:00", views: 1000, completionRate: 30, retention3s: 125, durationSec: 30 },
            { platform: "douyin", workId: "D-DUR", title: "时长异常", publishedAt: "2026-12-28 19:00", views: 1000, completionRate: 30, retention3s: 60, durationSec: 9999 }
          ];
          var dRes = I.normalizeAndValidate(dirtyInput, {}, [], { duplicateMode: "skip" });
          var csv = I.exportDirtyRowsCsv(dRes.dirtyRows);
          var hasBom = csv.charCodeAt(0) === 0xFEFF && csv.indexOf("隔离原因") >= 0;

          // 校验 fixDirtyRow 可修正标题/留存/时长并入库（内存态，不触发写盘）
          var prevWorks = Store.getState().works.slice();
          var prevDirty = Store.getState().dirtyRows.slice();
          var prevStats = Object.assign({}, Store.getState().importStats);
          var prevPoolMode = Store.getState().poolMeta.mode;
          Store.getState().dirtyRows = dRes.dirtyRows.slice();
          var fixTitle = Store.fixDirtyRow(dRes.dirtyRows[0]._rowId, { title: "补齐标题后正常" });
          var fixRet = Store.fixDirtyRow(dRes.dirtyRows[1]._rowId, { retention3s: 66.5 });
          var fixDur = Store.fixDirtyRow(dRes.dirtyRows[2]._rowId, { durationSec: 45 });
          Store.getState().works = prevWorks;
          Store.getState().dirtyRows = prevDirty;
          Store.getState().importStats = prevStats;
          Store.getState().poolMeta.mode = prevPoolMode;

          var ok = upRes.validRows.length === 0 &&
            upRes.updatedRows.length === 1 &&
            upRes.updatedRows[0].views === base[0].views + 55555 &&
            dRes.dirtyRows.length === 3 &&
            fixTitle.ok && fixRet.ok && fixDur.ok && hasBom;
          return assert(
            ok,
            "同作品 Upsert 刷新指标（+55555 播放不重复）、标题/留存/时长 3 类补充脏数据检出修正及异常 CSV BOM 导出全部通过。",
            "Upsert/隔离异常：up=" + upRes.updatedRows.length + ", dirty=" + dRes.dirtyRows.length + ", fixes=" + [fixTitle.ok, fixRet.ok, fixDur.ok].join("/") + ", bom=" + hasBom
          );
        }
      },
      {
        id: "T-35",
        name: "IndexedDB 本地数据池契约、整库 JSON 备份合并恢复与重置保护",
        run: function () {
          var ldb = global.SMW_LocalDB;
          var prevWorks = Store.getState().works.slice();
          var prevDirty = Store.getState().dirtyRows.slice();
          var prevBatches = Store.getState().importBatches.slice();
          var prevStats = Object.assign({}, Store.getState().importStats);
          var prevLabel = Store.getState().dataSourceLabel;
          var prevSnap = Store.getState().snapshotTime;
          var prevMeta = Object.assign({}, Store.getState().poolMeta);
          var prevAttrs = Object.assign({}, Store.getState().attributions);
          var prevKb = Store.listKnowledgeCards();

          var contractOk = Boolean(
            ldb && ldb.DB_NAME === "smw_local_pool_v1" &&
            typeof ldb.isSupported === "function" &&
            typeof ldb.loadPool === "function" &&
            typeof ldb.savePool === "function" &&
            typeof ldb.clearPool === "function" &&
            typeof ldb.getStatus === "function"
          );
          var backup = Store.exportDataPoolJson();
          var impNewWork = Object.assign({}, S.works[0], { workId: "DY-BACKUP-T35", title: "T35 备份合并作品", views: 88888 });
          var impPayload = Object.assign({}, backup, { works: [backup.works[0], impNewWork] });
          var resMerge = Store.importDataPoolJson("\uFEFF" + JSON.stringify(impPayload), { replace: false });
          var hasNew = Store.getState().works.some(function (w) { return w.workId === "DY-BACKUP-T35"; });

          // 还原状态
          Store.getState().works = prevWorks;
          Store.getState().dirtyRows = prevDirty;
          Store.getState().importBatches = prevBatches;
          Store.getState().importStats = prevStats;
          Store.getState().dataSourceLabel = prevLabel;
          Store.getState().snapshotTime = prevSnap;
          Store.getState().poolMeta = prevMeta;
          Store.getState().attributions = prevAttrs;
          Store.getState().knowledgeBase = prevKb;

          var ok = contractOk && backup.schemaVersion === "2.0" && resMerge.ok && resMerge.added === 1 && resMerge.updated === 1 && hasNew;
          return assert(
            ok,
            "SMW_LocalDB 契约（smw_local_pool_v1）、整库备份 v2.0 导出及 BOM 兼容合并恢复（新增 " + resMerge.added + " / 刷新 " + resMerge.updated + "）全部通过。",
            "数据池契约/备份异常：contract=" + contractOk + ", schema=" + backup.schemaVersion + ", merge=" + JSON.stringify(resMerge)
          );
        }
      },
      {
        id: "T-36",
        name: "M2 v3.0 精修视图结构、默认折叠映射条、双隐藏输入框与无失焦搜索框",
        run: function () {
          var prevId = global.SMW_Modules.getActiveId();
          var m2El = document.getElementById("view-m2");
          var m2Def = global.SMW_Modules.list().find(function (m) { return m.id === "m2"; });
          if (m2Def && m2El) m2Def.onEnter(m2El);

          var hasHero = Boolean(m2El && m2El.querySelector(".m2-hero"));
          var hasPoolBar = Boolean(m2El && m2El.querySelector(".m2-pool-bar"));
          var hasSummary = Boolean(m2El && m2El.querySelectorAll(".m2-mapping-summary .m2-group-pill").length === 4);
          var f1 = m2El ? m2El.querySelector("#m2FileInput") : null;
          var f2 = m2El ? m2El.querySelector("#m2BackupFileInput") : null;
          var filesHidden = Boolean(f1 && f2 && global.getComputedStyle(f1).display === "none" && global.getComputedStyle(f2).display === "none");
          var hasSearch = Boolean(m2El && m2El.querySelector("#m2WorksSearchInput"));
          var searchInp = m2El ? m2El.querySelector("#m2WorksSearchInput") : null;
          var keptRef = false;
          if (searchInp) {
            searchInp.value = "阿哲";
            searchInp.dispatchEvent(new Event("input", { bubbles: true }));
            keptRef = m2El.querySelector("#m2WorksSearchInput") === searchInp;
            searchInp.value = "";
            searchInp.dispatchEvent(new Event("input", { bubbles: true }));
          }

          if (prevId && prevId !== "m2") global.SMW_Modules.switchTo(prevId);
          var ok = hasHero && hasPoolBar && hasSummary && filesHidden && hasSearch && keptRef;
          return assert(
            ok,
            "M2 含 v3.0 手账头卡、数据池状态条、默认折叠 4 分组映射条、双隐藏 file input 与无失焦局部刷新搜索框。",
            "M2 结构异常：hero=" + hasHero + ", poolBar=" + hasPoolBar + ", summary=" + hasSummary + ", filesHidden=" + filesHidden + ", search=" + hasSearch + ", keptRef=" + keptRef
          );
        }
      }
    ];

    var prevSuppressed = false;
    var results;
    try {
      if (Store && typeof Store.setPersistenceSuppressed === "function") {
        Store.setPersistenceSuppressed(true);
        prevSuppressed = true;
      }
      results = tests.map(function (t) {
        var res;
        try {
          res = t.run();
        } catch (err) {
          res = { passed: false, detail: "断言执行抛出异常：" + (err && err.message ? err.message : String(err)) };
        }
        return {
          id: t.id,
          name: t.name,
          passed: res.passed,
          detail: res.detail
        };
      });
    } finally {
      if (prevSuppressed && Store && typeof Store.setPersistenceSuppressed === "function") {
        Store.setPersistenceSuppressed(false);
      }
    }

    var passedCount = results.filter(function (r) { return r.passed; }).length;
    return {
      total: results.length,
      passed: passedCount,
      failed: results.length - passedCount,
      summary: passedCount + " / " + results.length + " PASSED",
      results: results
    };
  }

  global.SMW_SelfTest = {
    runAll: runAll
  };
})(window);
