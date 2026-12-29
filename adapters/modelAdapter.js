/* ==========================================================================
   模型无关适配层（adapters/modelAdapter.js）
   安全红线：apiKey 只保存在当前标签页内存变量中，严禁写入 localStorage。
   契约统一：无论离线模板还是 OpenAI 兼容接口，均返回相同 JSON 结构；
   外接失败/无 Key/超时一律自动降级回离线模板并说明原因。
   ========================================================================== */

(function (global) {
  "use strict";

  var STORAGE_KEY = "smw-model-meta";
  var memoryApiKey = "";

  var defaultConfig = {
    mode: "offline_mock", // "offline_mock" | "openai_compatible"
    baseURL: "https://api.openai.com/v1",
    model: "gpt-4o-mini"
  };

  function loadMeta() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, defaultConfig);
      var parsed = JSON.parse(raw);
      return {
        mode: parsed.mode === "openai_compatible" ? "openai_compatible" : "offline_mock",
        baseURL: typeof parsed.baseURL === "string" && parsed.baseURL.trim()
          ? parsed.baseURL.trim().replace(/\/+$/, "")
          : defaultConfig.baseURL,
        model: typeof parsed.model === "string" && parsed.model.trim()
          ? parsed.model.trim()
          : defaultConfig.model
      };
    } catch (e) {
      return Object.assign({}, defaultConfig);
    }
  }

  var runtimeConfig = loadMeta();

  function getConfig() {
    return {
      mode: runtimeConfig.mode,
      baseURL: runtimeConfig.baseURL,
      model: runtimeConfig.model,
      hasApiKeyInMemory: Boolean(memoryApiKey)
    };
  }

  function updateConfig(partial) {
    if (!partial) return getConfig();
    if (partial.mode === "offline_mock" || partial.mode === "openai_compatible") {
      runtimeConfig.mode = partial.mode;
    }
    if (typeof partial.baseURL === "string") {
      runtimeConfig.baseURL = partial.baseURL.trim().replace(/\/+$/, "") || defaultConfig.baseURL;
    }
    if (typeof partial.model === "string") {
      runtimeConfig.model = partial.model.trim() || defaultConfig.model;
    }
    if (typeof partial.apiKey === "string") {
      // 严格仅存内存，不落盘
      memoryApiKey = partial.apiKey.trim();
    }
    if (partial.clearKey) {
      memoryApiKey = "";
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        mode: runtimeConfig.mode,
        baseURL: runtimeConfig.baseURL,
        model: runtimeConfig.model
      }));
    } catch (e) {}
    return getConfig();
  }

  function offlineFallback(payload, reason) {
    var engine = global.SMW_TopicEngine;
    var angles = engine ? engine.buildOfflineAngles(payload) : [];
    return {
      ok: true,
      source: "offline_mock",
      fallbackReason: reason || null,
      angles: angles,
      meta: {
        schemaVersion: (global.SMW_RULES && global.SMW_RULES.schemaVersion) || "1.0",
        promptVersion: (global.SMW_RULES && global.SMW_RULES.promptVersion) || "2.0.0",
        model: "offline-template"
      }
    };
  }

  async function generateTopicAngles(payload) {
    payload = payload || {};
    if (runtimeConfig.mode !== "openai_compatible") {
      return offlineFallback(payload, null);
    }
    if (!memoryApiKey) {
      return offlineFallback(payload, "未填写内存 API Key，已自动降级为离线发散模板。");
    }

    var systemPrompt = (global.SMW_RULES && global.SMW_RULES.PROMPTS && global.SMW_RULES.PROMPTS.topicAnglesSystem) ||
      "返回 5 个角度 JSON 数组，字段为 angleName、hook、outline、cta。";
    var userPrompt = "选题来源：" + (payload.topicTitle || "") + "\n补充参考：" + (payload.topicHint || "") + "\n目标受众：" + (payload.audienceLabel || "综合");

    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;

    try {
      var res = await fetch(runtimeConfig.baseURL + "/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + memoryApiKey
        },
        body: JSON.stringify({
          model: runtimeConfig.model,
          temperature: 0.75,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ]
        }),
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) {
        return offlineFallback(payload, "外接接口返回 HTTP " + res.status + "，已自动降级为离线模板。");
      }
      var data = await res.json();
      var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      var jsonMatch = String(content || "").match(/\[[\s\S]*\]/);
      var parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(String(content || "[]"));
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return offlineFallback(payload, "外接模型未返回有效角度数组，已自动降级为离线模板。");
      }
      var colors = ["#FF4D4F", "#0095E8", "#FF922B", "#20C997", "#FF6B8B"];
      var normalized = parsed.slice(0, 5).map(function (item, i) {
        return {
          id: "ai-" + Date.now().toString(36) + "-" + i,
          angleId: "ai_" + i,
          angleName: String(item.angleName || ("角度 " + (i + 1))),
          badgeColor: colors[i % colors.length],
          hook: String(item.hook || ""),
          outline: String(item.outline || ""),
          cta: String(item.cta || "")
        };
      });
      return {
        ok: true,
        source: "openai_compatible",
        fallbackReason: null,
        angles: normalized,
        meta: {
          schemaVersion: (global.SMW_RULES && global.SMW_RULES.schemaVersion) || "1.0",
          promptVersion: (global.SMW_RULES && global.SMW_RULES.promptVersion) || "2.0.0",
          model: runtimeConfig.model
        }
      };
    } catch (err) {
      if (timer) clearTimeout(timer);
      return offlineFallback(payload, "外接模型调用失败（" + (err && err.message ? err.message : "网络或跨域限制") + "），已自动降级为离线模板。");
    }
  }

  async function generateText(options) {
    options = options || {};
    if (runtimeConfig.mode !== "openai_compatible") {
      return { ok: false, reason: "当前处于离线模板模式，请在 AI 模型配置中切换为外接接口模式。" };
    }
    if (!memoryApiKey) {
      return { ok: false, reason: "未填写内存 API Key，请先在 AI 模型配置中填入临时 Key（仅存当前标签页内存）。" };
    }
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timeoutMs = Number(options.timeoutMs) || 20000;
    var timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs) : null;
    try {
      var messages = [];
      if (options.systemPrompt) {
        messages.push({ role: "system", content: String(options.systemPrompt) });
      }
      messages.push({ role: "user", content: String(options.prompt || "") });
      var res = await fetch(runtimeConfig.baseURL + "/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + memoryApiKey
        },
        body: JSON.stringify({
          model: runtimeConfig.model,
          temperature: typeof options.temperature === "number" ? options.temperature : 0.35,
          messages: messages
        }),
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) {
        return { ok: false, reason: "外接接口返回 HTTP " + res.status + "，已保留本地规则结果。" };
      }
      var data = await res.json();
      var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!content) {
        return { ok: false, reason: "外接模型未返回文本内容，已保留本地规则结果。" };
      }
      return {
        ok: true,
        text: String(content),
        model: runtimeConfig.model
      };
    } catch (err) {
      if (timer) clearTimeout(timer);
      return {
        ok: false,
        reason: "外接模型调用失败（" + (err && err.message ? err.message : "网络或跨域限制") + "），已保留本地规则结果。"
      };
    }
  }

  global.SMW_ModelAdapter = {
    STORAGE_KEY: STORAGE_KEY,
    getConfig: getConfig,
    updateConfig: updateConfig,
    generateTopicAngles: generateTopicAngles,
    generateText: generateText
  };
})(window);
