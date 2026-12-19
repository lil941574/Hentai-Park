(function () {
'use strict';

const SITE = 'https://rou.video';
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
    return host === 'rou.video' || host === 'www.rou.video';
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
    const path = new URL(url).pathname.replace(/\/+$/, '');
    // TODO-VERIFY: Rou's small homepage limits server-side confirmation of its video path format.
    return /^\/(?:video|videos|watch|play|v)\/[A-Za-z0-9][A-Za-z0-9_-]*(?:\.html)?$/i.test(path);
  } catch (_) {
    return false;
  }
};
const idFromUrl = (url) => {
  try {
    const u = new URL(url);
    return u.pathname.replace(/^\/+|\/+$/g, '') || url;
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

// Rou's homepage is a Next.js app shell; browser mode is required for its JS-rendered video list.
Park.register({
  i18n: {
    'zh-Hant': { name: 'Rou Video', description: '肉視頻成人影片來源' },
    ja: { name: 'Rou Video', description: 'Rou Video 成人動画ソース' },
    ko: { name: 'Rou Video', description: 'Rou Video 성인 동영상 소스' },
    en: { name: 'Rou Video', description: 'Rou Video adult video source' },
    es: { name: 'Rou Video', description: 'Fuente de vídeos para adultos de Rou Video' },
    ru: { name: 'Rou Video', description: 'Источник видео для взрослых Rou Video' },
    ar: { name: 'Rou Video', description: 'مصدر فيديوهات البالغين من Rou Video' }
  },
  key: 'rou',
  name: 'Rou Video',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#dc2626',
  homepage: SITE + '/',
  description: '肉視頻, 您的私人 AV 影院.',
  domains: ['rou.video'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req && req.page);
    // TODO-VERIFY: Pagination is not assumed until Rou exposes a confirmed page URL.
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
    const title = String(objectValue.title || id || 'Rou Video').trim();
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
