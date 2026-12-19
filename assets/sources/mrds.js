(function () {
'use strict';
const SITE = 'https://www.mrds66.com/';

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
    // mrds sets the cover via a <script> calling loadBannerDirect('URL', ...).
    // Extract that URL first; it is the real cover image.
    const scripts = node.querySelectorAll ? node.querySelectorAll('script') : [];
    for (const s of scripts) {
      const m = /loadBannerDirect\(\s*'([^']+)'/.exec(s.textContent || '');
      if (m && looksImage(m[1])) return absoluteUrl(m[1]);
    }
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
    if (parsed.hostname !== 'mrds66.com' && parsed.hostname !== 'www.mrds66.com') continue;
    // Only real content pages (e.g. /archives/<id>/ or /video/<id>/).
    // Category/nav/user links are NOT content and must be excluded.
    if (!/^\/archives\/\d+\/?$/i.test(parsed.pathname)) continue;

    // Title: prefer the card heading. The anchor's textContent includes the
    // <script> that sets the cover (loadBannerDirect(...)), so raw anchor text
    // leaks JS into the title.
    let title = '';
    {
      let node = anchor;
      for (let depth = 0; node && depth < 5 && !title; depth += 1, node = node.parentElement) {
        title = textOf(node.querySelector?.('h1,h2,h3,h4'));
      }
    }
    if (!title) title = textOf(anchor);
    // Drop anything that still looks like JS (a loadBannerDirect call).
    if (/loadBannerDirect|document\.querySelector/.test(title)) title = '';
    const cover = cardImage(anchor);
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
  key: 'mrds',
  name: '每日大赛',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#c63b47',
  homepage: SITE,
  description: {
    'zh-Hant': '每日大賽的最新熱門故事與影片貼文。',
    ja: '每日大赛の最新トレンド記事や動画投稿。',
    ko: '每日大赛의 최신 인기 소식 및 동영상 게시물.',
    en: 'Latest trending stories and video posts from 每日大赛.',
    es: 'Historias populares y publicaciones de video recientes de 每日大赛.',
    ru: 'Последние популярные истории и видеопубликации 每日大赛.',
    ar: 'أحدث القصص الرائجة ومنشورات الفيديو من 每日大赛.'
  },
  domains: ['mrds66.com'],
  imageHeaders: { Referer: SITE },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', name: '最新', kind: 'latest' }],

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req?.page);
    // Pagination is /page/N/ (verified: page 2 returns different items).
    const doc = await loadPage(this, SITE + (page <= 1 ? '' : 'page/' + page + '/'));
    const items = parseCards(doc);
    // TODO-VERIFY: posts may be articles with embedded video; confirm media handling on item pages.
    return { items, page, hasNext: items.length > 0 };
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
