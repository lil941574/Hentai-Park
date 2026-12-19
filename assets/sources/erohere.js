(function () {
'use strict';
const SITE = 'https://my.erohere.art';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const slugOf = (value) => {
  const id = String(value || '').trim();
  if (!/^[a-z0-9][a-z0-9-]{0,127}$/i.test(id)) throw Park.error('NOT_FOUND', '图集编号无效');
  return id;
};
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const cleanTitle = (text) => {
  let t = String(text || '').replace(/\s+/g, ' ').trim();
  t = t.replace(/^\s*NEW\s+/i, '');
  t = t.replace(/\s*\d+\s*photos?\s*$/i, '');
  return t;
};
const parseCards = (doc) => {
  const out = [], seen = new Set();
  for (const a of doc.querySelectorAll('a[href*="/album/"]')) {
    const href = a.getAttribute('href') || '';
    const m = /\/album\/([^/?#]+)\/?/.exec(href);
    if (!m || seen.has(m[1])) continue;
    const img = a.querySelector('img');
    const raw = cleanTitle(Park.html.text(a));
    if (!raw) continue;
    let author = '', title = raw;
    const parts = raw.split(/\s[-–—]\s/);
    if (parts.length > 1 && parts[0].length <= 20 && !/^(part|vol\.?|volume|chapter|episode|season)\b/i.test(parts[1].trim()) && !/[话集第季部篇卷]/.test(parts[0])) {
      author = parts[0].trim();
      title = parts.slice(1).join(' - ').trim();
    }
    seen.add(m[1]);
    out.push({
      id: m[1], title,
      cover: absUrl(img && (img.getAttribute('src') || img.getAttribute('data-src'))),
      authors: author ? [author] : [],
      url: SITE + '/album/' + m[1] + '/',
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
  key: 'erohere', name: 'Erohere', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'comic', category: 'gallery', color: '#8E44AD',
  homepage: SITE + '/', description: '写真图集，支持最新、搜索与整套阅读',
  domains: ['my.erohere.art'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['my\\.erohere\\.art/album/([^/?#]+)/?'],
  idPattern: '^[a-z0-9][a-z0-9-]{0,127}$',
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 Erohere 列表');
    const page = pageOf(req.page);
    const url = page <= 1 ? SITE + '/' : SITE + '/?page=' + page;
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const title = Park.html.text(doc.querySelector('title')) || '';
    if (/404 - Page Not Found|404 – Page Not Found/.test(title)) throw Park.error('NOT_FOUND', '页面不存在');
    const items = parseCards(doc);
    if (page <= 1 && !items.length) throw Park.error('PARSE', 'Erohere 列表没有解析到卡片');
    return { items, page, hasNext: items.length > 0 };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    const url = SITE + '/search?q=' + encodeURIComponent(keyword) + (page > 1 ? '&page=' + page : '');
    const r = this.http.ensureOk(await this.http.get(url));
    const items = parseCards(Park.html.parse(r.body));
    return { items, page, hasNext: items.length > 0 };
  },
  async album(value) {
    const slug = slugOf(value);
    const url = SITE + '/album/' + slug + '/';
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const title = cleanTitle((Park.html.text(doc.querySelector('title')) || '').split('|')[0]) || ('Erohere ' + slug);
    const images = [], seen = new Set();
    const collect = (d) => {
      for (const im of d.querySelectorAll('img')) {
        const src = im.getAttribute('src') || im.getAttribute('data-src') || '';
        if (!src.includes('/gallery/')) continue;
        const full = absUrl(src);
        if (!full || seen.has(full)) continue;
        seen.add(full);
        images.push({ thumb: full, full });
      }
    };
    collect(doc);
    // 详情分页：/album/<slug>/<N>/，从分页链接取最大页码（上限 60 页）
    let totalPages = 1;
    for (const a of doc.querySelectorAll('a[href*="/album/' + slug + '/"]')) {
      const m = new RegExp('/album/' + slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/(\\d+)/').exec(a.getAttribute('href') || '');
      if (m) totalPages = Math.max(totalPages, Number(m[1]));
    }
    totalPages = Math.min(totalPages, 60);
    for (let p = 2; p <= totalPages; p++) {
      const rp = this.http.ensureOk(await this.http.get(url + p + '/'));
      collect(Park.html.parse(rp.body));
    }
    if (!images.length) throw Park.error('PARSE', '图集页面没有解析到图片');
    return { id: slug, title, url, images };
  },
  async detail(value) {
    const a = await this.album(value);
    return {
      id: a.id, title: a.title, cover: a.images[0].full, url: a.url,
      pages: a.images.length,
      chapters: [{ id: '_', title: '图集', count: a.images.length }],
    };
  },
  async chapter(value) {
    const a = await this.album(value);
    return { pages: a.images.map((im) => ({ url: im.full })) };
  },
});
})();
