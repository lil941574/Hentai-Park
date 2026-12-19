(function () {
'use strict';
const SITE = 'https://huangguoai.com/';

function pageOf(value) {
  const page = Number(value);
  return Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
}

function absoluteUrl(value) {
  try {
    return new URL(value, SITE).href;
  } catch (_) {
    return '';
  }
}

function textOf(node) {
  // Park.html.text strips <script>/<style> content; raw textContent does not
  // (it can leak JS like loadBannerDirect('...') into titles).
  try {
    return String(Park.html.text(node) || '').replace(/\s+/g, ' ').trim();
  } catch (_) {
    return String(node?.textContent || '').replace(/\s+/g, ' ').trim();
  }
}

const looksImage = (src) => /\.(?:jpg|jpeg|png|webp|gif|avif)(?:[?#]|$)/i.test(String(src || ''));

function cardImage(anchor) {
  let node = anchor;
  for (let depth = 0; node && depth < 5; depth += 1, node = node.parentElement) {
    const image = node.querySelector?.('img');
    if (!image) continue;
    const src = image.getAttribute('data-src') ||
      image.getAttribute('data-original') ||
      image.getAttribute('src') ||
      '';
    const url = absoluteUrl(src);
    // Only accept real image URLs; a bare site root or a non-image URL
    // (e.g. a lazy-load placeholder) is not a cover.
    if (url && looksImage(url)) return url;
  }
  return '';
}

function parseCards(doc) {
  const items = [];
  const seen = new Set();

  for (const anchor of doc.querySelectorAll('a[href]')) {
    // Skip nav/header/dropdown links (e.g. a pinned "原创招募" menu item) —
    // only article/video cards are content.
    {
      let n = anchor;
      let inNav = false;
      for (let d = 0; n && d < 6; d += 1, n = n.parentElement) {
        const tag = (n.tagName || '').toLowerCase();
        const cls = String(n.className || '');
        if (tag === 'nav' || tag === 'header' || /dropdown-item|nav-item|menu-item/.test(cls)) { inNav = true; break; }
      }
      if (inNav) continue;
    }
    const url = absoluteUrl(anchor.getAttribute('href'));
    if (!url || url === SITE || seen.has(url)) continue;

    let parsed;
    try {
      parsed = new URL(url);
    } catch (_) {
      continue;
    }
    if (parsed.hostname !== 'huangguoai.com' && parsed.hostname !== 'www.huangguoai.com') continue;
    // Only real content pages (e.g. /archives/<id>/ or /video/<id>/).
    // Category/nav/user links are NOT content and must be excluded.
    if (!/^\/video\/\d+\/?$/i.test(parsed.pathname)) continue;

    let title = textOf(anchor);
    const cover = cardImage(anchor);
    if (!title) {
      let node = anchor;
      for (let depth = 0; node && depth < 5 && !title; depth += 1, node = node.parentElement) {
        title = textOf(node.querySelector?.('h1,h2,h3,h4'));
      }
    }
    if (!title || title.length < 3) continue;

    seen.add(url);
    items.push({ id: url, title, cover, url, authors: [], mediaKind: 'video' });
  }

  return items;
}

async function loadPage(adapter, url) {
  const response = await adapter.http.get(url);
  adapter.http.ensureOk(response);
  return Park.html.parse(response.body);
}

Park.register({
  key: 'huangguoai',
  name: 'Huangguo AI',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#824ce0',
  homepage: SITE,
  description: {
    'zh-Hant': 'Huangguo AI 的最新 AI 短劇。',
    ja: 'Huangguo AI の最新AIショートドラマ。',
    ko: 'Huangguo AI의 최신 AI 숏드라마.',
    en: 'Latest AI short dramas from Huangguo AI.',
    es: 'Dramas cortos de IA recientes de Huangguo AI.',
    ru: 'Последние короткие ИИ-драмы Huangguo AI.',
    ar: 'أحدث المسلسلات القصيرة بالذكاء الاصطناعي من Huangguo AI.'
  },
  domains: ['huangguoai.com'],
  imageHeaders: { Referer: SITE },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', name: '最新', kind: 'latest' }],

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req?.page);
    // The homepage shows the latest videos. No working pagination URL
    // was found (/page/2/ returns 404), so this feed is a single page.
    const doc = await loadPage(this, SITE);
    const items = parseCards(doc);
    return { items, page, hasNext: false };
  },

  async detail(value) {
    const id = String(value || '');
    const fallback = { id, title: id, cover: '', url: id, authors: [], mediaKind: 'video' };
    try {
      const doc = await loadPage(this, absoluteUrl(id));
      const item = parseCards(doc).find((entry) => entry.url === absoluteUrl(id));
      if (item) return item;

      const title = textOf(doc.querySelector('h1')) || fallback.title;
      const image = doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || '';
      return { ...fallback, title, cover: absoluteUrl(image) };
    } catch (_) {
      return fallback;
    }
  }
});
})();
