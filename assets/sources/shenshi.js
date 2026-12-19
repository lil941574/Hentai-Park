(function () {
'use strict';
const SITE = 'https://91shenshi.com';
const IMG_HOST = 'img.91shenshi.com';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const slugOf = (value) => {
  const id = String(value || '').trim();
  if (!/^[a-z0-9][a-z0-9-]{0,191}$/i.test(id)) throw Park.error('NOT_FOUND', '帖子编号无效');
  return id;
};
const absUrl = (href) => {
  if (!href) return '';
  try {
    const u = new URL(href, SITE + '/');
    if (u.protocol !== 'https:') return '';
    // URL 构造器已把空格/CJK 编码；再套 encodeURI 会把 % 编成 %25 而 404
    return u.href;
  } catch (_) { return ''; }
};
const TAG_WORDS = new Set(['写真', '视频', '合集', '全集', '图集', '写真集', 'video', 'videos', 'photos', 'photo', '最新', '热门', '推荐']);
const parseCards = (doc) => {
  const out = [], seen = new Set();
  for (const a of doc.querySelectorAll('a[href^="/posts/"]')) {
    const href = a.getAttribute('href') || '';
    const m = /^\/posts\/([^/?#]+)\/?/.exec(href);
    if (!m || seen.has(m[1])) continue;
    const h2 = a.querySelector('h2');
    const text = Park.html.text(h2 || a).replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const noRes = text.replace(/\b\d{3,4}\s*[pP]\b/g, '');
    const cm = /(\d+)\s*P(?:\s*,\s*(\d+)\s*V)?/.exec(noRes);
    const title = text.replace(/\[[^\]]*\]\s*$/, '').trim();
    let author = '';
    for (const sp of a.querySelectorAll('span')) {
      const t = Park.html.text(sp).replace(/\s+/g, ' ').trim();
      if (!t || /^\d+$/.test(t)) continue;
      if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(t)) continue;
      if (/^\[?\d+\s*[pP](\s*,\s*\d+\s*[vV])?\]?$/.test(t)) continue;
      if (TAG_WORDS.has(t.toLowerCase())) continue;
      author = t;
      break;
    }
    const img = a.querySelector('img');
    seen.add(m[1]);
    out.push({
      id: m[1], title,
      cover: absUrl(img && (img.getAttribute('src') || img.getAttribute('data-src'))),
      authors: author ? [author] : [],
      url: SITE + '/posts/' + m[1] + '/',
      pages: cm ? Number(cm[1]) : undefined,
    });
  }
  return out;
};
Park.register({
  i18n: {
    'zh-Hant': { '写真图集，支持最新、搜索与整套阅读': '寫真圖集，支援最新、搜尋與整套閱讀' },
    ja: { '写真图集，支持最新、搜索与整套阅读': '写真集。最新・検索・全ページ表示に対応' },
    ko: { '写真图集，支持最新、搜索与整套阅读': '화보집, 최신·검색·전체 보기 지원' },
    en: { '写真图集，支持最新、搜索与整套阅读': 'Photo albums with latest, search and full reading' },
    es: { '写真图集，支持最新、搜索与整套阅读': 'Álbumes de fotos con novedades, búsqueda y lectura completa' },
    ru: { '写真图集，支持最新、搜索与整套阅读': 'Фотоальбомы: новинки, поиск и полный просмотр' },
    ar: { '写真图集，支持最新、搜索与整套阅读': 'ألبومات صور مع الأحدث والبحث والقراءة الكاملة' },
  },
  key: 'shenshi', name: '91绅士', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'comic', category: 'gallery', color: '#C0392B',
  homepage: SITE + '/', description: '写真图集，支持最新、搜索与整套阅读',
  domains: ['91shenshi.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['91shenshi\\.com/posts/([^/?#]+)/?'],
  idPattern: '^[a-z0-9][a-z0-9-]{0,191}$',
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 91绅士 列表');
    const page = pageOf(req.page);
    const url = page <= 1 ? SITE + '/' : SITE + '/page/' + page + '/';
    const r = this.http.ensureOk(await this.http.get(url));
    const items = parseCards(Park.html.parse(r.body));
    if (page <= 1 && !items.length) throw Park.error('PARSE', '91绅士 列表没有解析到卡片');
    return { items, page, hasNext: items.length > 0 };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    const url = SITE + '/?s=' + encodeURIComponent(keyword) + (page > 1 ? '&paged=' + page : '');
    const r = this.http.ensureOk(await this.http.get(url));
    const items = parseCards(Park.html.parse(r.body));
    return { items, page, hasNext: items.length > 0 };
  },
  async album(value) {
    const slug = slugOf(value);
    const url = SITE + '/posts/' + slug + '/';
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    let title = (Park.html.text(doc.querySelector('title')) || '').split('|')[0].trim();
    title = title.replace(/\[[^\]]*\]\s*$/, '').trim() || ('91绅士 ' + slug);
    const images = [], seen = new Set();
    const videos = [];
    for (const im of doc.querySelectorAll('img')) {
      const src = im.getAttribute('src') || im.getAttribute('data-src') || '';
      if (!src.includes(IMG_HOST)) continue;
      const full = absUrl(src);
      if (!full || seen.has(full)) continue;
      seen.add(full);
      images.push({ thumb: full, full });
    }
    for (const v of doc.querySelectorAll('video')) {
      for (const attr of ['src', 'data-src']) {
        const u = absUrl(v.getAttribute(attr) || '');
        if (u && /\.mp4(\?|$)/i.test(u) && !videos.includes(u)) videos.push(u);
      }
      for (const so of v.querySelectorAll('source')) {
        const u = absUrl(so.getAttribute('src') || '');
        if (u && /\.mp4(\?|$)/i.test(u) && !videos.includes(u)) videos.push(u);
      }
    }
    if (!images.length && !videos.length) throw Park.error('PARSE', '帖子页面没有解析到图片');
    return { id: slug, title, url, images, videos };
  },
  async detail(value) {
    const a = await this.album(value);
    return {
      id: a.id, title: a.title, cover: a.images.length ? a.images[0].full : '', url: a.url,
      pages: a.images.length || undefined,
      mediaKind: a.videos.length && !a.images.length ? 'video' : (a.videos.length ? 'mixed' : 'image'),
      chapters: a.images.length ? [{ id: '_', title: '图集', count: a.images.length }] : null,
      description: a.videos.length ? ('含 ' + a.videos.length + ' 个视频') : '',
    };
  },
  async chapter(value) {
    const a = await this.album(value);
    if (!a.images.length) throw Park.error('NOT_FOUND', '该帖子没有图片');
    return { pages: a.images.map((im) => ({ url: im.full })) };
  },
});
})();
