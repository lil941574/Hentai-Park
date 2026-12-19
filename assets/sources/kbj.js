(function () {
'use strict';
const SITE = 'https://kbj.im';
const POST_RE = /^https:\/\/kbj\.im\/posts\/([0-9a-f]{32})\/?$/;
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
// 列表：卡片是 <a href="/posts/<32位hex>"><img src="https://i1.wp.com/kbj.im/images/…">
// + <h2>标题</h2></a>；同一帖子会出现图链与标题链两个 <a>，按 href 去重合并。
// 标题形如 "#<主播名> <文件名> @kbjba"，作者取开头的 #tag。
const authorOf = (title) => {
  const m = /^#(\S+)/.exec(clean(title));
  return m ? m[1] : '';
};
const parseList = (doc) => {
  const grouped = new Map();
  for (const a of doc.querySelectorAll('a[href]')) {
    const href = absUrl(a.getAttribute('href') || '');
    const m = POST_RE.exec(href);
    if (!m) continue;
    const g = grouped.get(m[1]) || { title: '', cover: '' };
    const img = a.querySelector('img');
    if (img) {
      const src = img.getAttribute('src') || '';
      if (src.indexOf('https://i1.wp.com/kbj.im/images/') === 0) g.cover = src;
      if (!g.title) g.title = clean(img.getAttribute('alt') || '');
    }
    const h2 = a.querySelector('h2');
    if (h2) {
      const t = clean(Park.html.text(h2));
      if (t.length > g.title.length) g.title = t;
    }
    grouped.set(m[1], g);
  }
  const out = [];
  for (const [id, g] of grouped) {
    if (!g.title) continue;
    out.push({ id, title: g.title, cover: g.cover, authors: authorOf(g.title) ? [authorOf(g.title)] : [],
      url: SITE + '/posts/' + id });
  }
  return out;
};
const parseMaxPage = (doc) => {
  let max = 1;
  for (const a of doc.querySelectorAll('a[href]')) {
    const m = /[?&]page=(\d+)/.exec(a.getAttribute('href') || '');
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max;
};
const validId = (value) => {
  const id = String(value || '').trim().toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(id)) throw Park.error('NOT_FOUND', '视频编号无效');
  return id;
};
// 详情页：本帖标题在 <h1>（页里 12 个 <h2> 全是相关帖，不能取）；
// 播放是服务器按钮 <button data-type="iframe" data-server="<abyss|byse>"
// data-url="<嵌页地址>">，没有直链，站内播放走应用内网页播放器。
const parseDetail = (doc) => {
  let title = '';
  const h1 = doc.querySelector('h1');
  if (h1) title = clean(Park.html.text(h1));
  if (!title) title = clean((Park.html.text(doc.querySelector('title')) || '').split('|')[0]);
  const embeds = {};
  for (const btn of doc.querySelectorAll('button[data-url]')) {
    if ((btn.getAttribute('data-type') || '') !== 'iframe') continue;
    const srv = clean(btn.getAttribute('data-server') || '').toLowerCase();
    const u = (btn.getAttribute('data-url') || '').trim();
    if (srv && u.indexOf('https://') === 0 && !embeds[srv]) embeds[srv] = u;
  }
  return { title, embed: embeds.abyss || embeds.byse || '' };
};
Park.register({
  i18n: {
    'zh-Hant': { '韩国 BJ 录播，支持最新、搜索与站内网页播放': '韓國 BJ 錄播，支援最新、搜尋與站內網頁播放' },
    ja: { '韩国 BJ 录播，支持最新、搜索与站内网页播放': '韓国BJ録画。最新・検索・アプリ内Web再生に対応' },
    ko: { '韩国 BJ 录播，支持最新、搜索与站内网页播放': '한국 BJ 녹화, 최신·검색·앱 내 웹 재생 지원' },
    en: { '韩国 BJ 录播，支持最新、搜索与站内网页播放': 'Korean BJ recordings with latest, search and in-app web playback' },
    es: { '韩国 BJ 录播，支持最新、搜索与站内网页播放': 'Grabaciones de BJ coreanas con novedades, búsqueda y reproducción web en la app' },
    ru: { '韩国 BJ 录播，支持最新、搜索与站内网页播放': 'Записи корейских BJ: новинки, поиск и веб-воспроизведение в приложении' },
    ar: { '韩国 BJ 录播，支持最新、搜索与站内网页播放': 'تسجيلات BJ الكورية مع الأحدث والبحث والتشغيل عبر الويب داخل التطبيق' },
  },
  key: 'kbj', name: 'KBJ', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'video', category: 'recording', color: '#EAB308',
  homepage: SITE + '/', description: '韩国 BJ 录播，支持最新、搜索与站内网页播放',
  domains: ['kbj.im'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['kbj\\.im/posts/([0-9a-f]{32})'],
  idPattern: '^[0-9a-f]{32}$',
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 KBJ 列表');
    const page = pageOf(req.page);
    const url = page <= 1 ? SITE + '/' : SITE + '/?page=' + page;
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const items = parseList(doc);
    if (page <= 1 && !items.length) throw Park.error('PARSE', 'KBJ 列表没有解析到卡片');
    return { items, page, hasNext: page < parseMaxPage(doc) };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    // 站内搜索是 JS 跳转 /search/<关键词>（搜索按钮行为）。
    const r = this.http.ensureOk(await this.http.get(SITE + '/search/' + encodeURIComponent(keyword), {
      params: page > 1 ? { page } : {},
    }));
    const doc = Park.html.parse(r.body);
    const items = parseList(doc);
    return { items, page, hasNext: page < parseMaxPage(doc) };
  },
  async detail(id) {
    const pid = validId(id);
    const url = SITE + '/posts/' + pid;
    const r = this.http.ensureOk(await this.http.get(url));
    const d = parseDetail(Park.html.parse(r.body));
    if (!d.title) throw Park.error('NOT_FOUND', '视频不存在');
    return {
      id: pid, title: d.title, cover: '', url,
      authors: authorOf(d.title) ? [authorOf(d.title)] : [],
      chapters: null, singleChapterId: '_',
    };
  },
  // 本站不暴露视频直链（只有 abyss / bysetayico 嵌页播放器），不虚构 videos()，
  // 播放走应用内受控网页。
  async webVideo(id) {
    const pid = validId(id);
    const r = this.http.ensureOk(await this.http.get(SITE + '/posts/' + pid));
    const d = parseDetail(Park.html.parse(r.body));
    if (!d.embed) throw Park.error('UNSUPPORTED', '此视频没有可用的播放器嵌页');
    const host = new URL(d.embed).hostname;
    return {
      url: d.embed,
      navigationDomains: ['abyssplayer.com', 'bysetayico.com'],
      frameDomains: [host, 'iamcdn.net'],
    };
  },
});
})();
