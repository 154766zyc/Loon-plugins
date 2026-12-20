/*
 * 节点 AI 解锁查询
 * 适用于 Loon 节点长按菜单检测 (generic)
 * 检测项目：ChatGPT / Claude / Gemini / Copilot / Perplexity / Grok
 */

const inputParams = \$environment.params || {};
const nodeName = inputParams.node || "";
const arrow = " ➟ ";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// OpenAI 支持的地区代码列表
const GPT_SUPPORTED_REGIONS = new Set([
  "T1", "XX", "AL", "DZ", "AD", "AO", "AG", "AR", "AM", "AU", "AT", "AZ",
  "BS", "BD", "BB", "BE", "BZ", "BJ", "BT", "BA", "BW", "BR", "BG", "BF",
  "CV", "CA", "CL", "CO", "KM", "CR", "HR", "CY", "DK", "DJ", "DM", "DO",
  "EC", "SV", "EE", "FJ", "FI", "FR", "GA", "GM", "GE", "DE", "GH", "GR",
  "GD", "GT", "GN", "GW", "GY", "HT", "HN", "HU", "IS", "IN", "ID", "IQ",
  "IE", "IL", "IT", "JM", "JP", "JO", "KZ", "KE", "KI", "KW", "KG", "LV",
  "LB", "LS", "LR", "LI", "LT", "LU", "MG", "MW", "MY", "MV", "ML", "MT",
  "MH", "MR", "MU", "MX", "MC", "MN", "ME", "MA", "MZ", "MM", "NA", "NR",
  "NP", "NL", "NZ", "NI", "NE", "NG", "MK", "NO", "OM", "PK", "PW", "PA",
  "PG", "PE", "PH", "PL", "PT", "QA", "RO", "RW", "KN", "LC", "VC", "WS",
  "SM", "ST", "SN", "RS", "SC", "SL", "SG", "SK", "SI", "SB", "ZA", "ES",
  "LK", "SR", "SE", "CH", "TH", "TG", "TO", "TT", "TN", "TR", "TV", "UG",
  "AE", "US", "UY", "VU", "ZM", "BO", "BN", "CG", "CZ", "VA", "FM", "MD",
  "PS", "KR", "TW", "TZ", "TL", "GB", "UA"
]);

// 常见受限地区（Claude / Perplexity / Grok 等通常屏蔽这些地区）
const COMMON_BLOCKED_REGIONS = new Set(["CN", "HK", "MO", "RU", "BY", "KP", "IR", "SY", "CU"]);

const result = {
  title: "  节点 AI 解锁查询",
  ChatGPT: "<b>ChatGPT: </b>检测失败，请重试 ❗️",
  Claude: "<b>Claude: </b>检测失败，请重试 ❗️",
  Gemini: "<b>Gemini: </b>检测失败，请重试 ❗️",
  Copilot: "<b>Copilot: </b>检测失败，请重试 ❗️",
  Perplexity: "<b>Perplexity: </b>检测失败，请重试 ❗️",
  Grok: "<b>Grok: </b>检测失败，请重试 ❗️"
};

function getFlag(code) {
  if (!code) return "🏳️";
  const upper = code.trim().toUpperCase();
  if (upper === "T1") return "🧅";
  const norm = upper === "UK" ? "GB" : upper;
  if (!/^[A-Z]{2}\$/.test(norm)) return upper;
  return String.fromCodePoint(
    0x1f1e6 + norm.charCodeAt(0) - 65,
    0x1f1e6 + norm.charCodeAt(1) - 65
  );
}

function parseCfTraceLoc(data) {
  if (!data || typeof data !== "string") return "";
  const match = data.match(/loc=([A-Za-z0-9]+)/);
  return match ? match[1].toUpperCase() : "";
}

function httpGet(url, extraOptions = {}) {
  return new Promise((resolve) => {
    const params = {
      url,
      node: nodeName,
      timeout: extraOptions.timeout || 6000,
      headers: Object.assign({ "User-Agent": UA }, extraOptions.headers || {})
    };
    if (typeof extraOptions["auto-redirect"] === "boolean") {
      params["auto-redirect"] = extraOptions["auto-redirect"];
    }
    \$httpClient.get(params, (err, resp, data) => {
      resolve({ err, resp, data: data || "" });
    });
  });
}

// 1. ChatGPT 检测
async function testChatGPT() {
  const main = await httpGet("https://chatgpt.com/", {
    timeout: 6000,
    "auto-redirect": false
  });
  if (main.err) {
    result.ChatGPT = "<b>ChatGPT: </b>未支持 🚫";
    return;
  }
  const respStr = JSON.stringify(main.resp || {});
  if (
    (main.resp && main.resp.status === 403) ||
    respStr.includes("text/plain") ||
    main.data.includes("unsupported_country")
  ) {
    result.ChatGPT = "<b>ChatGPT: </b>未支持 🚫";
    return;
  }

  const trace = await httpGet("https://chatgpt.com/cdn-cgi/trace", { timeout: 5000 });
  if (trace.err || !trace.data) {
    result.ChatGPT = "<b>ChatGPT: </b>检测失败 ❗️";
    return;
  }
  const region = parseCfTraceLoc(trace.data);
  if (region && GPT_SUPPORTED_REGIONS.has(region)) {
    result.ChatGPT = `<b>ChatGPT: </b>支持${arrow}⟦${getFlag(region)} ${region}⟧ 🎉`;
  } else {
    result.ChatGPT = `<b>ChatGPT: </b>未支持${region ? ` (\${region})` : ""} 🚫`;
  }
}

// 2. Claude 检测
async function testClaude() {
  const [page, trace] = await Promise.all([
    httpGet("https://claude.ai/login", { timeout: 6000, "auto-redirect": false }),
    httpGet("https://claude.ai/cdn-cgi/trace", { timeout: 5000 })
  ]);

  if (page.err && trace.err) {
    result.Claude = "<b>Claude: </b>检测失败 ❗️";
    return;
  }

  const region = parseCfTraceLoc(trace.data);
  const status = (page.resp && page.resp.status) || 0;
  const blockedByPage =
    status === 403 ||
    page.data.includes("App unavailable") ||
    page.data.includes("unavailable in your region");

  if (blockedByPage || (region && COMMON_BLOCKED_REGIONS.has(region))) {
    result.Claude = `<b>Claude: </b>未支持${region ? ` (\${region})` : ""} 🚫`;
  } else if (region) {
    result.Claude = `<b>Claude: </b>支持${arrow}⟦${getFlag(region)} ${region}⟧ 🎉`;
  } else if (status === 200 || status === 302) {
    result.Claude = "<b>Claude: </b>支持 🎉";
  } else {
    result.Claude = "<b>Claude: </b>检测失败 ❗️";
  }
}

// 3. Google Gemini 检测
async function testGemini() {
  const res = await httpGet("https://gemini.google.com/", {
    timeout: 6000,
    "auto-redirect": false,
    headers: {
      "Accept-Language": "en-US,en;q=0.9"
    }
  });
  if (res.err) {
    result.Gemini = "<b>Gemini: </b>检测失败 ❗️";
    return;
  }
  const status = (res.resp && res.resp.status) || 0;
  const headers = (res.resp && res.resp.headers) || {};
  const location = headers.Location || headers.location || "";

  if (
    status === 403 ||
    location.includes("unavailable") ||
    location.includes("support.google.com/gemini") ||
    res.data.includes("isn't currently supported") ||
    res.data.includes("not available in your country")
  ) {
    result.Gemini = "<b>Gemini: </b>未支持 🚫";
  } else if (status === 200 || (status >= 300 && status < 400)) {
    const m = res.data.match(/"([A-Z]{2})","https:\/\/gemini\.google\.com/);
    const region = m ? m[1] : "";
    result.Gemini = region
      ? `<b>Gemini: </b>支持${arrow}⟦${getFlag(region)} ${region}⟧ 🎉`
      : "<b>Gemini: </b>支持 🎉";
  } else {
    result.Gemini = "<b>Gemini: </b>检测失败 ❗️";
  }
}

// 4. Microsoft Copilot 检测
async function testCopilot() {
  const res = await httpGet("https://copilot.microsoft.com/", {
    timeout: 6000,
    "auto-redirect": false
  });
  if (res.err) {
    result.Copilot = "<b>Copilot: </b>检测失败 ❗️";
    return;
  }
  const status = (res.resp && res.resp.status) || 0;
  const headers = (res.resp && res.resp.headers) || {};
  const location = headers.Location || headers.location || "";

  if (
    status === 403 ||
    location.includes("cn.bing.com") ||
    location.includes("unsupported") ||
    res.data.includes("Copilot is not available")
  ) {
    result.Copilot = "<b>Copilot: </b>未支持 🚫";
  } else if (status === 200 || (status >= 300 && status < 400)) {
    result.Copilot = "<b>Copilot: </b>支持 🎉";
  } else {
    result.Copilot = "<b>Copilot: </b>检测失败 ❗️";
  }
}

// 5. Perplexity 检测
async function testPerplexity() {
  const [page, trace] = await Promise.all([
    httpGet("https://www.perplexity.ai/", { timeout: 6000, "auto-redirect": false }),
    httpGet("https://www.perplexity.ai/cdn-cgi/trace", { timeout: 5000 })
  ]);
  if (page.err && trace.err) {
    result.Perplexity = "<b>Perplexity: </b>检测失败 ❗️";
    return;
  }
  const region = parseCfTraceLoc(trace.data);
  const status = (page.resp && page.resp.status) || 0;
  if (status === 403 || (region && COMMON_BLOCKED_REGIONS.has(region))) {
    result.Claude = `<b>Claude: </b>未支持\\({region ? ` (${region})` : ""} 🚫`; } else if (region) { result.Claude = `<b>Claude: </b>支持\\){arrow}⟦\\({getFlag(region)}\\){region}⟧ 🎉`;
  } else if (status === 200 || status === 302) {
    result.Claude = "<b>Claude: </b>支持 🎉";
  } else {
    result.Claude = "<b>Claude: </b>检测失败 ❗️";
  }
}

// 3. Google Gemini 检测
async function testGemini() {
  const res = await httpGet("https://gemini.google.com/", {
    timeout: 6000,
    "auto-redirect": false,
    headers: {
      "Accept-Language": "en-US,en;q=0.9"
    }
  });
  if (res.err) {
    result.Gemini = "<b>Gemini: </b>检测失败 ❗️";
    return;
  }
  const status = (res.resp && res.resp.status) || 0;
  const headers = (res.resp && res.resp.headers) || {};
  const location = headers.Location || headers.location || "";

  if (
    status === 403 ||
    location.includes("unavailable") ||
    location.includes("support.google.com/gemini") ||
    res.data.includes("isn't currently supported") ||
    res.data.includes("not available in your country")
  ) {
    result.Gemini = "<b>Gemini: </b>未支持 🚫";
  } else if (status === 200 || (status >= 300 && status < 400)) {
    const m = res.data.match(/"([A-Z]{2})","https:\/\/gemini\.google\.com/);
    const region = m ? m[1] : "";
    result.Gemini = region
      ? `<b>Gemini: </b>支持\\({arrow}⟦\\){getFlag(region)} \\({region}⟧ 🎉` : "<b>Gemini: </b>支持 🎉"; } else { result.Gemini = "<b>Gemini: </b>检测失败 ❗️"; } }  // 4. Microsoft Copilot 检测 async function testCopilot() { const res = await httpGet("https://copilot.microsoft.com/", { timeout: 6000, "auto-redirect": false }); if (res.err) { result.Copilot = "<b>Copilot: </b>检测失败 ❗️"; return; } const status = (res.resp && res.resp.status) || 0; const headers = (res.resp && res.resp.headers) || {}; const location = headers.Location || headers.location || "";  if ( status === 403 || location.includes("cn.bing.com") || location.includes("unsupported") || res.data.includes("Copilot is not available") ) { result.Copilot = "<b>Copilot: </b>未支持 🚫"; } else if (status === 200 || (status >= 300 && status < 400)) { result.Copilot = "<b>Copilot: </b>支持 🎉"; } else { result.Copilot = "<b>Copilot: </b>检测失败 ❗️"; } }  // 5. Perplexity 检测 async function testPerplexity() { const [page, trace] = await Promise.all([ httpGet("https://www.perplexity.ai/", { timeout: 6000, "auto-redirect": false }), httpGet("https://www.perplexity.ai/cdn-cgi/trace", { timeout: 5000 }) ]); if (page.err && trace.err) { result.Perplexity = "<b>Perplexity: </b>检测失败 ❗️"; return; } const region = parseCfTraceLoc(trace.data); const status = (page.resp && page.resp.status) || 0; if (status === 403 || (region && COMMON_BLOCKED_REGIONS.has(region))) { result.Perplexity = `<b>Perplexity: </b>未支持\\){region ? ` (${region})` : ""} 🚫`;
  } else if (region) {
    result.Perplexity = `<b>Perplexity: </b>支持${arrow}⟦${getFlag(region)} ${region}⟧ 🎉`;
  } else if (status === 200 || status === 302) {
    result.Perplexity = "<b>Perplexity: </b>支持 🎉";
  } else {
    result.Perplexity = "<b>Perplexity: </b>检测失败 ❗️";
  }
}

// 6. Grok (xAI) 检测
async function testGrok() {
  const [page, trace] = await Promise.all([
    httpGet("https://grok.com/", { timeout: 6000, "auto-redirect": false }),
    httpGet("https://grok.com/cdn-cgi/trace", { timeout: 5000 })
  ]);
  if (page.err && trace.err) {
    result.Grok = "<b>Grok: </b>检测失败 ❗️";
    return;
  }
  const region = parseCfTraceLoc(trace.data);
  const status = (page.resp && page.resp.status) || 0;
  if (status === 403 || (region && COMMON_BLOCKED_REGIONS.has(region))) {
    result.Claude = `<b>Claude: </b>未支持\\({region ? ` (${region})` : ""} 🚫`; } else if (region) { result.Claude = `<b>Claude: </b>支持\\){arrow}⟦\\({getFlag(region)}\\){region}⟧ 🎉`;
  } else if (status === 200 || status === 302) {
    result.Claude = "<b>Claude: </b>支持 🎉";
  } else {
    result.Claude = "<b>Claude: </b>检测失败 ❗️";
  }
}

// 3. Google Gemini 检测
async function testGemini() {
  const res = await httpGet("https://gemini.google.com/", {
    timeout: 6000,
    "auto-redirect": false,
    headers: {
      "Accept-Language": "en-US,en;q=0.9"
    }
  });
  if (res.err) {
    result.Gemini = "<b>Gemini: </b>检测失败 ❗️";
    return;
  }
  const status = (res.resp && res.resp.status) || 0;
  const headers = (res.resp && res.resp.headers) || {};
  const location = headers.Location || headers.location || "";

  if (
    status === 403 ||
    location.includes("unavailable") ||
    location.includes("support.google.com/gemini") ||
    res.data.includes("isn't currently supported") ||
    res.data.includes("not available in your country")
  ) {
    result.Gemini = "<b>Gemini: </b>未支持 🚫";
  } else if (status === 200 || (status >= 300 && status < 400)) {
    const m = res.data.match(/"([A-Z]{2})","https:\/\/gemini\.google\.com/);
    const region = m ? m[1] : "";
    result.Gemini = region
      ? `<b>Gemini: </b>支持\\({arrow}⟦\\){getFlag(region)} \\({region}⟧ 🎉` : "<b>Gemini: </b>支持 🎉"; } else { result.Gemini = "<b>Gemini: </b>检测失败 ❗️"; } }  // 4. Microsoft Copilot 检测 async function testCopilot() { const res = await httpGet("https://copilot.microsoft.com/", { timeout: 6000, "auto-redirect": false }); if (res.err) { result.Copilot = "<b>Copilot: </b>检测失败 ❗️"; return; } const status = (res.resp && res.resp.status) || 0; const headers = (res.resp && res.resp.headers) || {}; const location = headers.Location || headers.location || "";  if ( status === 403 || location.includes("cn.bing.com") || location.includes("unsupported") || res.data.includes("Copilot is not available") ) { result.Copilot = "<b>Copilot: </b>未支持 🚫"; } else if (status === 200 || (status >= 300 && status < 400)) { result.Copilot = "<b>Copilot: </b>支持 🎉"; } else { result.Copilot = "<b>Copilot: </b>检测失败 ❗️"; } }  // 5. Perplexity 检测 async function testPerplexity() { const [page, trace] = await Promise.all([ httpGet("https://www.perplexity.ai/", { timeout: 6000, "auto-redirect": false }), httpGet("https://www.perplexity.ai/cdn-cgi/trace", { timeout: 5000 }) ]); if (page.err && trace.err) { result.Perplexity = "<b>Perplexity: </b>检测失败 ❗️"; return; } const region = parseCfTraceLoc(trace.data); const status = (page.resp && page.resp.status) || 0; if (status === 403 || (region && COMMON_BLOCKED_REGIONS.has(region))) { result.Perplexity = `<b>Perplexity: </b>未支持\\){region ? ` (${region})` : ""} 🚫`;
  } else if (region) {
    result.Perplexity = `<b>Perplexity: </b>支持\\({arrow}⟦\\){getFlag(region)} \\({region}⟧ 🎉`; } else if (status === 200 || status === 302) { result.Perplexity = "<b>Perplexity: </b>支持 🎉"; } else { result.Perplexity = "<b>Perplexity: </b>检测失败 ❗️"; } }  // 6. Grok (xAI) 检测 async function testGrok() { const [page, trace] = await Promise.all([ httpGet("https://grok.com/", { timeout: 6000, "auto-redirect": false }), httpGet("https://grok.com/cdn-cgi/trace", { timeout: 5000 }) ]); if (page.err && trace.err) { result.Grok = "<b>Grok: </b>检测失败 ❗️"; return; } const region = parseCfTraceLoc(trace.data); const status = (page.resp && page.resp.status) || 0; if (status === 403 || (region && COMMON_BLOCKED_REGIONS.has(region))) { result.Grok = `<b>Grok: </b>未支持\\){region ? ` (${region})` : ""} 🚫`;
  } else if (region) {
    result.Claude = `<b>Claude: </b>支持\\({arrow}⟦\\){getFlag(region)} \\({region}⟧ 🎉`; } else if (status === 200 || status === 302) { result.Claude = "<b>Claude: </b>支持 🎉"; } else { result.Claude = "<b>Claude: </b>检测失败 ❗️"; } }  // 3. Google Gemini 检测 async function testGemini() { const res = await httpGet("https://gemini.google.com/", { timeout: 6000, "auto-redirect": false, headers: { "Accept-Language": "en-US,en;q=0.9" } }); if (res.err) { result.Gemini = "<b>Gemini: </b>检测失败 ❗️"; return; } const status = (res.resp && res.resp.status) || 0; const headers = (res.resp && res.resp.headers) || {}; const location = headers.Location || headers.location || "";  if ( status === 403 || location.includes("unavailable") || location.includes("support.google.com/gemini") || res.data.includes("isn't currently supported") || res.data.includes("not available in your country") ) { result.Gemini = "<b>Gemini: </b>未支持 🚫"; } else if (status === 200 || (status >= 300 && status < 400)) { const m = res.data.match(/"([A-Z]{2})","https:\/\/gemini\.google\.com/); const region = m ? m[1] : ""; result.Gemini = region ? `<b>Gemini: </b>支持\\){arrow}⟦\\({getFlag(region)}\\){region}⟧ 🎉`
      : "<b>Gemini: </b>支持 🎉";
  } else {
    result.Gemini = "<b>Gemini: </b>检测失败 ❗️";
  }
}

// 4. Microsoft Copilot 检测
async function testCopilot() {
  const res = await httpGet("https://copilot.microsoft.com/", {
    timeout: 6000,
    "auto-redirect": false
  });
  if (res.err) {
    result.Copilot = "<b>Copilot: </b>检测失败 ❗️";
    return;
  }
  const status = (res.resp && res.resp.status) || 0;
  const headers = (res.resp && res.resp.headers) || {};
  const location = headers.Location || headers.location || "";

  if (
    status === 403 ||
    location.includes("cn.bing.com") ||
    location.includes("unsupported") ||
    res.data.includes("Copilot is not available")
  ) {
    result.Copilot = "<b>Copilot: </b>未支持 🚫";
  } else if (status === 200 || (status >= 300 && status < 400)) {
    result.Copilot = "<b>Copilot: </b>支持 🎉";
  } else {
    result.Copilot = "<b>Copilot: </b>检测失败 ❗️";
  }
}

// 5. Perplexity 检测
async function testPerplexity() {
  const [page, trace] = await Promise.all([
    httpGet("https://www.perplexity.ai/", { timeout: 6000, "auto-redirect": false }),
    httpGet("https://www.perplexity.ai/cdn-cgi/trace", { timeout: 5000 })
  ]);
  if (page.err && trace.err) {
    result.Perplexity = "<b>Perplexity: </b>检测失败 ❗️";
    return;
  }
  const region = parseCfTraceLoc(trace.data);
  const status = (page.resp && page.resp.status) || 0;
  if (status === 403 || (region && COMMON_BLOCKED_REGIONS.has(region))) {
    result.Perplexity = `<b>Perplexity: </b>未支持\\({region ? ` (${region})` : ""} 🚫`; } else if (region) { result.Perplexity = `<b>Perplexity: </b>支持\\){arrow}⟦\\({getFlag(region)}\\){region}⟧ 🎉`;
  } else if (status === 200 || status === 302) {
    result.Perplexity = "<b>Perplexity: </b>支持 🎉";
  } else {
    result.Perplexity = "<b>Perplexity: </b>检测失败 ❗️";
  }
}

// 6. Grok (xAI) 检测
async function testGrok() {
  const [page, trace] = await Promise.all([
    httpGet("https://grok.com/", { timeout: 6000, "auto-redirect": false }),
    httpGet("https://grok.com/cdn-cgi/trace", { timeout: 5000 })
  ]);
  if (page.err && trace.err) {
    result.Grok = "<b>Grok: </b>检测失败 ❗️";
    return;
  }
  const region = parseCfTraceLoc(trace.data);
  const status = (page.resp && page.resp.status) || 0;
  if (status === 403 || (region && COMMON_BLOCKED_REGIONS.has(region))) {
    result.Grok = `<b>Grok: </b>未支持\\({region ? ` (${region})` : ""} 🚫`; } else if (region) { result.Grok = `<b>Grok: </b>支持\\){arrow}⟦\\({getFlag(region)}\\){region}⟧ 🎉`;
  } else if (status === 200 || status === 302) {
    result.Grok = "<b>Grok: </b>支持 🎉";
  } else {
    result.Grok = "<b>Grok: </b>检测失败 ❗️";
  }
}

Promise.all([
  testChatGPT(),
  testClaude(),
  testGemini(),
  testCopilot(),
  testPerplexity(),
  testGrok()
]).then(() => {
  const body = [
    result.ChatGPT,
    result.Claude,
    result.Gemini,
    result.Copilot,
    result.Perplexity,
    result.Grok
  ].join("</br></br>");

  const content =
    `<p style="text-align: center; font-family: -apple-system; font-size: large; font-weight: thin">` +
    `------------------------------------</br>` +
    body +
    `</br>------------------------------------</br>` +
    `<font color=#CD5C5C><b>节点</b> ➟ ${nodeName}</font>` +
    `</p>`;

  \$done({
    title: result.title,
    htmlMessage: content
  });
});
