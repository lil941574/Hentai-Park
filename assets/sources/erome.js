(function () {
'use strict';
const SITE = 'https://www.erome.com';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const idOf = (value) => {
  const id = String(value || '').trim();
  if (!/^[A-Za-z0-9]{4,32}$/.test(id)) throw Park.error('NOT_FOUND', '相册编号无效');
  return id;
};
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const parseCards = (doc) => {
  const out = [], seen = new Set();
  for (const card of doc.querySelectorAll('div[id^="album-"]')) {
    const link = card.querySelector('a.album-link');
    const href = link && link.getAttribute('href');
    const m = href && /\/a\/([A-Za-z0-9]+)/.exec(href);
    if (!m || seen.has(m[1])) continue;
    const img = card.querySelector('img.album-thumbnail');
    const titleEl = card.querySelector('a.album-title');
    const userEl = card.querySelector('span.album-user');
    const title = Park.html.text(titleEl).trim();
    if (!title) continue;
    const num = (cls) => {
      const sp = card.querySelector('span.' + cls);
      const mm = sp && /(\d+)/.exec(Park.html.text(sp));
      return mm ? Number(mm[1]) : 0;
    };
    const videos = num('album-videos'), images = num('album-images');
    seen.add(m[1]);
    out.push({
      id: m[1], title,
      cover: absUrl(img && (img.getAttribute('src') || img.getAttribute('data-src'))),
      authors: userEl ? [Park.html.text(userEl).trim()].filter(Boolean) : [],
      url: SITE + '/a/' + m[1],
      pages: videos + images || undefined,
      mediaKind: videos > 0 && images === 0 ? 'video' : (videos > 0 ? 'mixed' : 'image'),
    });
  }
  return out;
};
Park.register({
  i18n: {
    'zh-Hant': { '图集与视频相册，支持最新、搜索与整套阅读': '圖集與影片相簿，支援最新、搜尋與整套閱讀' },
    ja: { '图集与视频相册，支持最新、搜索与整套阅读': '画像・動画アルバム。最新・検索・全ページ表示に対応' },
    ko: { '图集与视频相册，支持最新、搜索与整套阅读': '이미지·동영상 앨범, 최신·검색·전체 보기 지원' },
    en: { '图集与视频相册，支持最新、搜索与整套阅读': 'Image and video albums with latest, search and full reading' },
    es: { '图集与视频相册，支持最新、搜索与整套阅读': 'Álbumes de imágenes y vídeos con novedades, búsqueda y lectura completa' },
    ru: { '图集与视频相册，支持最新、搜索与整套阅读': 'Фото- и видеоальбомы: новинки, поиск и полный просмотр' },
    ar: { '图集与视频相册，支持最新、搜索与整套阅读': 'ألبومات صور وفيديو مع الأحدث والبحث والقراءة الكاملة' },
  },
  key: 'erome', name: 'Erome', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'comic', category: 'gallery', color: '#E62117',
  homepage: SITE + '/', description: '图集与视频相册，支持最新、搜索与整套阅读',
  domains: ['erome.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['erome\\.com/a/([A-Za-z0-9]+)'],
  idPattern: '^[A-Za-z0-9]{4,32}$',
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 Erome 列表');
    const page = pageOf(req.page);
    const url = page <= 1 ? SITE + '/explore' : SITE + '/explore?page=' + page;
    const r = this.http.ensureOk(await this.http.get(url));
    const items = parseCards(Park.html.parse(r.body));
    if (page <= 1 && !items.length) throw Park.error('PARSE', 'Erome 列表没有解析到卡片');
    return { items, page, hasNext: items.length > 0 };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    const url = SITE + '/search?q=' + encodeURIComponent(keyword) + '&o=new' + (page > 1 ? '&page=' + page : '');
    const r = this.http.ensureOk(await this.http.get(url));
    const items = parseCards(Park.html.parse(r.body));
    return { items, page, hasNext: items.length > 0 };
  },
  async album(value) {
    const id = idOf(value);
    const url = SITE + '/a/' + id;
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const title = (Park.html.text(doc.querySelector('title')) || '').split('|')[0].trim() || ('Erome ' + id);
    const images = [], seen = new Set();
    const videos = [];
    for (const group of doc.querySelectorAll('div.media-group')) {
      for (const im of group.querySelectorAll('img')) {
        const src = im.getAttribute('src') || im.getAttribute('data-src') || '';
        if (!src.includes('erome.com') || src.includes('/img/logo')) continue;
        const full = absUrl(src).split('?')[0];
        if (!full || seen.has(full)) continue;
        seen.add(full);
        images.push({ thumb: full, full });
      }
      for (const so of group.querySelectorAll('source')) {
        const src = so.getAttribute('src') || '';
        if (/\.mp4(\?|$)/i.test(src)) { const u = absUrl(src); if (u && !videos.includes(u)) videos.push(u); }
      }
    }
    if (!images.length && !videos.length) throw Park.error('PARSE', '相册页面没有解析到图片');
    const userEl = doc.querySelector('span.album-user');
    return { id, title, url, images, videos, author: userEl ? Park.html.text(userEl).trim() : '' };
  },
  async detail(value) {
    const a = await this.album(value);
    const cover = a.images.length ? a.images[0].full : '';
    return {
      id: a.id, title: a.title, cover, url: a.url,
      authors: a.author ? [a.author] : [],
      pages: a.images.length || undefined,
      mediaKind: a.videos.length && !a.images.length ? 'video' : (a.videos.length ? 'mixed' : 'image'),
      chapters: a.images.length ? [{ id: '_', title: '图集', count: a.images.length }] : null,
      description: a.videos.length ? ('含 ' + a.videos.length + ' 个视频（在详情页播放）') : '',
    };
  },
  async chapter(value) {
    const a = await this.album(value);
    if (!a.images.length) throw Park.error('NOT_FOUND', '该相册没有图片');
    return { pages: a.images.map((im) => ({ url: im.full })) };
  },
  async videos(value) {
    const a = await this.album(value);
    if (!a.videos.length) throw Park.error('NOT_FOUND', '该相册没有视频');
    return a.videos.map((u, i) => ({ url: u, format: 'mp4', label: '视频 ' + (i + 1), preferred: i === 0, headers: { Referer: SITE + '/' } }));
  },
});
})();
