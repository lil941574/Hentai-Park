(function () {
'use strict';
const SITE = 'https://coserslove.com';
const IMG = 'https://img.coserslove.com';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const idOf = (value) => {
  const id = String(value || '').trim();
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) throw Park.error('NOT_FOUND', '图集编号无效');
  return id;
};
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const parseCards = (doc) => {
  const out = [], seen = new Set();
  for (const a of doc.querySelectorAll('a[href^="/album/"]')) {
    const href = a.getAttribute('href') || '';
    const m = /^\/album\/([A-Za-z0-9-]+)\/?/.exec(href);
    if (!m || seen.has(m[1])) continue;
    const img = a.querySelector('img');
    const alt = img && img.getAttribute('alt');
    const text = Park.html.text(a).replace(/\s+/g, ' ').trim();
    let title = (alt || text).trim();
    let author = '';
    const am = /@([^\s]+)/.exec(text);
    if (am) author = am[1];
    if (!alt) {
      title = title.replace(/^视频\s*/, '').replace(/@\S+\s*\d*\s*$/, '').trim();
    }
    if (!title) continue;
    seen.add(m[1]);
    out.push({
      id: m[1], title,
      cover: absUrl(img && (img.getAttribute('src') || img.getAttribute('data-src'))),
      authors: author ? [author] : [],
      url: SITE + '/album/' + m[1],
    });
  }
  return out;
};
Park.register({
  i18n: {
    'zh-Hant': { 'Cosplay 写真图集，支持最新、搜索与整套阅读': 'Cosplay 寫真圖集，支援最新、搜尋與整套閱讀' },
    ja: { 'Cosplay 写真图集，支持最新、搜索与整套阅读': 'コスプレ写真集。最新・検索・全ページ表示に対応' },
    ko: { 'Cosplay 写真图集，支持最新、搜索与整套阅读': '코스프레 화보집, 최신·검색·전체 보기 지원' },
    en: { 'Cosplay 写真图集，支持最新、搜索与整套阅读': 'Cosplay photo albums with latest, search and full reading' },
    es: { 'Cosplay 写真图集，支持最新、搜索与整套阅读': 'Álbumes de fotos cosplay con novedades, búsqueda y lectura completa' },
    ru: { 'Cosplay 写真图集，支持最新、搜索与整套阅读': 'Косплей-фотоальбомы: новинки, поиск и полный просмотр' },
    ar: { 'Cosplay 写真图集，支持最新、搜索与整套阅读': 'ألبومات صور كوسبلاي مع الأحدث والبحث والقراءة الكاملة' },
  },
  key: 'coserslove', name: 'Cosers爱', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'comic', category: 'gallery', color: '#E91E63',
  homepage: SITE + '/', description: 'Cosplay 写真图集，支持最新、搜索与整套阅读',
  domains: ['coserslove.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['coserslove\\.com/album/([A-Za-z0-9-]+)'],
  idPattern: '^[A-Za-z0-9-]{8,64}$',
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 Cosers爱 列表');
    const page = pageOf(req.page);
    const url = page <= 1 ? SITE + '/' : SITE + '/page/' + page;
    const r = this.http.ensureOk(await this.http.get(url));
    const items = parseCards(Park.html.parse(r.body));
    if (page <= 1 && !items.length) throw Park.error('PARSE', 'Cosers爱 列表没有解析到卡片');
    return { items, page, hasNext: items.length > 0 };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    // 站内搜索是客户端 Astro 岛调 /api/search.json；静态 /search?q= 页不渲染结果
    const page = pageOf(req.page);
    const data = await this.http.json(SITE + '/api/search.json', { params: { q: keyword, page, perPage: 24, lang: 'zh-CN' } });
    if (!data || !Array.isArray(data.data)) throw Park.error('PARSE', 'Cosers爱 搜索返回无效数据');
    const items = data.data.map((row) => ({
      id: String(row.id),
      title: String(row.title || '').trim() || ('Cosers爱 ' + row.id),
      cover: typeof row.cover_cf_image_id === 'string' ? row.cover_cf_image_id : '',
      authors: row.coser && row.coser.name ? [String(row.coser.name)] : [],
      url: SITE + '/album/' + row.id,
      pages: Number(row.image_count) || undefined,
    })).filter((it) => it.id && it.title);
    const hasNext = !!(data.pagination && data.pagination.has_next);
    return { items, page, hasNext };
  },
  async album(value) {
    const id = idOf(value);
    const url = SITE + '/album/' + id;
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const title = (Park.html.text(doc.querySelector('title')) || '').split('|')[0].trim() || ('Cosers爱 ' + id);
    const images = [], seen = new Set();
    const videos = [];
    const collect = (d) => {
      for (const im of d.querySelectorAll('img')) {
        const src = im.getAttribute('src') || im.getAttribute('data-src') || '';
        const m = new RegExp('^' + IMG.replace(/\./g, '\\.') + '/pic/([^/]+)/([^/]+/)md\\.(avif|webp|jpg|jpeg|png)$').exec(src.split('?')[0]);
        if (!m || m[1] !== id) continue;
        const base = IMG + '/pic/' + m[1] + '/' + m[2];
        if (seen.has(base)) continue;
        seen.add(base);
        images.push({ thumb: base + 'md.' + m[3], full: base + 'xl.' + m[3] });
      }
      for (const v of d.querySelectorAll('video')) {
        for (const attr of ['src', 'data-src']) {
          const u = absUrl(v.getAttribute(attr) || '');
          if (u && !videos.includes(u)) videos.push(u);
        }
        for (const so of v.querySelectorAll('source')) {
          const u = absUrl(so.getAttribute('src') || '');
          if (u && !videos.includes(u)) videos.push(u);
        }
      }
    };
    collect(doc);
    // 详情分页：/album/<id>/<N>/，从分页链接取最大页码（上限 20 页）
    let totalPages = 1;
    const esc = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const a of doc.querySelectorAll('a[href*="/album/' + id + '/"]')) {
      const m = new RegExp('/album/' + esc + '/(\\d+)/?').exec(a.getAttribute('href') || '');
      if (m) totalPages = Math.max(totalPages, Number(m[1]));
    }
    totalPages = Math.min(totalPages, 20);
    for (let p = 2; p <= totalPages; p++) {
      const rp = this.http.ensureOk(await this.http.get(url + '/' + p + '/'));
      collect(Park.html.parse(rp.body));
    }
    if (!images.length && !videos.length) throw Park.error('PARSE', '图集页面没有解析到图片');
    return { id, title, url, images, videos };
  },
  async detail(value) {
    const a = await this.album(value);
    return {
      id: a.id, title: a.title, cover: a.images.length ? a.images[0].thumb : '', url: a.url,
      pages: a.images.length || undefined,
      mediaKind: a.videos.length && !a.images.length ? 'video' : (a.videos.length ? 'mixed' : 'image'),
      chapters: a.images.length ? [{ id: '_', title: '图集', count: a.images.length }] : null,
      description: a.videos.length ? ('含 ' + a.videos.length + ' 个视频') : '',
    };
  },
  async chapter(value) {
    const a = await this.album(value);
    if (!a.images.length) throw Park.error('NOT_FOUND', '该图集没有图片');
    return { pages: a.images.map((im) => ({ url: im.full })) };
  },
});
})();
