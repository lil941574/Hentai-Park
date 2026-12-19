(function () {
'use strict';

const SITE = 'https://missav.ai';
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
    return host === 'missav.ai' || host === 'www.missav.ai';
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
    'data-thumbnail', 'z-image-loader-url', 'data-mediumthumb',
    'data-thumb_url', 'src', 'poster', 'data-poster'
  ];
  for (const node of nodes) {
    for (const name of names) {
      const raw = attr(node, name);
      if (!looksImage(raw)) continue;
      const url = absUrl(raw);
      if (url && localUrl(url) || url) return url;
    }
  }
  return '';
};
const isContentUrl = (url) => {
  if (!localUrl(url)) return false;
  try {
    const path = new URL(url).pathname.replace(/\/+$/, '') || '/';
    if (!/^\/(?:[a-z]{2}\/)?[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+$/.test(path)) return false;
    const slug = path.split('/').pop() || '';
    if (!/\d/.test(slug)) return false;
    return !/^(?:category|categories|tag|tags|search|login|register|model|models|genre|genres|maker|makers|actor|actors|series)-/i.test(slug);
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
    const title = textOf(heading) || textOf(anchor) || idFromUrl(url);
    const cover = imageFrom(anchor);
    seen.add(url);
    out.push({
      id: idFromUrl(url),
      title,
      cover,
      url,
      authors: [],
      mediaKind: 'video'
    });
  }
  return out;
};

// MissAV AI is Cloudflare protected. Server-side verification is not possible.
Park.register({
  i18n: {
    'zh-Hant': { name: 'MissAV AI', description: 'MissAV AI 成人影片來源' },
    ja: { name: 'MissAV AI', description: 'MissAV AI 成人動画ソース' },
    ko: { name: 'MissAV AI', description: 'MissAV AI 성인 동영상 소스' },
    en: { name: 'MissAV AI', description: 'MissAV AI adult video source' },
    es: { name: 'MissAV AI', description: 'Fuente de vídeos para adultos de MissAV AI' },
    ru: { name: 'MissAV AI', description: 'Источник видео для взрослых MissAV AI' },
    ar: { name: 'MissAV AI', description: 'مصدر فيديوهات للبالغين من MissAV AI' }
  },
  key: 'missav_ai',
  name: 'MissAV AI',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#7c3aed',
  homepage: SITE + '/',
  description: 'MissAV AI adult video source.',
  domains: ['missav.ai'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req && req.page);
    // TODO-VERIFY: MissAV pagination could not be checked because Cloudflare blocks server-side access.
    const r = await this.http.get(SITE + '/');
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    return { items, page, hasNext: items.length > 0 };
  },

  async detail(value) {
    const objectValue = value && typeof value === 'object' ? value : {};
    const suppliedUrl = objectValue.url || (typeof value === 'string' && /^https?:\/\//i.test(value) ? value : '');
    const url = absUrl(suppliedUrl);
    const id = String(objectValue.id || (url ? idFromUrl(url) : value || '')).trim();
    const title = String(objectValue.title || id || 'MissAV AI video').trim();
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
