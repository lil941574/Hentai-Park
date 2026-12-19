(function () {
'use strict';
const SITE = 'https://www.bili-fun.com';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
// 列表卡片：<a href="/video/<id>"><img alt="<标题>" src="<封面>">；
// 翻页是 /page/N（不带尾斜杠；带尾斜杠会 308 跳转回不带斜杠的地址）。
const parseCards = (doc) => {
  const out = [], seen = new Set();
  for (const a of doc.querySelectorAll('a[href^="/video/"]')) {
    const href = a.getAttribute('href') || '';
    const m = /^\/video\/(\d+)\/?$/.exec(href);
    if (!m || seen.has(m[1])) continue;
    const img = a.querySelector('img');
    if (!img) continue;
    const src = img.getAttribute('src') || '';
    if (!/\.(?:jpg|jpeg|png|webp)(?:[?#]|$)/i.test(src.split('/image/').pop() || src) && src.indexOf('cdn-cgi/image') < 0) continue;
    const title = clean(img.getAttribute('alt') || Park.html.text(a));
    if (!title) continue;
    seen.add(m[1]);
    out.push({ id: m[1], title, cover: absUrl(src), url: SITE + '/video/' + m[1] });
  }
  return out;
};
const parseMaxPage = (doc, re) => {
  let max = 1;
  for (const a of doc.querySelectorAll('a[href]')) {
    const m = re.exec(a.getAttribute('href') || '');
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max;
};
// 直链扫描：详情页是 Next.js RSC，m3u8/mp4 嵌在原始 HTML 里；
// 前瞻 (?![\w.]) 把 `x.m3u8.jpg` 这类缩略图挡在外面，文件名含
// thumb/preview/poster 的候选一律不要。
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
const resolutionOf = (u) => {
  const m = /(\d{3,4})[pP]/.exec(u || '');
  return m ? Number(m[1]) : 0;
};
const qualityLabel = (u, idx, total) => {
  const r = resolutionOf(u);
  if (r) return r + 'p';
  if (total <= 1) return '原画';
  return '线路' + (idx + 1);
};
const pickThumb = (doc, html) => {
  const og = doc.querySelector('meta[property="og:image"]');
  if (og && og.getAttribute('content')) return og.getAttribute('content');
  const cands = [];
  const re = /https?:\/\/[^\s"'\\]+\.(?:jpg|jpeg|png|webp)(?:[?#][^\s"'\\]*)?/g;
  let m;
  while ((m = re.exec(String(html || ''))) !== null) {
    const u = m[0];
    const low = u.toLowerCase();
    if (!/(logo|avatar|banner)/.test(low) && !cands.includes(u)) cands.push(u);
  }
  for (const u of cands) { if (u.indexOf('img.') >= 0) return u; }
  return cands[0] || '';
};
Park.register({
  i18n: {
    'zh-Hant': { 'JAV 视频站，支持最新、搜索与 HLS 播放': 'JAV 影片站，支援最新、搜尋與 HLS 播放' },
    ja: { 'JAV 视频站，支持最新、搜索与 HLS 播放': 'JAV動画サイト。最新・検索・HLS再生に対応' },
    ko: { 'JAV 视频站，支持最新、搜索与 HLS 播放': 'JAV 동영상 사이트, 최신·검색·HLS 재생 지원' },
    en: { 'JAV 视频站，支持最新、搜索与 HLS 播放': 'JAV video site with latest, search and HLS playback' },
    es: { 'JAV 视频站，支持最新、搜索与 HLS 播放': 'Sitio de vídeos JAV con novedades, búsqueda y reproducción HLS' },
    ru: { 'JAV 视频站，支持最新、搜索与 HLS 播放': 'JAV-видео: новинки, поиск и воспроизведение HLS' },
    ar: { 'JAV 视频站，支持最新、搜索与 HLS 播放': 'موقع فيديوهات JAV مع الأحدث والبحث وتشغيل HLS' },
  },
  key: 'bilifun', name: 'Bili影院', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'video', category: 'jav', color: '#F43F5E',
  homepage: SITE + '/', description: 'JAV 视频站，支持最新、搜索与 HLS 播放',
  domains: ['bili-fun.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['bili-fun\\.com/video/(\\d+)'],
  idPattern: '^\\d+$',
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 Bili影院 列表');
    const page = pageOf(req.page);
    const url = page <= 1 ? SITE + '/' : SITE + '/page/' + page;
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    if (page <= 1 && !items.length) throw Park.error('PARSE', 'Bili影院 列表没有解析到卡片');
    return { items, page, hasNext: page < parseMaxPage(doc, /\/page\/(\d+)/) };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    // 站内搜索：/search?q=<词>，翻页 ?q=<词>&page=N。
    const r = this.http.ensureOk(await this.http.get(SITE + '/search', {
      params: { q: keyword, ...(page > 1 ? { page } : {}) },
    }));
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    return { items, page, hasNext: page < parseMaxPage(doc, /[?&]page=(\d+)/) };
  },
  async detail(id) {
    const vid = String(id || '').trim();
    if (!/^\d+$/.test(vid)) throw Park.error('NOT_FOUND', '视频编号无效');
    const url = SITE + '/video/' + vid;
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    let title = clean((Park.html.text(doc.querySelector('title')) || '').split(/[-|]/)[0]);
    if (!title) title = '视频 ' + vid;
    return {
      id: vid, title, cover: pickThumb(doc, r.body), url,
      chapters: null, singleChapterId: '_',
    };
  },
  async videos(id) {
    const vid = String(id || '').trim();
    if (!/^\d+$/.test(vid)) throw Park.error('NOT_FOUND', '视频编号无效');
    const url = SITE + '/video/' + vid;
    const r = this.http.ensureOk(await this.http.get(url));
    const cands = scanMedia(r.body).sort((a, b) => resolutionOf(b) - resolutionOf(a));
    if (!cands.length) throw Park.error('UNSUPPORTED', '此视频没有可用的直链');
    return cands.map((u, i) => {
      const isHls = /\.m3u8/i.test(u.split('?')[0]);
      return { url: u, format: isHls ? 'hls' : 'mp4', label: qualityLabel(u, i, cands.length),
        quality: resolutionOf(u), preferred: i === 0, headers: { Referer: url } };
    });
  },
});
})();
