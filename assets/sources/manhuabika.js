(function () {
'use strict';
// Manhua Bika (https://manhuabika.com/): PicaWeb comic reader.
const SITE = 'https://manhuabika.com';
const CONTENT_PATH = /^\/(?:comic|comics|book|detail)\/[a-z0-9_-]+\/?$/i;
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const looksImage = (src) => /\.(?:jpg|jpeg|png|webp|gif|avif)(?:[?#]|$)/i.test(String(src || ''));
const textOf = (el) => {
  try { return String(Park.html.text(el) || '').replace(/\s+/g, ' ').trim(); }
  catch (_) { return String(el?.textContent || '').replace(/\s+/g, ' ').trim(); }
};
const isNavLink = (anchor) => {
  let el = anchor;
  for (let i = 0; el && i < 5; i++, el = el.parentElement) {
    if (/^(NAV|HEADER)$/i.test(el.tagName || '')) return true;
    if (/(?:^|\s)(?:dropdown-item|nav-item|menu-item)(?:\s|$)/i.test(el.className || '')) return true;
  }
  return false;
};
const parseCards = (doc) => {
  const out = [];
  const seen = new Set();
  for (const a of Array.from(doc.querySelectorAll('a[href]'))) {
    if (isNavLink(a)) continue;
    const url = absUrl(a.getAttribute('href'));
    if (!url) continue;
    const parsed = new URL(url);
    // TODO-VERIFY: PicaWeb detail routes need live confirmation; accept only known comic-style route prefixes.
    if (!CONTENT_PATH.test(parsed.pathname) || seen.has(url)) continue;
    const card = a.closest('article, li, .comic, .book, .item, .cover') || a.parentElement || a;
    const heading = card.querySelector('h1,h2,h3,h4');
    const title = textOf(heading) || textOf(a);
    if (!title) continue;
    const img = card.querySelector('img');
    const rawCover = img && (
      img.getAttribute('data-src') ||
      img.getAttribute('data-original') ||
      img.getAttribute('data-lazy-src') ||
      img.getAttribute('src') ||
      img.getAttribute('z-image-loader-url')
    );
    const cover = absUrl(rawCover);
    seen.add(url);
    out.push({ id: parsed.pathname.split('/').filter(Boolean).pop() || url, title, cover: looksImage(cover) ? cover : '', url, authors: [], mediaKind: 'comic' });
  }
  return out;
};
const fallback = (value) => {
  const url = absUrl(typeof value === 'string' ? value : value?.url || '');
  return { id: String(value?.id || url || ''), title: String(value?.title || ''), cover: '', url, authors: [], mediaKind: 'comic' };
};

Park.register({
  i18n: {
    'zh-Hant': { description: 'PicaWeb 哔咔漫畫網頁版漫畫目錄。' },
    ja: { description: 'PicaWeb 哔咔漫画ウェブ版の漫画一覧。' },
    ko: { description: 'PicaWeb 哔咔漫画 웹 버전 만화 목록.' },
    en: { description: 'Comic listings from the PicaWeb reader.' },
    es: { description: 'Listado de cómics del lector PicaWeb.' },
    ru: { description: 'Список комиксов из веб-ридера PicaWeb.' },
    ar: { description: 'قوائم القصص المصورة من قارئ PicaWeb.' }
  },
  key: 'manhuabika', name: 'Manhua Bika', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'comic', category: 'gallery', color: '#f0a43c',
  homepage: SITE + '/', description: 'Comic listings from the PicaWeb reader.',
  domains: ['manhuabika.com'],
  imageHeaders: { Referer: SITE + '/' },
  // The homepage is a small JavaScript app shell; browser rendering may be needed for listings.
  // The homepage is a pure JavaScript app shell with no server-side comic list; listings load after the app renders.
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req.page);
    // TODO-VERIFY: pagination route has not been confirmed; fetch the homepage.
    const r = await this.http.get(SITE + '/');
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
      const title = textOf(doc.querySelector('h1,h2')) || textOf(doc.querySelector('title'));
      const img = doc.querySelector('img[data-src],img[data-original],img[src],img[z-image-loader-url]');
      const cover = img && absUrl(img.getAttribute('data-src') || img.getAttribute('data-original') || img.getAttribute('z-image-loader-url') || img.getAttribute('src'));
      return { ...item, title: title || item.title, cover: looksImage(cover) ? cover : item.cover };
    } catch (_) { return item; }
  }
});
})();
