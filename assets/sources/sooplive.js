(function () {
'use strict';

const SITE = 'https://www.sooplive.com';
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
const looksImage = (src) => /\.(?:jpg|jpeg|png|webp|gif|avif)(?:[?#]|$)/i.test(String(src || ''));
const textOf = (el) => {
  try {
    return String(Park.html.text(el) || '').replace(/\s+/g, ' ').trim();
  } catch (_) {
    return String(el?.textContent || '').replace(/\s+/g, ' ').trim();
  }
};
const localUrl = (url) => {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'vod.sooplive.com' || host === 'vod.sooplive.co.kr';
  } catch (_) {
    return false;
  }
};
const attr = (el, name) => {
  try { return String(el.getAttribute(name) || '').trim(); }
  catch (_) { return ''; }
};
const skipLink = (el) => {
  let node = el;
  for (let level = 0; node && level <= 5; level += 1, node = node.parentElement) {
    const tag = String(node.tagName || '').toLowerCase();
    if (tag === 'nav' || tag === 'header') return true;
    const classes = attr(node, 'class').split(/\s+/);
    if (classes.some((name) => /^(?:dropdown-item|nav-item|menu-item)$/i.test(name))) return true;
  }
  return false;
};
const imageFrom = (el) => {
  const nodes = [el].concat(Array.from(el.querySelectorAll('img,source,video')));
  const names = [
    'data-src', 'data-original', 'data-image', 'data-thumb',
    'data-thumbnail', 'z-image-loader-url', 'src', 'poster',
    'data-poster'
  ];
  for (const node of nodes) {
    for (const name of names) {
      const raw = attr(node, name);
      if (!looksImage(raw)) continue;
      const url = absUrl(raw);
      if (url) return url;
    }
  }
  return '';
};
const isContentUrl = (url) => {
  if (!localUrl(url)) return false;
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/+$/, '');
    if (/^\/player\/[A-Za-z0-9_-]+$/i.test(path)) return true;
    if (!/^\/player$/i.test(path)) return false;
    return /(?:^|[?&])(?:nTitleNo|titleNo|videoNo|video_id)=([A-Za-z0-9_-]+)/i.test(u.search);
  } catch (_) {
    return false;
  }
};
const idFromUrl = (url) => {
  try {
    const u = new URL(url);
    return (u.pathname.replace(/^\/+|\/+$/g, '') + u.search).trim() || url;
  } catch (_) {
    return url;
  }
};
const parseCards = (doc) => {
  const out = [];
  const seen = new Set();
  const anchors = Array.from(doc.querySelectorAll('a[href]'));

  for (const anchor of anchors) {
    if (skipLink(anchor)) continue;
    const url = absUrl(attr(anchor, 'href'));
    if (!isContentUrl(url) || seen.has(url)) continue;

    const heading = anchor.querySelector('h1,h2,h3,h4') ||
      (anchor.parentElement && anchor.parentElement.querySelector('h1,h2,h3,h4'));
    const id = idFromUrl(url);
    const title = textOf(heading) || textOf(anchor) || id;
    const cover = imageFrom(anchor);
    seen.add(url);
    out.push({
      id,
      title,
      cover,
      url,
      authors: [],
      mediaKind: 'video'
    });
  }
  return out;
};

Park.register({
  i18n: {
    'zh-Hant': { name: 'SOOP Live VOD', description: 'SOOP 直播回放影片來源' },
    ja: { name: 'SOOP Live VOD', description: 'SOOP ライブ配信アーカイブソース' },
    ko: { name: 'SOOP Live VOD', description: 'SOOP 라이브 VOD 소스' },
    en: { name: 'SOOP Live VOD', description: 'SOOP live VOD source' },
    es: { name: 'SOOP Live VOD', description: 'Fuente de VOD de transmisiones en vivo de SOOP' },
    ru: { name: 'SOOP Live VOD', description: 'Источник записей прямых трансляций SOOP' },
    ar: { name: 'SOOP Live VOD', description: 'مصدر تسجيلات البث المباشر من SOOP' }
  },
  key: 'sooplive',
  name: 'SOOP Live VOD',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#2563eb',
  homepage: SITE + '/',
  description: 'SOOP live-stream VOD source.',
  domains: ['sooplive.com', 'sooplive.co.kr'],
  imageHeaders: { Referer: SITE + '/' },
  // The VOD list is JS-rendered, so use browser mode. The Node test runner cannot verify browser-mode sites; verify on device.
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req && req.page);
    // TODO-VERIFY: SOOP VOD pagination is not assumed until its server-side page pattern is confirmed.
    const r = await this.http.get(SITE + '/');
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    return { items, page, hasNext: items.length > 0 };
  },

  async detail(value) {
    const objectValue = value && typeof value === 'object' ? value : {};
    const url = absUrl(objectValue.url || '');
    const id = String(objectValue.id || (url ? idFromUrl(url) : value || '')).trim();
    const title = String(objectValue.title || id || 'SOOP Live VOD').trim();
    const cover = looksImage(objectValue.cover) ? absUrl(objectValue.cover) : '';
    return {
      id,
      title,
      cover,
      url: url || SITE + '/',
      authors: Array.isArray(objectValue.authors) ? objectValue.authors : [],
      mediaKind: 'video'
    };
  }
});
})();
