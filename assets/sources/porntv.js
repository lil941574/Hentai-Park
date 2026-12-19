(function () {
'use strict';
const SITE = 'https://www.porntv.com';
const STAR = 'mollyflwers';
const DEAD_DOMAINS = new Set(['abxxx.tube', 'vid-ip.com']);
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const absUrl = (href, base) => {
  if (!href) return '';
  try { const u = new URL(href, base || SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const targetDomain = (target) => {
  let host = '';
  try { host = new URL(target || '').hostname.toLowerCase(); } catch (_) { return ''; }
  return host.indexOf('www.') === 0 ? host.slice(4) : host;
};
// ---- /out 跳转解码：/out?c=…&l=<base64url>&v=3（或旧式 /out/?l=…），
// l 解出后是一段带二进制帧的目标 URL，抠出第一个 http(s)://… 链接。
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const b64urlDecode = (s) => {
  let t = String(s || '').replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '');
  let out = '';
  const quad = (a, b, c, d) => (B64.indexOf(a) << 18) | (B64.indexOf(b) << 12) | (B64.indexOf(c) << 6) | B64.indexOf(d);
  let i = 0;
  for (; i + 4 <= t.length; i += 4) {
    const n = quad(t[i], t[i + 1], t[i + 2], t[i + 3]);
    out += String.fromCharCode((n >> 16) & 255, (n >> 8) & 255, n & 255);
  }
  const rem = t.length - i;
  if (rem === 2) { const n = (B64.indexOf(t[i]) << 6) | B64.indexOf(t[i + 1]); out += String.fromCharCode((n >> 4) & 255); }
  else if (rem === 3) { const n = (B64.indexOf(t[i]) << 12) | (B64.indexOf(t[i + 1]) << 6) | B64.indexOf(t[i + 2]); out += String.fromCharCode((n >> 10) & 255, (n >> 2) & 255); }
  return out;
};
const decodeOut = (url) => {
  const m = /[?&]l=([^&]+)/.exec(url || '') || /\/out\/\?l=([A-Za-z0-9+/=_-]+)/.exec(url || '');
  if (m) {
    let raw = m[1];
    try { raw = decodeURIComponent(raw); } catch (_) { /* 保持原值 */ }
    const dec = b64urlDecode(raw);
    const u = /https?:\/\/[^\s"'<>\\\x00-\x1f]+/.exec(dec);
    if (u) return u[0];
  }
  return url || '';
};
// ---- 列表：div.card[data-public-id]，标题在 a.item-title，封面在
// img.item-image，来源站在 a.item-source；abxxx / vid-ip 的详情页是空壳，
// 静态路径永远拿不到可播地址，列表层直接过滤（解不出的不过滤，别误删）。
const parseCards = (doc) => {
  const out = [], seen = new Set();
  for (const card of doc.querySelectorAll('div.card[data-public-id]')) {
    const pid = card.getAttribute('data-public-id') || '';
    if (!pid || seen.has(pid)) continue;
    const link = card.querySelector('a.item-title');
    if (!link) continue;
    const rawHref = link.getAttribute('href') || '';
    const detail = rawHref.indexOf('http') === 0 ? rawHref : SITE + rawHref;
    const target = decodeOut(detail);
    if (target !== detail && DEAD_DOMAINS.has(targetDomain(target))) continue;
    const img = card.querySelector('img.item-image');
    const cover = img ? absUrl(img.getAttribute('data-original') || img.getAttribute('src') || '') : '';
    let title = clean(Park.html.text(link) || (img && img.getAttribute('alt')) || pid);
    if (title.indexOf('No video available ') === 0) title = title.slice('No video available '.length).trim();
    if (title === 'No video available' && img && img.getAttribute('alt')) title = clean(img.getAttribute('alt'));
    const durM = /(\d{1,2}:\d{2}(?::\d{2})?)/.exec(clean(Park.html.text(card)));
    let srcSite = '';
    const s = card.querySelector('a.item-source');
    if (s) srcSite = clean(Park.html.text(s));
    if (title.toLowerCase() === STAR.toLowerCase() && srcSite) title = title + ' · ' + srcSite;
    seen.add(pid);
    // id 用本站 /out 跳转链接本身：详情要靠它解出目标站，public-id 解不出目标。
    const id = detail.replace(/^https:\/\/www\.porntv\.com/, '');
    out.push({ id, title, cover, authors: [STAR], duration: durM ? durM[1] : undefined, url: detail });
  }
  return out;
};
const parseMaxPage = (doc) => {
  let max = 1;
  for (const a of doc.querySelectorAll('a[href]')) {
    const m = /[?&]page=(\d+)/.exec(a.getAttribute('href') || '');
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max;
};
// ---- 目标站直链提取（播放器配置优先，广告/预告片/别的视频一律排除，
// 拿不到就返回空，绝不猜一个错的地址去播）----
const AD_URL_BITS = ['thepornapi.com/native', '/native/', 'mini-video', 'miniVideo',
  'aberatii', 'doubleclick', 'googlesyndication', 'trafficjunky', 'exoclick',
  'juicyads', 'popcash', 'adsterra', 'propellerads', 'whitetrafsa'];
const PREVIEW_FN_BITS = ['preview', 'trailer'];
const IFRAME_AD_BITS = ['google', 'facebook', 'twitter', 'doubleclick', 'googlesyndication',
  'whitetrafsa', 'creative.', 'trafficjunky', 'exoclick', 'juicyads', 'popcash',
  'adsterra', 'propellerads'];
const isAdUrl = (u) => AD_URL_BITS.some((b) => (u || '').toLowerCase().indexOf(b) >= 0);
const isDirectMedia = (u) => /\.(?:mp4|m3u8)(?:\/?[?#][^\s"'\\]*)?$/i.test(String(u || '').trim());
const fileNameOf = (u) => (u || '').split('/').pop().split('?')[0].split('#')[0].toLowerCase();
const inAdContainer = (tag) => {
  let node = tag;
  for (let i = 0; i < 5 && node; i++) {
    const cls = String((node.getAttribute && node.getAttribute('class')) || '').toLowerCase().split(/\s+/);
    const idAttr = String((node.getAttribute && node.getAttribute('id')) || '').toLowerCase();
    for (const tok of [...cls, idAttr]) {
      if (!tok) continue;
      if (tok === 'ad' || tok === 'ads' || tok === 'advert' || tok === 'advertisement'
        || tok.indexOf('native-ad') >= 0 || tok.indexOf('advert') >= 0
        || tok.indexOf('ad-') === 0 || tok.endsWith('-ad')
        || tok.indexOf('ads-') === 0 || tok.endsWith('-ads')) return true;
    }
    if (node.tagName && node.tagName.toLowerCase() === 'a') {
      const href = (node.getAttribute && node.getAttribute('href')) || '';
      if (isAdUrl(href)) return true;
    }
    node = node.parentNode;
  }
  return false;
};
const videoKeys = (target) => {
  const keys = new Set();
  let path = '';
  try { path = new URL(target).pathname; } catch (_) { path = target || ''; }
  for (const m of path.matchAll(/\d{5,}/g)) keys.add(m[0]);
  const vm = /video-(\w+)/.exec(target || '');
  if (vm) keys.add(vm[1]);
  return keys;
};
const jsonldContentUrls = (html) => {
  const out = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>(.*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html || '')) !== null) {
    let d;
    try { d = JSON.parse(m[1]); } catch (_) { continue; }
    const stack = [d];
    while (stack.length) {
      const cur = stack.pop();
      if (Array.isArray(cur)) { stack.push(...cur); continue; }
      if (cur && typeof cur === 'object') {
        const t = cur['@type'];
        const types = Array.isArray(t) ? t : [t];
        if (types.some((x) => typeof x === 'string' && x.toLowerCase().indexOf('videoobject') >= 0)) {
          const u = cur.contentUrl;
          if (typeof u === 'string' && u.indexOf('http') === 0 && !out.includes(u)) out.push(u);
        }
        for (const v of Object.values(cur)) stack.push(v);
      }
    }
  }
  return out;
};
const scanMedia = (html) => {
  const text = String(html || '').replace(/&amp;/g, '&').replace(/\\\//g, '/');
  const out = [];
  const re = /https?:\/\/[^\s"'\\]+?\.(?:mp4|m3u8)(?![\w.])(?:[?#][^\s"'\\]*)?/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const u = m[0];
    const fn = fileNameOf(u);
    if (/(thumb|preview|poster)/.test(fn)) continue;
    if (!out.includes(u)) out.push(u);
  }
  return out;
};
// 目标页内按可信度分层收集候选，最后统一按清晰度排序（mp4 优先于 m3u8）。
const pickMp4 = (html, doc, base) => {
  const cands = [];
  const push = (u) => {
    if (!u) return;
    const a = absUrl(u, base);
    if (a && !cands.includes(a)) cands.push(a);
  };
  const keys = videoKeys(base);
  const unesc = String(html || '').replace(/\\\//g, '/');
  // 0. 播放器配置 video_url（KVS 站的真实播放源，带 token 的那条）。
  const vm = /video_url\s*:\s*['"](https?:\/\/[^'"]+)['"]/.exec(unesc);
  if (vm) {
    const u0 = vm[1];
    const fn0 = fileNameOf(u0);
    if (isDirectMedia(u0) && !isAdUrl(u0) && !PREVIEW_FN_BITS.some((b) => fn0.indexOf(b) >= 0)
      && (!keys.size || [...keys].some((k) => u0.indexOf(k) >= 0))) push(u0);
  }
  // 1. JSON-LD VideoObject contentUrl（只收进候选，不直接返回）。
  for (const u of jsonldContentUrls(html)) {
    if (isAdUrl(u)) continue;
    if (isDirectMedia(u) || u.indexOf('/stream') >= 0 || u.indexOf('/media/') >= 0) {
      push(u.replace(/\.((?:mp4|m3u8))\/$/, '.$1'));
    }
  }
  // 2. 播放器配置 "file"：只取第一个（主播放源）。
  const fm = /"file"\s*:\s*"(https?:\/\/[^"]+\.(?:m3u8|mp4)[^"]*)"/.exec(unesc);
  if (fm && !isAdUrl(fm[1])) push(fm[1].replace(/\\\//g, '/'));
  // 3. <video>/<source>（广告容器里的不要）。
  for (const tag of [...doc.querySelectorAll('video'), ...doc.querySelectorAll('source')]) {
    if (inAdContainer(tag)) continue;
    const src = (tag.getAttribute('src') || '').replace(/\\\//g, '/');
    if (src && isDirectMedia(src) && !isAdUrl(src)) push(src);
  }
  // 4. 全页扫描：只认属于本视频的候选。
  for (const u of scanMedia(html)) {
    if (isAdUrl(u)) continue;
    const fn = fileNameOf(u);
    if (PREVIEW_FN_BITS.some((b) => fn.indexOf(b) >= 0)) continue;
    if (keys.size && ![...keys].some((k) => u.indexOf(k) >= 0)) continue;
    push(u);
  }
  // 5. 兜底：过滤后全页只剩唯一候选才接受。
  if (!cands.length) {
    const all = scanMedia(html).filter((u) => !isAdUrl(u) && !PREVIEW_FN_BITS.some((b) => fileNameOf(u).indexOf(b) >= 0));
    if (all.length === 1) push(all[0]);
  }
  const qualityOf = (u) => {
    const m = /(\d{3,4})[pP]/.exec(u || '');
    return m ? Number(m[1]) : 0;
  };
  cands.sort((a, b) => {
    const qa = qualityOf(a), qb = qualityOf(b);
    if (qa !== qb) return qb - qa;
    const aHls = /\.m3u8/i.test(a.split('?')[0]) ? 1 : 0;
    const bHls = /\.m3u8/i.test(b.split('?')[0]) ? 1 : 0;
    return aHls - bHls;
  });
  return cands[0] || '';
};
// PH 系站（itsrealamateurs/redtube）：真视频在 mediaDefinition 签名接口里。
const mediaDefinitionEndpoint = (html, base) => {
  const res = [
    /"format"\s*:\s*"mp4"\s*,\s*"videoUrl"\s*:\s*"([^"]+)"/,
    /"format"\s*:\s*"mp4".{0,200}?"videoUrl"\s*:\s*"([^"]+)"/s,
  ];
  for (const re of res) {
    const m = re.exec(html || '');
    if (m) return absUrl(m[1].replace(/\\\//g, '/'), base);
  }
  return '';
};
const pickMediaDefinition = (body) => {
  let d;
  try { d = JSON.parse(body || ''); } catch (_) { return ''; }
  if (!Array.isArray(d)) return '';
  let best = '', bestQ = -1;
  for (const it of d) {
    if (!it || typeof it !== 'object') continue;
    const u = it.videoUrl || '';
    if (typeof u !== 'string' || u.indexOf('http') !== 0) continue;
    if (it.defaultQuality) return u;
    const qm = /(\d+)/.exec(String(it.quality || ''));
    const q = qm ? Number(qm[1]) : 0;
    if (q > bestQ) { bestQ = q; best = u; }
  }
  return best;
};
// eporner 目标（占 PornTV 约六成）：页内 hash -> base36 变换 -> /xhr/video 取签名 mp4。
const epornerVideos = async function (target) {
  const vm = /\/video-([A-Za-z0-9]+)\//.exec(target);
  const id = vm ? vm[1] : '';
  if (!id) throw Park.error('UNSUPPORTED', 'eporner 视频地址解析失败');
  const page = await this.http.get(target, { headers: { Referer: SITE + '/' } });
  if (!page.ok) throw Park.error('HTTP', 'eporner 详情页请求失败', { status: page.status });
  const hm = /EP\.video\.player\.hash\s*=\s*['"]([a-f0-9]{32})['"]/i.exec(String(page.body || ''));
  const hash = hm ? hm[1] : '';
  if (!hash) throw Park.error('UNSUPPORTED', '此视频没有可用的 MP4');
  let transformed = '';
  for (let i = 0; i < 32; i += 8) transformed += parseInt(hash.slice(i, i + 8), 16).toString(36);
  const r = await this.http.get('https://www.eporner.com/xhr/video/' + encodeURIComponent(id), {
    params: { hash: transformed, device: 'generic', domain: 'www.eporner.com', fallback: 'false' },
  });
  if (!r.ok) throw Park.error('HTTP', 'eporner 媒体请求失败', { status: r.status });
  let mediaData;
  try { mediaData = r.json(); } catch (_) { throw Park.error('PARSE', 'eporner 返回的媒体无效'); }
  const sources = mediaData?.sources?.mp4 || mediaData?.sources || {};
  const out = [];
  for (const [label, entry] of Object.entries(sources)) {
    const url = typeof entry === 'string' ? entry : entry?.src;
    if (!/^https:\/\//i.test(String(url || ''))) continue;
    const quality = Number(String(label).replace(/\D/g, '')) || 0;
    out.push({ url: String(url), format: 'mp4', label: quality ? quality + 'P' : label,
      quality, headers: { Referer: 'https://www.eporner.com/' } });
  }
  out.sort((a, b) => b.quality - a.quality);
  if (out[0]) out[0].preferred = true;
  if (!out.length) throw Park.error('UNSUPPORTED', '此视频没有可用的 MP4');
  return out;
};
const targetOf = (id) => {
  const raw = String(id || '').trim();
  if (raw.indexOf('/out/') !== 0) throw Park.error('NOT_FOUND', '视频编号无效');
  const target = decodeOut(SITE + raw);
  if (!/^https?:\/\//.test(target)) throw Park.error('PARSE', 'PornTV 跳转链接解不出来');
  return target;
};
Park.register({
  i18n: {
    'zh-Hant': { '视频聚合站，目标站直链播放，支持影星页与搜索': '影片聚合站，目標站直鏈播放，支援影星頁與搜尋' },
    ja: { '视频聚合站，目标站直链播放，支持影星页与搜索': '動画アグリゲーター。リンク先直リンク再生、ポルノスター頁・検索に対応' },
    ko: { '视频聚合站，目标站直链播放，支持影星页与搜索': '동영상 모음 사이트, 대상 사이트 직링크 재생, 포르노스타 페이지·검색 지원' },
    en: { '视频聚合站，目标站直链播放，支持影星页与搜索': 'Video aggregator playing target-site direct links, with pornstar pages and search' },
    es: { '视频聚合站，目标站直链播放，支持影星页与搜索': 'Agregador de vídeos con reproducción por enlace directo del sitio de destino, páginas de estrellas y búsqueda' },
    ru: { '视频聚合站，目标站直链播放，支持影星页与搜索': 'Агрегатор видео: прямые ссылки целевых сайтов, страницы звёзд и поиск' },
    ar: { '视频聚合站，目标站直链播放，支持影星页与搜索': 'موقع تجميع فيديوهات بتشغيل الروابط المباشرة للموقع الهدف، مع صفحات النجمات والبحث' },
  },
  key: 'porntv', name: 'PornTV', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'video', category: 'adult', color: '#DC2626',
  homepage: SITE + '/', description: '视频聚合站，目标站直链播放，支持影星页与搜索',
  domains: ['porntv.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'mollyflwers', feeds: [{ key: 'mollyflwers', label: 'Mollyflwers' }],
  linkPatterns: ['porntv\\.com(/out/\\?[^"\'\\s]+)'],
  idPattern: '^/out/\\?.+$',
  async feed(key, req) {
    if (key !== 'mollyflwers') throw Park.error('CONFIG', '未知 PornTV 列表');
    const page = pageOf(req.page);
    const url = SITE + '/pornstar/' + STAR + (page > 1 ? '?page=' + page : '');
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    if (page <= 1 && !items.length) throw Park.error('PARSE', 'PornTV 列表没有解析到卡片');
    return { items, page, hasNext: page < parseMaxPage(doc) };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    // 站内搜索：/search/a/<词>（首页搜索链接的形态），翻页 ?page=N。
    const url = SITE + '/search/a/' + encodeURIComponent(keyword) + (page > 1 ? '?page=' + page : '');
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    return { items, page, hasNext: page < parseMaxPage(doc) };
  },
  async detail(id) {
    const target = targetOf(id);
    const r = this.http.ensureOk(await this.http.get(target, { headers: { Referer: SITE + '/' } }));
    const doc = Park.html.parse(r.body);
    let title = '';
    const og = doc.querySelector('meta[property="og:title"]');
    if (og && og.getAttribute('content')) title = clean(og.getAttribute('content'));
    if (!title) title = clean((Park.html.text(doc.querySelector('title')) || '').split(/[-|]/)[0]);
    const ogi = doc.querySelector('meta[property="og:image"]');
    return {
      id: String(id), title: title || '视频', cover: ogi ? (ogi.getAttribute('content') || '') : '',
      url: target, chapters: null, singleChapterId: '_',
    };
  },
  async videos(id) {
    const target = targetOf(id);
    if (targetDomain(target).indexOf('eporner') >= 0) return epornerVideos.call(this, target);
    const r = this.http.ensureOk(await this.http.get(target, { headers: { Referer: SITE + '/' } }));
    const doc = Park.html.parse(r.body);
    let video = pickMp4(r.body, doc, target);
    if (!video) {
      const md = mediaDefinitionEndpoint(r.body, target);
      if (md) {
        try {
          const mb = await this.http.get(md, { headers: { Referer: target } });
          if (mb.ok) video = pickMediaDefinition(mb.body);
        } catch (_) { /* 签名接口失败就继续走 iframe */ }
      }
    }
    if (!video) {
      // 跟一层非广告 iframe 再找（限 3 个，各自失败即跳过）。
      let tried = 0;
      for (const tag of doc.querySelectorAll('iframe')) {
        if (tried >= 3) break;
        const src = absUrl((tag.getAttribute('src') || '').trim(), target);
        if (!src || IFRAME_AD_BITS.some((b) => src.toLowerCase().indexOf(b) >= 0)) continue;
        tried++;
        try {
          const h2 = await this.http.get(src, { headers: { Referer: target } });
          if (!h2.ok) continue;
          video = pickMp4(h2.body, Park.html.parse(h2.body), src);
          if (video) break;
        } catch (_) { /* 嵌页打不开就跳过 */ }
      }
    }
    if (!video) throw Park.error('UNSUPPORTED', '目标站页面已打开但未找到可播直链');
    const isHls = /\.m3u8/i.test(video.split('?')[0]);
    return [{ url: video, format: isHls ? 'hls' : 'mp4', label: '原画', quality: 0,
      preferred: true, headers: { Referer: target } }];
  },
  // 挖不到直链时回退到目标站原页的应用内网页播放。
  async webVideo(id) {
    const target = targetOf(id);
    return { url: target, navigationDomains: [targetDomain(target)], frameDomains: [] };
  },
});
})();
