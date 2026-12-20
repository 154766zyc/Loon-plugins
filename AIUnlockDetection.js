// Loon generic：公开页面检测，不使用账号，不执行网页脚本。
(async function () {
  const node = ($environment.params || {}).node;
  const sites = [
    ['ChatGPT','chatgpt.com','/',true], ['Claude','claude.ai','/login',true],
    ['Gemini','gemini.google.com','/'], ['Copilot','copilot.microsoft.com','/'],
    ['Perplexity','www.perplexity.ai','/',true], ['Grok','grok.com','/',true]
  ];
  const title = '节点 AI 解锁查询 v3';
  if (!node) return $done({title,htmlMessage:'待确认：未取得所选节点'});
  const escape = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  function get(url) {
    return new Promise(resolve => {
      let timer;
      function finish(err, resp, data) {
        if (timer && typeof clearTimeout === 'function') clearTimeout(timer);
        const r = resp || {};
        resolve({err, status:Number(r.status || r.statusCode) || 0, headers:r.headers || {}, body:typeof data === 'string' ? data.trim() : ''});
      }
      if (typeof setTimeout === 'function') timer = setTimeout(() => finish('timeout'),11000);
      try { $httpClient.get({url,node,timeout:8000,'auto-redirect':false,headers:{'Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8'}},finish); }
      catch (_) { finish('request'); }
    });
  }
  function extract(body) {
    if (/^[\[{]/.test(body)) {
      try {
        const j = JSON.parse(body), e = j.error || j.detail || j;
        return {code:e.code || e.type || j.code, text:typeof e === 'string' ? e : String(e.message || e.detail || j.message || '')};
      } catch (_) { return {text:''}; }
    }
    // 排除内嵌翻译表、模板和注释；保留标题与正文段落边界。
    const text = body.replace(/<!--[\s\S]*?-->/g,' ')
      .replace(/<(script|style|template|noscript|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
      .replace(/<\/?(?:title|h[1-6]|p|div|br|section|main|li)\b[^>]*>/gi,'\n')
      .replace(/<[^>]*>/g,'').replace(/&(?:nbsp|#160);/gi,' ').replace(/&(?:apos|#39|#x27);|’/gi,"'");
    return {text};
  }
  function restricted(line) {
    const t = line.trim().replace(/\s+/g,' ');
    if (!t || t.length > 240) return false;
    const zh = t.replace(/\s/g,'');
    return /^(?:(?:抱歉|很抱歉)[，,！!：:]?)?(?:(?:ChatGPT|Claude|Gemini|Copilot|Perplexity|Grok|本服务|此服务|该服务|此功能)\s*)?(?:暂时|目前|尚)?(?:在|于)?(?:该|此|您所在的?|你所在的?|您的|你的|当前|此一|該|您所在的國家或)?(?:国家或地区|國家或地區|国家|國家|地区|地區|区域|區域)(?:内)?(?:目前|暂时|暫時|尚|还|仍)?(?:不受支持|不受支援|不支持|不支援|不可用|无法使用|無法使用|未开放|未開放|暂不可用|暂不支持)(?:[。！!，,；;：:]|$)/i.test(zh) ||
      /^(?:sorry[,!]? )?(?:(?:chatgpt|openai|claude|gemini|copilot|perplexity|grok|this service|this app|it) )?(?:(?:is|isn't|isn’t) )?(?:currently )?(?:not (?:yet |currently )?(?:available|supported)|unavailable|unsupported|isn't (?:currently )?(?:available|supported)) in (?:your|this|the current) (?:country|region|location|territory)\b/i.test(t) ||
      /^(?:(?:your|this) (?:country|region|location|territory) (?:is (?:currently )?not|isn't) supported|unsupported country,? region,? (?:or )?territory|unsupported_country(?:_region_territory)?)(?:[.!,:]|$)/i.test(t);
  }
  function classify(r) {
    const s = r.status, body = r.body;
    const key = Object.keys(r.headers).find(k => k.toLowerCase() === 'cf-mitigated');
    if ((key && r.headers[key] === 'challenge') || /<title[^>]*>\s*(Just a moment|Attention Required)|window\._cf_chl_opt\s*=/i.test(body)) return '待确认 · 需验证';
    const info = extract(body);
    if (/^(?:unsupported_country(?:_region_territory)?|unsupported_region|region_not_supported|country_not_supported)$/i.test(info.code || '')) return '失败 · 地区错误码';
    if (info.text.split(/\n+/).some(restricted)) return '失败 · 地区提示';
    if (s >= 300) return '待确认 · ' + (s < 400 ? '跳转 ' : 'HTTP ') + s;
    if (r.err || !s) return /timeout|timed out|超时/i.test(String(r.err)) ? '待确认 · 超时' : '待确认 · 连接异常';
    if (!info.text.trim()) return '待确认 · 无正文';
    return s === 200 && /<(html|body|title)\b/i.test(body) ? '网页可达' : '待确认 · 未识别';
  }
  async function check([name,host,path,trace]) {
    const base = 'https://' + host;
    let label = '待确认 · 解析异常';
    try {
      const [page,geo] = await Promise.all([get(base + path),trace ? get(base + '/cdn-cgi/trace') : null]);
      label = classify(page);
      const m = geo && !geo.err && geo.status === 200 && /^loc=([A-Z]{2})\r?$/m.exec(geo.body);
      if (m) label += ' · ' + m[1];
    } catch (_) {}
    return '<b>' + name + ':</b> ' + label;
  }
  const rows = await Promise.all(sites.map(check));
  $done({title,htmlMessage:'<p style="font-family:-apple-system">' + rows.join('<br><br>') + '<br><br>节点：' + escape(node) + '<br><small>网页可达不代表已解锁</small></p>'});
})();
