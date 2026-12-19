(function () {
'use strict';
// Tokar（https://tokar.fantasyfactory.xyz）：图集站。
// 已知真实结构（合并版实测结论）：首页列表卡片为 /album/<数字>/ 链接，
// 分页 ?page=N；详情页在 /view/<数字>，图片在 tokar-img.fantasyfactory.xyz
// 下、路径含 /<数字>/，按文件名首个数字排序。无图时不拼未经校验的地址。
// 服务器端无法从当前 VM 验证，改用浏览器模式，由设备端加载页面。
const SITE = 'https://tokar.fantasyfactory.xyz';
const IMG_HOST = 'https://tokar-img.fantasyfactory.xyz';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const looksImage = (src) => /\.(?:jpg|jpeg|png|webp|gif|avif)(?:[?#]|$)/i.test(String(src || ''));
const imageSrc = (img) => {
  if (!img) return '';
  for (const name of ['data-src', 'data-original', 'data-lazy-src', 'data-original-src', 'data-lazy', 'data-flickity-lazyload', 'src']) {
    const src = img.getAttribute(name) || '';
    if (looksImage(src)) return src;
  }
  return '';
};
const parseCards = (doc) => {
  const out = [], seen = new Set();
  for (const a of doc.querySelectorAll('a[href]')) {
    const href = absUrl(a.getAttribute('href'));
    const m = /^https:\/\/tokar\.fantasyfactory\.xyz\/album\/(\d+)\/?$/.exec(href);
    if (!m || seen.has(href)) continue;
    const title = Park.html.text(a).replace(/\s+/g, ' ').trim();
    if (!title) continue;
    seen.add(href);
    let cover = '';
    const img = a.querySelector('img');
    if (img) {
      const src = imageSrc(img);
      if (src) cover = absUrl(src);
    }
    if (!cover && a.parentElement) {
      for (const a2 of a.parentElement.querySelectorAll('a[href]')) {
        if (absUrl(a2.getAttribute('href')) !== href) continue;
        const img2 = a2.querySelector('img');
        const src2 = imageSrc(img2);
        if (src2) { cover = absUrl(src2); break; }
      }
    }
    out.push({ id: m[1], title, cover, url: href });
  }
  return out;
};
Park.register({
  i18n: {
    'zh-Hant': { '图集站，支持最新与整套阅读': '圖集站，支援最新與整套閱讀' },
    ja: { '图集站，支持最新与整套阅读': '写真集。最新・全ページ表示に対応' },
    ko: { '图集站，支持最新与整套阅读': '화보 사이트, 최신·전체 보기 지원' },
    en: { '图集站，支持最新与整套阅读': 'Photo albums with latest and full reading' },
    es: { '图集站，支持最新与整套阅读': 'Álbumes de fotos con novedades y lectura completa' },
    ru: { '图集站，支持最新与整套阅读': 'Фотоальбомы: новинки и полный просмотр' },
    ar: { '图集站，支持最新与整套阅读': 'ألبومات صور مع الأحدث والقراءة الكاملة' },
  },
  key: 'tokar', name: 'Tokar', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'comic', category: 'gallery', color: '#009688',
  homepage: SITE + '/', description: '图集站，支持最新与整套阅读',
  domains: ['fantasyfactory.xyz'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['tokar\\.fantasyfactory\\.xyz/album/(\\d+)'],
  idPattern: '^\\d+$',
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 Tokar 列表');
    const page = pageOf(req.page);
    const url = page <= 1 ? SITE + '/' : SITE + '/?page=' + page;
    const r = this.http.ensureOk(await this.http.get(url));
    const items = parseCards(Park.html.parse(r.body));
    if (page <= 1 && !items.length) throw Park.error('PARSE', 'Tokar 列表没有解析到卡片');
    return { items, page, hasNext: items.length > 0 };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    // 站内无搜索接口：按标题在首页列表里过滤（仅第 1 页）
    if (page > 1) return { items: [], page, hasNext: false };
    const r = this.http.ensureOk(await this.http.get(SITE + '/'));
    const kw = keyword.toLowerCase();
    const items = parseCards(Park.html.parse(r.body)).filter((it) => it.title.toLowerCase().includes(kw));
    return { items, page, hasNext: false };
  },
  async album(value) {
    const aid = String(value || '').trim().split('?')[0].split('#')[0].replace(/\/+$/, '').split('/').pop();
    if (!/^\d+$/.test(aid || '')) throw Park.error('NOT_FOUND', '图集编号无效');
    const r = this.http.ensureOk(await this.http.get(SITE + '/view/' + aid));
    const html = r.body || '';
    const doc = Park.html.parse(html);
    const t = Park.html.text(doc.querySelector('title')) || '';
    const title = t.split(/[-|]/)[0].trim() || ('图集 ' + aid);
    const sortKey = (u) => {
      const fn = u.split('/').pop();
      const m = /(\d+)/.exec(fn);
      return [m ? Number(m[1]) : 0, fn];
    };
    const urls = [...new Set(html.match(/https:\/\/tokar-img\.fantasyfactory\.xyz\/[^\s"'\\]+\.(?:jpg|jpeg|png|webp|gif|avif)/gi) || [])]
      .filter((u) => u.includes('/' + aid + '/'))
      .sort((a, b) => {
        const ka = sortKey(a), kb = sortKey(b);
        return ka[0] - kb[0] || (ka[1] < kb[1] ? -1 : ka[1] > kb[1] ? 1 : 0);
      });
    if (!urls.length) throw Park.error('PARSE', '图集页面没有解析到图片');
    return { id: aid, title, url: SITE + '/album/' + aid + '/', images: urls.map((u) => ({ thumb: u, full: u })) };
  },
  async detail(value) {
    const a = await this.album(value);
    return {
      id: a.id, title: a.title, cover: a.images.length ? a.images[0].thumb : '', url: a.url,
      pages: a.images.length || undefined,
      chapters: [{ id: '_', title: '图集', count: a.images.length }],
    };
  },
  async chapter(value) {
    const a = await this.album(value);
    return { pages: a.images.map((im) => ({ url: im.full })) };
  },
});
})();
