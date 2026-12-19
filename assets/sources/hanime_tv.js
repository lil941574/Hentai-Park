(function () {
'use strict';
// NOTE: Hanime TV is Cloudflare-protected; server fetches may receive a challenge.
// The adapter relies on the on-device fetch path when the challenge is present.
// Search uses the guest API (found in the site's AppConfig): the HTML search page
// is JS-rendered and returns no results server-side.
const SITE = 'https://hanime.tv';
const SEARCH_API = 'https://guest.freeanimehentai.net/api/v11/search_hvs';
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
      img.getAttribute('data-lazy-src') ||
      img.getAttribute('src') ||
      img.getAttribute('srcset') ||
      '';
    const src = String(raw).split(',')[0].trim().split(/\s+/)[0];
    const url = absUrl(src);
    if (url) return url;
  }
  return '';
};

const titleOf = (el, fallback) => {
  let title = Park.html.text(el).replace(/\s+/g, ' ').trim();
  if (!title) title = String(el.getAttribute('title') || '').trim();
  if (!title) {
    const img = el.querySelector && el.querySelector('img[alt]');
    if (img) title = String(img.getAttribute('alt') || '').trim();
  }
  return title || fallback;
};

const parseCards = (doc) => {
  const out = [];
  const seen = new Set();

  for (const a of doc.querySelectorAll('a[href]')) {
    const href = absUrl(a.getAttribute('href'));
    if (!href) continue;

    let u;
    try { u = new URL(href); } catch (_) { continue; }
    if (u.hostname !== 'hanime.tv' && u.hostname !== 'www.hanime.tv') continue;

    const match = /^\/videos\/hentai\/([^/?#]+)\/?$/i.exec(u.pathname);
    if (!match || seen.has(href)) continue;

    const slug = decodeURIComponent(match[1]);
    const title = titleOf(a, slug.replace(/[-_]+/g, ' '));
    seen.add(href);
    out.push({
      id: slug,
      title,
      cover: imageFrom(a),
      url: href,
      mediaKind: 'video',
    });
  }
  return out;
};

const pageItems = (items, page) => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

const detailFallback = (id) => ({
  id,
  title: id.replace(/[-_]+/g, ' '),
  cover: '',
  url: absUrl('/videos/hentai/' + encodeURIComponent(id)),
  authors: [],
  mediaKind: 'video',
});

Park.register({
  i18n: {
    'zh-Hant': { '成人视频站，支持趋势与搜索': '成人影片網站，支援趨勢與搜尋' },
    ja: { '成人视频站，支持趋势与搜索': 'アダルト動画サイト。トレンドと検索に対応' },
    ko: { '成人视频站，支持趋势与搜索': '성인 동영상 사이트, 인기 목록과 검색 지원' },
    en: { '成人视频站，支持趋势与搜索': 'Adult video site with trending videos and search' },
    es: { '成人视频站，支持趋势与搜索': 'Sitio de vídeos para adultos con tendencias y búsqueda' },
    ru: { '成人视频站，支持趋势与搜索': 'Сайт для взрослых с популярными видео и поиском' },
    ar: { '成人视频站，支持趋势与搜索': 'موقع فيديو للبالغين مع المقاطع الرائجة والبحث' },
  },
  key: 'hanime_tv',
  name: 'Hanime TV',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#9c27b0',
  homepage: SITE + '/',
  description: '成人视频站，支持趋势与搜索',
  domains: ['hanime.tv', 'guest.freeanimehentai.net', 'hanime-cdn.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'trending',
  feeds: [{ key: 'trending', label: '趋势' }],
  async feed(key, req) {
    if (key !== 'trending') throw Park.error('CONFIG', '未知 feed: ' + key);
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
    const query = String(req && req.keyword || '').trim();
    if (!query) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req && req.page);
    const payload = await this.http.json(SEARCH_API + '?search=' + encodeURIComponent(query));
    const data = Array.isArray(payload && payload.data) ? payload.data : [];
    const allItems = data.map((entry) => {
      if (!entry || typeof entry !== 'object' || !entry.slug) return null;
      return {
        id: String(entry.slug),
        title: String(entry.name || entry.slug),
        cover: String(entry.cover_url || entry.poster_url || ''),
        url: SITE + '/videos/hentai/' + encodeURIComponent(String(entry.slug)),
        mediaKind: 'video',
      };
    }).filter(Boolean);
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
      const r = await this.http.get(fallback.url);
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
