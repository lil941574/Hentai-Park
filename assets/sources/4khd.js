(function () {
'use strict';
// 4KHD（https://www.4khd.com）：WordPress + Bricks query loop 图站。
// 实测 2026-12-13（VM 出口）：首页 200；列表分页是 ?query-3-page=N
// （/page/N/ 返回与首页相同内容，不可用）；搜索 /?s=<词> 302 到 /search/<词>；
// 详情页按 <link rel="next"> 分页，每页约 29 张，图片在 .entry-content 内，
// 走 i0.wp.com/pic.4khd.com。展示图可直接看；整包原图下载才需密码/TeraBox，
// 插件只做展示图阅读，不碰密码与网盘。
const SITE = 'https://www.4khd.com';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const slugOf = (href) => {
  const clean = String(href || '').split('?')[0].split('#')[0];
  const m = /\/content\/(.+?)\.html$/i.exec(clean);
  if (m) return m[1].replace(/^\/+|\/+$/g, '');
  // 裸 id（列表已给出的 "12/xxx" 形）直接当 slug 用
  return clean.replace(/\.html$/i, '').replace(/^\/+|\/+$/g, '');
};
const parseCards = (doc) => {
  const covers = new Map();
  for (const a of doc.querySelectorAll('a[href*="/content/"]')) {
    const img = a.querySelector('img');
    if (!img) continue;
    const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
    if (src && !covers.has(a.getAttribute('href'))) covers.set(a.getAttribute('href'), absUrl(src));
  }
  const out = [], seen = new Set();
  for (const a of doc.querySelectorAll('a[href*="/content/"]')) {
    const href = a.getAttribute('href') || '';
    const slug = slugOf(href);
    if (!slug || seen.has(slug)) continue;
    const text = Park.html.text(a).replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const m = /\[([^\]]*?(\d+)\s*photos?[^\]]*)\]/i.exec(text);
    const pages = m ? Number(m[2]) : undefined;
    const title = text.replace(/\[[^\]]*\]\s*$/, '').trim();
    if (!title) continue;
    seen.add(slug);
    out.push({
      id: slug, title,
      cover: covers.get(href) || '',
      url: SITE + href.split('?')[0],
      pages: pages || undefined,
    });
  }
  return out;
};
const albumUrl = (slug) => SITE + '/content/' + String(slug).replace(/^\/+|\/+$/g, '') + '.html';
Park.register({
  i18n: {
    'zh-Hant': { '写真图集，支持最新、搜索与整套阅读；展示图可直接看，原图包需密码': '寫真圖集，支援最新、搜尋與整套閱讀；展示圖可直接看，原圖包需密碼' },
    ja: { '写真图集，支持最新、搜索与整套阅读；展示图可直接看，原图包需密码': '写真集。最新・検索・全ページ表示に対応。プレビューは直接見られるが、原画パックにはパスワードが必要' },
    ko: { '写真图集，支持最新、搜索与整套阅读；展示图可直接看，原图包需密码': '화보집, 최신·검색·전체 보기 지원. 미리보기는 바로 볼 수 있고 원본 팩은 비밀번호 필요' },
    en: { '写真图集，支持最新、搜索与整套阅读；展示图可直接看，原图包需密码': 'Photo albums with latest, search and full reading; preview images viewable directly, full packs need a password' },
    es: { '写真图集，支持最新、搜索与整套阅读；展示图可直接看，原图包需密码': 'Álbumes de fotos con novedades, búsqueda y lectura completa; las vistas previas se ven directamente, los paquetes originales requieren contraseña' },
    ru: { '写真图集，支持最新、搜索与整套阅读；展示图可直接看，原图包需密码': 'Фотоальбомы: новинки, поиск и полный просмотр; превью открываются сразу, полные пакеты требуют пароль' },
    ar: { '写真图集，支持最新、搜索与整套阅读；展示图可直接看，原图包需密码': 'ألبومات صور مع الأحدث والبحث والقراءة الكاملة؛ الصور المعروضة قابلة للمشاهدة مباشرة، والحزم الكاملة تحتاج كلمة مرور' },
  },
  key: '4khd', name: '4KHD', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'comic', category: 'gallery', color: '#7C4DFF',
  homepage: SITE + '/', description: '写真图集，支持最新、搜索与整套阅读；展示图可直接看，原图包需密码',
  domains: ['4khd.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['4khd\\.com/content/(.+?)\\.html'],
  idPattern: '^[A-Za-z0-9][A-Za-z0-9_/-]*[A-Za-z0-9]$',
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 4KHD 列表');
    const page = pageOf(req.page);
    const url = page <= 1 ? SITE + '/' : SITE + '/?query-3-page=' + page;
    const r = this.http.ensureOk(await this.http.get(url));
    const items = parseCards(Park.html.parse(r.body));
    if (page <= 1 && !items.length) throw Park.error('PARSE', '4KHD 列表没有解析到卡片');
    return { items, page, hasNext: items.length > 0 };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    const url = SITE + '/search/' + encodeURIComponent(keyword) + (page > 1 ? '?query-3-page=' + page : '');
    const r = this.http.ensureOk(await this.http.get(url));
    const items = parseCards(Park.html.parse(r.body));
    return { items, page, hasNext: items.length > 0 };
  },
  async album(value) {
    const slug = slugOf(String(value || ''));
    if (!/^[A-Za-z0-9][A-Za-z0-9_/-]*[A-Za-z0-9]$/.test(slug)) throw Park.error('NOT_FOUND', '图集编号无效');
    const images = [], seen = new Set();
    let title = '', pageUrl = albumUrl(slug);
    const visited = new Set();
    for (let p = 0; p < 30 && pageUrl && !visited.has(pageUrl); p++) {
      visited.add(pageUrl);
      let r;
      try { r = this.http.ensureOk(await this.http.get(pageUrl)); } catch (_) { break; }
      const doc = Park.html.parse(r.body);
      if (!title) {
        const t = Park.html.text(doc.querySelector('title')) || '';
        title = t.split('|')[0].trim();
      }
      const ec = doc.querySelector('div.entry-content');
      const scope = ec || doc;
      for (const im of scope.querySelectorAll('img')) {
        const src = im.getAttribute('src') || im.getAttribute('data-src') || '';
        if (!src.includes('pic.4khd.com')) continue;
        const full = absUrl(src).split('?')[0];
        if (!full || seen.has(full)) continue;
        seen.add(full);
        images.push({ thumb: full + '?w=400', full });
      }
      const next = doc.querySelector('link[rel="next"]');
      const href = next && next.getAttribute('href');
      pageUrl = href ? absUrl(href) : '';
      if (!pageUrl) break;
    }
    if (!images.length) throw Park.error('PARSE', '图集页面没有解析到图片');
    return { id: slug, title: title || ('4KHD ' + slug), url: albumUrl(slug), images };
  },
  async detail(value) {
    const a = await this.album(value);
    return {
      id: a.id, title: a.title, cover: a.images.length ? a.images[0].thumb : '', url: a.url,
      pages: a.images.length || undefined,
      chapters: [{ id: '_', title: '图集', count: a.images.length }],
      description: '展示图可直接阅读；整包原图下载需密码/TeraBox，本插件不提供。',
    };
  },
  async chapter(value) {
    const a = await this.album(value);
    return { pages: a.images.map((im) => ({ url: im.full })) };
  },
});
})();
