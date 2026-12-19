(function () {
'use strict';
// KoreanBJ Club (https://ww1.koreanbj.club/): Korean BJ recordings.
const SITE = 'https://ww1.koreanbj.club';
const CONTENT_PATH = /^\/(?:video|videos)\/\d+(?:-[a-z0-9_-]+)?\/?$/i;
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
    // TODO-VERIFY: the site's video detail route has not been confirmed; only numeric video paths are accepted.
    if (!CONTENT_PATH.test(parsed.pathname) || seen.has(url)) continue;
    const card = a.closest('article, li, .thumb, .video, .item, .post') || a.parentElement || a;
    const heading = card.querySelector('h1,h2,h3,h4');
    const title = textOf(heading) || textOf(a);
    if (!title) continue;
    const img = card.querySelector('img');
    const rawCover = img && (
      img.getAttribute('data-src') ||
      img.getAttribute('data-original') ||
      img.getAttribute('data-lazy-src') ||
      img.getAttribute('src')
    );
    const cover = absUrl(rawCover);
    seen.add(url);
    out.push({ id: parsed.pathname.match(/\d+/)?.[0] || url, title, cover: looksImage(cover) ? cover : '', url, authors: [], mediaKind: 'video' });
  }
  return out;
};
const fallback = (value) => {
  const url = absUrl(typeof value === 'string' ? value : value?.url || '');
  return { id: String(value?.id || url || ''), title: String(value?.title || ''), cover: '', url, authors: [], mediaKind: 'video' };
};

Park.register({
  i18n: {
    'zh-Hant': { description: 'KoreanBJ Club 韓國女主播錄影。' },
    ja: { description: 'KoreanBJ Clubの韓国BJ録画。' },
    ko: { description: 'KoreanBJ Club 한국 BJ 녹화 영상.' },
    en: { description: 'Korean BJ recordings from KoreanBJ Club.' },
    es: { description: 'Grabaciones de BJ coreanas de KoreanBJ Club.' },
    ru: { description: 'Записи корейских BJ на KoreanBJ Club.' },
    ar: { description: 'تسجيلات مقدمي البث الكوريين من KoreanBJ Club.' }
  },
  key: 'koreanbj_club', name: 'KoreanBJ Club', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'video', category: 'adult', color: '#3d78c8',
  homepage: SITE + '/', description: 'Korean BJ recordings from KoreanBJ Club.',
  domains: ['koreanbj.club'],
  imageHeaders: { Referer: SITE + '/' },
  // Cloudflare protection returns a "Just a moment..." page to datacenter IPs.
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: 'Latest' }],
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req.page);
    // TODO-VERIFY: pagination path has not been confirmed; fetch the homepage.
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
      const img = doc.querySelector('img[data-src],img[data-original],img[src]');
      const cover = img && absUrl(img.getAttribute('data-src') || img.getAttribute('data-original') || img.getAttribute('src'));
      return { ...item, title: title || item.title, cover: looksImage(cover) ? cover : item.cover };
    } catch (_) { return item; }
  }
});
})();
