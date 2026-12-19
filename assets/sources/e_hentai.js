(function () {
'use strict';
const SITE = 'https://e-hentai.org';
const PAGE_SIZE = 20;
const galleryUrls = new Map();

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
      '';
    const url = absUrl(raw);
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

const parseGalleries = (doc) => {
  const records = new Map();

  for (const a of doc.querySelectorAll('a[href]')) {
    const href = absUrl(a.getAttribute('href'));
    if (!href) continue;

    let u;
    try { u = new URL(href); } catch (_) { continue; }
    if (u.hostname !== 'e-hentai.org' && u.hostname !== 'www.e-hentai.org') continue;

    const match = /^\/g\/(\d+)\/([^/?#]+)\/?$/i.exec(u.pathname);
    if (!match) continue;

    galleryUrls.set(match[1], href);
    const item = records.get(href) || {
      id: match[1],
      title: '',
      cover: '',
      url: href,
    };
    const title = titleOf(a);
    if (title && (!item.title || title.length > item.title.length)) item.title = title;
    if (!item.cover) item.cover = imageFrom(a);
    records.set(href, item);
  }

  return Array.from(records.values()).filter((item) => item.title);
};

const listUrl = (page, query) => {
  const n = pageOf(page);
  const params = [];
  if (query) params.push('f_search=' + encodeURIComponent(query));
  if (n > 1) params.push('page=' + n);
  return SITE + '/' + (params.length ? '?' + params.join('&') : '');
};

// E-Hentai front-page pagination ignores ?page=N — it uses a cursor link
// ?next=<last gallery id on this page>. Follow it (page-1) times to reach page N.
const nextCursorOf = (doc) => {
  for (const a of doc.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href') || '';
    const m = /[?&]next=(\d+)/.exec(href);
    if (m) return m[1];
  }
  return '';
};

const fetchListPage = async function (page, query) {
  const n = pageOf(page);
  let url = listUrl(1, query);
  let doc = null;
  for (let i = 1; i <= n; i += 1) {
    const r = await this.http.get(url);
    this.http.ensureOk(r);
    doc = Park.html.parse(r.body);
    if (i >= n) break;
    const cursor = nextCursorOf(doc);
    if (!cursor) break;
    const params = [];
    if (query) params.push('f_search=' + encodeURIComponent(query));
    params.push('next=' + cursor);
    url = SITE + '/?' + params.join('&');
  }
  return doc;
};

const galleryParts = async function (galleryUrl) {
  if (!galleryUrl) return [];
  const first = new URL(galleryUrl);
  const galleryBase = first.origin + first.pathname;
  const thumbnailPages = new Map([[0, galleryUrl]]);

  const firstResponse = await this.http.get(galleryUrl);
  this.http.ensureOk(firstResponse);
  const firstDoc = Park.html.parse(firstResponse.body);

  for (const a of firstDoc.querySelectorAll('a[href]')) {
    const href = absUrl(a.getAttribute('href'));
    if (!href) continue;
    let u;
    try { u = new URL(href); } catch (_) { continue; }
    if (u.origin + u.pathname !== galleryBase) continue;
    const match = /(?:^|[?&])p=(\d+)/.exec(u.search.slice(1));
    if (match) thumbnailPages.set(Number(match[1]), href);
  }

  const imageLinks = new Map();
  for (const [page, pageUrl] of Array.from(thumbnailPages.entries()).sort((a, b) => a[0] - b[0])) {
    const doc = page === 0 ? firstDoc : await (async () => {
      const r = await this.http.get(pageUrl);
      this.http.ensureOk(r);
      return Park.html.parse(r.body);
    })();

    for (const a of doc.querySelectorAll('a[href]')) {
      const href = absUrl(a.getAttribute('href'));
      if (!href) continue;
      let u;
      try { u = new URL(href); } catch (_) { continue; }
      if (u.hostname !== 'e-hentai.org' && u.hostname !== 'www.e-hentai.org') continue;
      if (/^\/s\/[^/]+\/\d+-\d+\/?$/i.test(u.pathname)) {
        imageLinks.set(href, imageFrom(a));
      }
    }
  }

  const pages = [];
  for (const [imagePageUrl, thumbnailUrl] of imageLinks) {
    let fullUrl = '';
    try {
      const r = await this.http.get(imagePageUrl);
      this.http.ensureOk(r);
      const doc = Park.html.parse(r.body);
      const image = doc.querySelector('#img') ||
        doc.querySelector('img#img') ||
        doc.querySelector('#i3 img');
      if (image) {
        fullUrl = absUrl(
          image.getAttribute('src') ||
          image.getAttribute('data-src') ||
          image.getAttribute('data-original')
        );
      }
    } catch (_) {}
    pages.push({ url: fullUrl || thumbnailUrl });
  }
  return pages.filter((page) => page.url);
};

const galleryUrlFor = async function (value) {
  if (value && typeof value === 'object') {
    const url = absUrl(value.url);
    if (url && /\/g\/\d+\/[^/]+/.test(new URL(url).pathname)) return url;
    value = value.id;
  }

  const raw = String(value || '');
  const direct = absUrl(raw);
  if (direct && /\/g\/\d+\/[^/]+/.test(new URL(direct).pathname)) return direct;

  const id = raw;
  if (galleryUrls.has(id)) return galleryUrls.get(id);

  // Search the current listing pages for the gallery URL, which includes its
  // per-gallery token. The image-page URLs cannot be formed from the ID alone.
  let url = listUrl(1);
  for (let page = 0; page < 5; page += 1) {
    const r = await this.http.get(url);
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    parseGalleries(doc);
    if (galleryUrls.has(id)) return galleryUrls.get(id);
    const cursor = nextCursorOf(doc);
    if (!cursor) break;
    url = SITE + '/?next=' + cursor;
  }
  return '';
};

const detailFallback = (id) => ({
  id,
  title: id,
  cover: '',
  url: SITE + '/',
  authors: [],
  mediaKind: 'comic',
});

Park.register({
  i18n: {
    'zh-Hant': { '同人漫画画廊，支持最新与搜索': '同人漫畫畫廊，支援最新與搜尋' },
    ja: { '同人漫画画廊，支持最新与搜索': '同人誌ギャラリー。最新表示と検索に対応' },
    ko: { '同人漫画画廊，支持最新与搜索': '동인지 갤러리, 최신 목록과 검색 지원' },
    en: { '同人漫画画廊，支持最新与搜索': 'Doujin manga galleries with latest listings and search' },
    es: { '同人漫画画廊，支持最新与搜索': 'Galerías de manga doujin con novedades y búsqueda' },
    ru: { '同人漫画画廊，支持最新与搜索': 'Галереи додзинси с новинками и поиском' },
    ar: { '同人漫画画廊，支持最新与搜索': 'معارض مانغا دوجين مع أحدث المحتوى والبحث' },
  },
  key: 'e_hentai',
  name: 'E-Hentai',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'comic',
  category: 'gallery',
  color: '#673ab7',
  homepage: SITE + '/',
  description: '同人漫画画廊，支持最新与搜索',
  domains: ['e-hentai.org'],
  // Gallery images are served from dynamic *.hath.network hosts (sometimes
  // with a non-standard port) and covers from ehgt.org.
  imageNetwork: { mode: 'native', origin: SITE, domains: ['*.hath.network', 'ehgt.org'] },
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req && req.page);
    const doc = await fetchListPage.call(this, page);
    const items = parseGalleries(doc).map((item) => ({ ...item, mediaKind: 'comic' }));
    return { items, page, hasNext: items.length > 0 };
  },
  async search(req) {
    const query = String(req && req.keyword || '');
    const page = pageOf(req && req.page);
    const doc = await fetchListPage.call(this, page, query);
    const items = parseGalleries(doc).map((item) => ({ ...item, mediaKind: 'comic' }));
    return { items, page, hasNext: items.length > 0 };
  },
  async detail(value) {
    const id = String(value || '');
    const fallback = detailFallback(id);
    try {
      const r = await this.http.get(listUrl(1));
      this.http.ensureOk(r);
      const doc = Park.html.parse(r.body);
      const item = parseGalleries(doc).find((entry) => entry.id === id);
      if (!item) return fallback;

      const pages = await galleryParts.call(this, item.url);
      return {
        ...item,
        authors: [],
        mediaKind: 'comic',
        chapters: pages.length ? [{ id: '_', title: '图集', count: pages.length }] : null,
      };
    } catch (_) {}
    return fallback;
  },
  async chapter(value) {
    const galleryUrl = await galleryUrlFor.call(this, value);
    if (!galleryUrl) return { pages: [] };
    return { pages: await galleryParts.call(this, galleryUrl) };
  },
});
})();
