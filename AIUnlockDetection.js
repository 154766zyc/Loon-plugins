/*
 * 节点 AI 解锁查询
 * 适用于 Loon 节点长按菜单检测 (generic)
 * 检测项目：ChatGPT / Claude / Gemini / Copilot / Perplexity / Grok
 */

const inputParams = $environment.params || {};
const nodeName = inputParams.node || "";
const arrow = " ➟ ";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// 常见受限地区（Claude / Perplexity / Grok 等通常屏蔽这些地区）
const COMMON_BLOCKED_REGIONS = new Set(["CN", "HK", "MO", "RU", "BY", "KP", "IR", "SY", "CU"]);

const result = {
  title: "  节点 AI 解锁查询 v2",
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
  if (!/^[A-Z]{2}$/.test(norm)) return upper;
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
    $httpClient.get(params, (err, resp, data) => {
      resolve({ err, resp, data: typeof data === "string" ? data : "" });
    });
  });
}

// ChatGPT v2：只检查公开页面和出口地区，不代表账号可用性。
async function testChatGPT() {
  const set = text => { result.ChatGPT = '<b>ChatGPT: </b>' + text; };
  if (!nodeName) return set('缺少节点参数');
  const get = url => httpGet(url, {timeout: 8000, 'auto-redirect': false})
    .catch(() => ({err: true, data: ''}));
  const [page, trace] = await Promise.all([
    get('https://chatgpt.com/'), get('https://chatgpt.com/cdn-cgi/trace')
  ]);
  const status = r => Number(r.resp && (r.resp.status || r.resp.statusCode)) || 0;
  const code = status(page);
  const loc = !trace.err && status(trace) === 200 && /^loc=([A-Z]{2})\r?$/im.exec(trace.data);
  const region = loc ? loc[1].toUpperCase() : '';
  const suffix = region ? arrow + getFlag(region) + ' ' + region : '（地区未知）';
  const headers = (page.resp && page.resp.headers) || {};
  const key = Object.keys(headers).find(k => k.toLowerCase() === 'cf-mitigated');
  let errorCode = '';
  try {
    const obj = JSON.parse(page.data);
    errorCode = (obj.error || obj.detail || obj).code || '';
  } catch (_) { /* HTML */ }
  let label;
  if (/^unsupported_country(?:_region_territory)?$/i.test(errorCode) ||
      (code >= 400 && /^unsupported_country\s*$/i.test(page.data.trim()))) label = '地区受限';
  else if ((key && headers[key] === 'challenge') || /<title[^>]*>\s*(Just a moment|Attention Required)|window\._cf_chl_opt\s*=/i.test(page.data)) label = '需网页验证';
  else if (code === 403) label = '访问受阻 (403)';
  else if (code === 429) label = '请求限流 (429)';
  else if (code >= 400) label = 'HTTP ' + code;
  else if (page.err || !code) label = /timeout|timed out|超时/i.test(String(page.err)) ? '请求超时' : '连接失败';
  else if (code >= 300) label = '重定向 (' + code + ')';
  else if (code === 200 && /<html\b/i.test(page.data) && /chatgpt/i.test(page.data)) label = '网页可达';
  else label = '响应异常 (' + code + ')';
  set(label + suffix);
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
    result.Claude = `<b>Claude: </b>未支持${region ? ` (${region})` : ""} 🚫`;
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
    result.Perplexity = `<b>Perplexity: </b>未支持${region ? ` (${region})` : ""} 🚫`;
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
    result.Grok = `<b>Grok: </b>未支持${region ? ` (${region})` : ""} 🚫`;
  } else if (region) {
    result.Grok = `<b>Grok: </b>支持${arrow}⟦${getFlag(region)} ${region}⟧ 🎉`;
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
  ].join("<br><br>");

  const content =
    `<p style="text-align: center; font-family: -apple-system; font-size: large; font-weight: thin">` +
    `------------------------------------<br>` +
    body +
    `<br>------------------------------------<br>` +
    `<font color=#CD5C5C><b>节点</b> ➟ ${String(nodeName).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</font>` +
    `</p>`;

  $done({
    title: result.title,
    htmlMessage: content
  });
});
