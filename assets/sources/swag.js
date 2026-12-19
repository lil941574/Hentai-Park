(function () {
'use strict';
// TODO-VERIFY: confirm SWAG's search query parameter on device.
const SITE = 'https://swag.live';
const PAGE_SIZE = 20;

const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));

const absUrl = (href) => {
  if (!href) return '';
  try {
    const u = new URL(href, SITE + '/');
    return u.protocol === 'https:' ? u.href : '';
  } catch (_) {
    return '';
  }
};

const imageFrom = (el) => {
  let node = el;
  for (let depth = 0; node && depth < 4; depth += 1, node = node.parentElement) {
    const img = node.querySelector && node.querySelector('img');
    if (!img) continue;
    const raw = img.getAttribute('data-src') ||
      img.getAttribute('data-original') ||
      img.getAttribute('src') ||
      img.getAttribute('srcset') ||
      '';
    const src = String(raw).split(',')[0].trim().split(/\s+/)[0];
    const url = absUrl(src);
    if (url) return url;
  }
  return '';
};

const titleOf = (el) => {
  let title = Park.html.text(el).replace(/\s+/g, ' ').trim();
  if (!title) title = String(el.getAttribute('title') || '').trim();
  if (!title) {
    const img = el.querySelector && el.querySelector('img[alt]');
    if (img) title = String(img.getAttribute('alt') || '').trim();
  }
  return title;
};

const parseCards = (doc) => {
  const out = [];
  const seen = new Set();
  // SWAG content links only: a live room (/livestream/<id> or /live/<name>),
  // a short video (/shorts/<id>) or a video (/video/<id>). Bare category pages
  // (/livestream, /video, /shorts-categories/...) are navigation, not content.
  const contentPattern = /^\/(?:livestream|live|shorts|video)\/[^/?#][^?#]*$/i;

  for (const a of doc.querySelectorAll('a[href]')) {
    const href = absUrl(a.getAttribute('href'));
    if (!href) continue;

    let u;
    try { u = new URL(href); } catch (_) { continue; }
    if (u.origin !== SITE || !contentPattern.test(u.pathname)) continue;
    if (seen.has(href)) continue;

    const title = titleOf(a);
    const cover = imageFrom(a);
    if (!title || (!cover && !a.querySelector('video, source'))) continue;

    seen.add(href);
    out.push({
      id: u.pathname.replace(/^\/|\/$/g, '') + u.search,
      title,
      cover,
      url: href,
      mediaKind: 'video',
    });
  }
  return out;
};

const pageItems = (items, page) => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

const detailFallback = (id) => ({
  id,
  title: id,
  cover: '',
  url: absUrl('/' + id),
  authors: [],
  mediaKind: 'video',
});

Park.register({
  i18n: {
    'zh-Hant': { '直播与短视频，支持最新与搜索': '直播與短影片，支援最新與搜尋' },
    ja: { '直播与短视频，支持最新与搜索': 'ライブ配信と短編動画。最新表示と検索に対応' },
    ko: { '直播与短视频，支持最新与搜索': '라이브 방송과 숏폼 동영상, 최신 목록과 검색 지원' },
    en: { '直播与短视频，支持最新与搜索': 'Live streams and short videos with latest listings and search' },
    es: { '直播与短视频，支持最新与搜索': 'Directos y vídeos cortos con novedades y búsqueda' },
    ru: { '直播与短视频，支持最新与搜索': 'Прямые трансляции и короткие видео с новинками и поиском' },
    ar: { '直播与短视频，支持最新与搜索': 'بث مباشر ومقاطع قصيرة مع أحدث المحتوى والبحث' },
  },
  key: 'swag',
  name: 'SWAG',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#e91e63',
  homepage: SITE + '/',
  description: '直播与短视频，支持最新与搜索',
  domains: ['swag.live'],
  imageHeaders: { Referer: SITE + '/' },
  // SWAG is a JS-rendered app: the server HTML is only an app shell with no
  // content links. Use the browser session so the JS runs and the rooms/videos
  // appear in the DOM. (The Node test runner cannot verify browser-mode sites;
  // this needs on-device verification.)
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req && req.page);
    const r = await this.http.get(SITE + '/');
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const allItems = parseCards(doc);
    return {
      items: pageItems(allItems, page),
      page,
      hasNext: page * PAGE_SIZE < allItems.length,
    };
  },
  async search(req) {
    const query = String(req && req.keyword || '');
    const page = pageOf(req && req.page);
    const url = SITE + '/search?query=' + encodeURIComponent(query);
    const r = await this.http.get(url);
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const allItems = parseCards(doc);
    return {
      items: pageItems(allItems, page),
      page,
      hasNext: page * PAGE_SIZE < allItems.length,
    };
  },
  async detail(value) {
    const id = String(value || '');
    const fallback = detailFallback(id);
    try {
      const r = await this.http.get(absUrl('/' + id));
      this.http.ensureOk(r);
      const doc = Park.html.parse(r.body);
      const item = parseCards(doc).find((entry) => entry.id === id);
      if (item) return { ...item, authors: [] };
    } catch (_) {}
    try {
      const r = await this.http.get(SITE + '/');
      this.http.ensureOk(r);
      const doc = Park.html.parse(r.body);
      const item = parseCards(doc).find((entry) => entry.id === id);
      if (item) return { ...item, authors: [] };
    } catch (_) {}
    return fallback;
  },
});
})();
