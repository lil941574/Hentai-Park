(function () {
'use strict';
// 禁漫天堂 (https://18comic.ink/): latest comic galleries and search.
const SITE = 'https://18comic.ink';
const CONTENT_PATH = /^\/album\/[^/]+\/?$/i;
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const galleryId = (pathname) => {
  const match = String(pathname || '').match(/^\/album\/([^/]+)\/?$/i);
  return match ? match[1] : '';
};
const galleryUrl = (id) => {
  const value = String(id || '').trim();
  if (!value || /[/?#]/.test(value)) return '';
  return SITE + '/album/' + encodeURIComponent(value) + '/';
};
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const textOf = (el) => {
  try { return String(Park.html.text(el) || '').replace(/\s+/g, ' ').trim(); }
  catch (_) { return String(el?.textContent || '').replace(/\s+/g, ' ').trim(); }
};
const parseCards = (doc) => {
  const out = [];
  const seen = new Set();
  for (const a of Array.from(doc.querySelectorAll('a[href]'))) {
    const url = absUrl(a.getAttribute('href'));
    if (!url) continue;
    const parsed = new URL(url);
    if (!CONTENT_PATH.test(parsed.pathname) || seen.has(url)) continue;
    const card = a.closest('article, li, .thumb, .gallery, .album, .item') || a.parentElement || a;
    const heading = card.querySelector('h1,h2,h3,h4');
    const id = galleryId(parsed.pathname);
    const title = textOf(heading) || textOf(a) || id;
    const img = a.querySelector('img') || card.querySelector('img');
    const rawCover = img && (
      img.getAttribute('data-src') ||
      img.getAttribute('data-original') ||
      img.getAttribute('data-lazy-src') ||
      img.getAttribute('src')
    );
    const cover = absUrl(rawCover);
    seen.add(url);
    out.push({ id: id || url, title, cover, url, authors: [], mediaKind: 'comic' });
  }
  return out;
};
const fallback = (value) => {
  const rawValue = typeof value === 'string' ? value.trim() : '';
  const rawId = typeof value === 'string' && !/^(?:https?:)?\/\//i.test(rawValue)
    ? rawValue
    : String(value?.id || '').trim();
  const sourceUrl = typeof value === 'string'
    ? (/^(?:https?:)?\/\//i.test(rawValue) ? rawValue : '')
    : value?.url || '';
  let url = absUrl(sourceUrl);
  if (!url || !CONTENT_PATH.test(new URL(url).pathname)) url = galleryUrl(rawId);
  const id = rawId && !/^(?:https?:)?\/\//i.test(rawId)
    ? rawId
    : (url ? galleryId(new URL(url).pathname) : '');
  return { id: id || url, title: String(value?.title || ''), cover: '', url, authors: [], mediaKind: 'comic' };
};

Park.register({
  i18n: {
    'zh-Hant': { description: '禁漫天堂漫畫畫廊與搜尋。' },
    ja: { description: '禁漫天堂の漫画ギャラリーと検索。' },
    ko: { description: '禁漫天堂 만화 갤러리와 검색.' },
    en: { description: 'Comic galleries and search from 禁漫天堂.' },
    es: { description: 'Galerías de cómics y búsqueda de 禁漫天堂.' },
    ru: { description: 'Комикс-галереи и поиск на 禁漫天堂.' },
    ar: { description: 'معارض القصص المصورة والبحث في 禁漫天堂.' }
  },
  key: 'jmcomic', name: '禁漫天堂', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'comic', category: 'gallery', color: '#e84b79',
  homepage: SITE + '/', description: '禁漫天堂 comic galleries and search.',
  domains: ['18comic.ink'],
  imageHeaders: { Referer: SITE + '/' },
  // Cloudflare protection returns HTTP 403 from datacenter IPs.
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req.page);
    // TODO-VERIFY: pagination path has not been confirmed; fetch the homepage.
    const r = await this.http.get(SITE + '/');
    this.http.ensureOk(r);
    const items = parseCards(Park.html.parse(r.body));
    return { items, page, hasNext: items.length > 0 };
  },
  async search(req) {
    const query = String(req.query || req.keyword || '').trim();
    if (!query) return { items: [], page: pageOf(req.page), hasNext: false };
    const page = pageOf(req.page);
    // TODO-VERIFY: this search route is used by 18comic; pagination remains unverified.
    const r = await this.http.get(SITE + '/search/photos?search_query=' + encodeURIComponent(query));
    this.http.ensureOk(r);
    const items = parseCards(Park.html.parse(r.body));
    return { items, page, hasNext: items.length > 0 };
  },
  async detail(value) {
    const item = fallback(value);
    try {
      if (!item.url || !CONTENT_PATH.test(new URL(item.url).pathname)) return item;
      const r = await this.http.get(item.url);
      this.http.ensureOk(r);
      const doc = Park.html.parse(r.body);
      // TODO-VERIFY: gallery title markup has not been confirmed; check common heading levels and the document title.
      const title = textOf(doc.querySelector('h1,h2,h3,h4')) || textOf(doc.querySelector('title'));
      const img = doc.querySelector('img[data-src],img[data-original],img[src]');
      const cover = img && absUrl(img.getAttribute('data-src') || img.getAttribute('data-original') || img.getAttribute('src'));
      return { ...item, title: title || item.title, cover: cover || item.cover };
    } catch (_) { return item; }
  }
});
})();
