(function () {
'use strict';
const SITE = 'https://pornavhd.com';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const absUrl = (href, base) => {
  if (!href) return '';
  try { const u = new URL(href, base || SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
// WordPress 视频站：列表卡片是 <a href="/<年>/<月>/<日>/<slug>/"><img
// src="…/wp-content/uploads/…">；翻页 /page/N/；搜索是标准 WP /?s=<词>。
const POST_RE = /^https:\/\/pornavhd\.com\/(\d{4}\/\d{1,2}\/\d{1,2}\/[^/]+)\/?$/;
const parseCards = (doc) => {
  const out = [], seen = new Set();
  for (const a of doc.querySelectorAll('a[href]')) {
    const href = absUrl(a.getAttribute('href') || '');
    const m = POST_RE.exec(href);
    if (!m || seen.has(m[1])) continue;
    const img = a.querySelector('img');
    if (!img) continue;
    const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
    if (src.indexOf('wp-content/uploads') < 0) continue;
    const title = clean(img.getAttribute('alt') || img.getAttribute('title') || m[1].split('/').pop().replace(/_/g, ' '));
    if (!title) continue;
    seen.add(m[1]);
    out.push({ id: m[1], title, cover: absUrl(src), url: SITE + '/' + m[1] + '/' });
  }
  return out;
};
const parseMaxPage = (doc) => {
  let max = 1;
  for (const a of doc.querySelectorAll('a[href]')) {
    const m = /\/page\/(\d+)\//.exec(a.getAttribute('href') || '');
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max;
};
const parseId = (value) => {
  const id = String(value || '').trim().replace(/^\/+|\/+$/g, '');
  if (!/^\d{4}\/\d{1,2}\/\d{1,2}\/[^/]+$/.test(id)) throw Park.error('NOT_FOUND', '视频编号无效');
  return id;
};
// ---- 详情页直链提取（与原站 WordPress 详情页结构一致）----
const AD_BITS = ['google', 'facebook', 'twitter', 'doubleclick', 'googlesyndication',
  'whitetrafsa', 'creative.', 'trafficjunky', 'exoclick', 'juicyads', 'popcash',
  'adsterra', 'propellerads'];
const FALLBACK_HOSTS = ['streamtape.com', 'playerrecord.cfd', 'recordplay.biz'];
const isDirectMedia = (u) => /\.(?:mp4|m3u8)(?:\/?[?#][^\s"'\\]*)?$/i.test(String(u || '').trim());
const scanMedia = (html) => {
  const text = String(html || '').replace(/&amp;/g, '&').replace(/\\\//g, '/');
  const out = [];
  const re = /https?:\/\/[^\s"'\\]+?\.(?:mp4|m3u8)(?![\w.])(?:[?#][^\s"'\\]*)?/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const u = m[0];
    const fn = u.split('/').pop().split('?')[0].split('#')[0].toLowerCase();
    if (/(thumb|preview|poster)/.test(fn)) continue;
    if (!out.includes(u)) out.push(u);
  }
  return out;
};
const parseWpVideo = (html, url, doc) => {
  let video = '';
  for (const tag of [...doc.querySelectorAll('video'), ...doc.querySelectorAll('source')]) {
    const src = (tag.getAttribute('src') || '').replace(/\\\//g, '/');
    if (src && isDirectMedia(src)) { video = absUrl(src, url); break; }
  }
  if (!video) {
    const m = /"contentUrl"\s*:\s*"([^"]+)"/.exec(String(html || ''));
    if (m) {
      const cu = m[1].replace(/\\\//g, '/').replace(/&amp;/g, '&');
      if (isDirectMedia(cu)) video = absUrl(cu, url);
    }
  }
  if (!video) {
    const urls = scanMedia(html);
    if (urls.length) {
      const slug = url.replace(/\/+$/, '').split('/').pop();
      const scoped = slug ? urls.filter((u) => u.indexOf(slug) >= 0) : [];
      if (scoped.length) video = scoped[0];
      else {
        const scope = doc.querySelector('div.entry-content, div.article-content, div.post-content, article');
        if (scope) {
          const inScope = scanMedia(scope.outerHTML || '');
          if (inScope.length) video = inScope[0];
        }
        if (!video) video = urls[0];
      }
    }
  }
  const iframes = [];
  for (const tag of doc.querySelectorAll('iframe')) {
    const raw = (tag.getAttribute('src') || tag.getAttribute('data-src') || tag.getAttribute('data-lazy-src') || '').trim();
    const src = absUrl(raw, url);
    if (!src) continue;
    const low = src.toLowerCase();
    if (AD_BITS.some((b) => low.indexOf(b) >= 0)) continue;
    const hostParts = new URL(src).hostname.toLowerCase().split('.');
    if (['ads', 'ad', 'popads', 'adcash', 'adserver', 'pop'].some((p) => hostParts.includes(p))) continue;
    if (!iframes.includes(src)) iframes.push(src);
  }
  return { video, iframes };
};
const thumbOf = (doc) => {
  for (const im of doc.querySelectorAll('img')) {
    const src = im.getAttribute('src') || im.getAttribute('data-src') || '';
    const low = src.toLowerCase();
    if (/(logo|avatar|favicon)/.test(low)) continue;
    if (src.indexOf('wp-content/uploads') >= 0) return absUrl(src);
  }
  return '';
};
const isFallbackHost = (u) => {
  let host = '';
  try { host = new URL(u).hostname.toLowerCase(); } catch (_) { return false; }
  return FALLBACK_HOSTS.some((h) => host === h || host.endsWith('.' + h));
};
Park.register({
  i18n: {
    'zh-Hant': { 'WordPress 视频站，支持最新、搜索与嵌页直链播放': 'WordPress 影片站，支援最新、搜尋與嵌頁直鏈播放' },
    ja: { 'WordPress 视频站，支持最新、搜索与嵌页直链播放': 'WordPress動画サイト。最新・検索・埋め込み直リンク再生に対応' },
    ko: { 'WordPress 视频站，支持最新、搜索与嵌页直链播放': 'WordPress 동영상 사이트, 최신·검색·임베드 직링크 재생 지원' },
    en: { 'WordPress 视频站，支持最新、搜索与嵌页直链播放': 'WordPress video site with latest, search and embed direct-link playback' },
    es: { 'WordPress 视频站，支持最新、搜索与嵌页直链播放': 'Sitio de vídeos WordPress con novedades, búsqueda y reproducción por enlace directo' },
    ru: { 'WordPress 视频站，支持最新、搜索与嵌页直链播放': 'WordPress-видео: новинки, поиск и воспроизведение по прямой ссылке' },
    ar: { 'WordPress 视频站，支持最新、搜索与嵌页直链播放': 'موقع فيديوهات ووردبريس مع الأحدث والبحث والتشغيل برابط مباشر' },
  },
  key: 'pornavhd', name: 'PornavHD', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'video', category: 'adult', color: '#0EA5E9',
  homepage: SITE + '/', description: 'WordPress 视频站，支持最新、搜索与嵌页直链播放',
  domains: ['pornavhd.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['pornavhd\\.com/(\\d{4}/\\d{1,2}/\\d{1,2}/[^/]+)'],
  idPattern: '^\\d{4}/\\d{1,2}/\\d{1,2}/[^/]+$',
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 PornavHD 列表');
    const page = pageOf(req.page);
    const url = page <= 1 ? SITE + '/' : SITE + '/page/' + page + '/';
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    if (page <= 1 && !items.length) throw Park.error('PARSE', 'PornavHD 列表没有解析到卡片');
    return { items, page, hasNext: page < parseMaxPage(doc) };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    // WordPress 标准搜索 /?s=<词>，翻页 /page/N/?s=<词>。
    const url = page <= 1 ? SITE + '/' : SITE + '/page/' + page + '/';
    const r = this.http.ensureOk(await this.http.get(url, { params: { s: keyword } }));
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    return { items, page, hasNext: page < parseMaxPage(doc) };
  },
  async detail(id) {
    const pid = parseId(id);
    const url = SITE + '/' + pid + '/';
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    let title = clean((Park.html.text(doc.querySelector('title')) || '').split('|')[0]);
    if (!title) title = pid.split('/').pop().replace(/_/g, ' ');
    return { id: pid, title, cover: thumbOf(doc), url, chapters: null, singleChapterId: '_' };
  },
  async videos(id) {
    const pid = parseId(id);
    const url = SITE + '/' + pid + '/';
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const d = parseWpVideo(r.body, url, doc);
    let video = d.video;
    // 详情页无直链时跟随全部非广告 iframe（串行，404/410 的嵌页直接跳过），
    // 在嵌页里用同样规则再找一层直链。
    if (!video) {
      for (const src of d.iframes) {
        try {
          const er = await this.http.get(src, { headers: { Referer: url } });
          if (!er.ok) continue;
          const ed = parseWpVideo(er.body, src, Park.html.parse(er.body));
          if (ed.video) { video = ed.video; break; }
        } catch (_) { /* 嵌页打不开就跳过，不拖垮详情 */ }
      }
    }
    if (!video) throw Park.error('UNSUPPORTED', '此视频没有可用的直链');
    const isHls = /\.m3u8/i.test(video.split('?')[0]);
    return [{ url: video, format: isHls ? 'hls' : 'mp4', label: '原画', quality: 0,
      preferred: true, headers: { Referer: url } }];
  },
  // 挖不到直链时，白名单播放器嵌页（StreamWish 系）走应用内网页播放；
  // 404 死嵌页跳过，没有可用嵌页时报 UNSUPPORTED，由调用方如实展示。
  async webVideo(id) {
    const pid = parseId(id);
    const url = SITE + '/' + pid + '/';
    const r = this.http.ensureOk(await this.http.get(url));
    const d = parseWpVideo(r.body, url, Park.html.parse(r.body));
    const target = d.iframes.find((s) => isFallbackHost(s));
    if (!target) throw Park.error('UNSUPPORTED', '此视频没有可用的播放器嵌页');
    const host = new URL(target).hostname;
    return { url: target, navigationDomains: [host], frameDomains: [host] };
  },
});
})();
