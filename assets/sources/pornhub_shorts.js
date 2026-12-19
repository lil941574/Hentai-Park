(function () {
'use strict';

const SITE = 'https://www.pornhub.com';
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
    return host === 'pornhub.com' || host === 'www.pornhub.com';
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
    'data-thumbnail', 'data-mediumthumb', 'data-thumb_url',
    'data-preview', 'src', 'poster', 'data-poster'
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
const viewKeyOf = (url) => {
  try {
    const match = new URL(url).search.match(/[?&]viewkey=([^&]+)/i);
    return match ? decodeURIComponent(match[1]) : '';
  } catch (_) {
    return '';
  }
};
const isContentUrl = (url) => {
  if (!localUrl(url)) return false;
  try {
    const u = new URL(url);
    // TODO-VERIFY: Shorties-specific card structure is rendered by JavaScript; retain Pornhub's
    // verified /view_video.php?viewkey=... video URL pattern.
    return u.pathname === '/view_video.php' && /^[A-Za-z0-9]+$/.test(viewKeyOf(url));
  } catch (_) {
    return false;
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
    const id = viewKeyOf(url);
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

// Pornhub uses anti-scraping controls, so browser mode is used for live requests.
// Shorties is JS-rendered, so browser mode is required for its video links to appear in the DOM.
Park.register({
  i18n: {
    'zh-Hant': { name: 'Pornhub Shorties', description: 'Pornhub 短影片來源' },
    ja: { name: 'Pornhub Shorties', description: 'Pornhub ショート動画ソース' },
    ko: { name: 'Pornhub Shorties', description: 'Pornhub 숏 비디오 소스' },
    en: { name: 'Pornhub Shorties', description: 'Pornhub short video source' },
    es: { name: 'Pornhub Shorties', description: 'Fuente de vídeos cortos de Pornhub' },
    ru: { name: 'Pornhub Shorties', description: 'Источник коротких видео Pornhub' },
    ar: { name: 'Pornhub Shorties', description: 'مصدر مقاطع Pornhub القصيرة' }
  },
  key: 'pornhub_shorts',
  name: 'Pornhub Shorties',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#ff9000',
  homepage: SITE + '/shorties',
  description: 'Pornhub short video source.',
  domains: ['pornhub.com'],
  imageHeaders: { Referer: SITE + '/shorties' },
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req && req.page);
    // TODO-VERIFY: Shorties pagination was not assumed because the server-side page pattern is not confirmed.
    const r = await this.http.get(SITE + '/shorties');
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    return { items, page, hasNext: items.length > 0 };
  },

  async search(req) {
    const input = req || {};
    const query = String(input.query || input.q || input.keyword || '').trim();
    if (!query) return { items: [], page: pageOf(input.page), hasNext: false };

    const page = pageOf(input.page);
    const url = SITE + '/video/search?search=' + encodeURIComponent(query);
    const r = await this.http.get(url);
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    return { items, page, hasNext: items.length > 0 };
  },

  async detail(value) {
    const objectValue = value && typeof value === 'object' ? value : {};
    let url = absUrl(objectValue.url || '');
    const suppliedId = String(objectValue.id || '').trim();
    if (!url && /^[A-Za-z0-9]+$/.test(suppliedId)) {
      url = SITE + '/view_video.php?viewkey=' + encodeURIComponent(suppliedId);
    }
    const id = suppliedId || (url ? viewKeyOf(url) : '');
    const title = String(objectValue.title || id || 'Pornhub Shorties video').trim();
    const cover = looksImage(objectValue.cover) ? absUrl(objectValue.cover) : '';
    return {
      id,
      title,
      cover,
      url: url || SITE + '/shorties',
      authors: Array.isArray(objectValue.authors) ? objectValue.authors : [],
      mediaKind: 'video'
    };
  }
});
})();
