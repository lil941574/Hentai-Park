(function () {
'use strict';
const SITE = 'https://bad.news';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
// 列表页：卡片本身没有 <img>（纯文字链接），封面在同页
// <video class="my-videos" data-id="<tid>" poster="…"> 里，poster 全是
// pbs.twimg.com 的 amplify_video_thumb 图；卡片里的 <img> 是发帖人头像，不能当封面。
const parseList = (doc) => {
  const posters = new Map();
  for (const v of doc.querySelectorAll('video[data-id][poster]')) {
    const tid = v.getAttribute('data-id');
    const poster = v.getAttribute('poster') || '';
    if (tid && poster && !posters.has(tid)) posters.set(tid, poster);
  }
  const out = [], seen = new Set();
  for (const a of doc.querySelectorAll('a[href]')) {
    const href = absUrl(a.getAttribute('href') || '');
    const m = /^https:\/\/bad\.news\/t\/(\d+)/.exec(href);
    if (!m || seen.has(m[1])) continue;
    const title = clean(Park.html.text(a));
    if (!title) continue;
    seen.add(m[1]);
    let cover = posters.get(m[1]) || '';
    if (!cover) {
      const img = a.querySelector('img');
      const src = img && (img.getAttribute('src') || img.getAttribute('data-src') || '');
      if (src && src.indexOf('pbs.twimg.com') >= 0) cover = absUrl(src);
    }
    out.push({ id: m[1], title, cover, url: SITE + '/t/' + m[1] });
  }
  return out;
};
const parseMaxPage = (doc) => {
  let max = 1;
  for (const a of doc.querySelectorAll('a[href*="/page-"]')) {
    const m = /\/page-(\d+)/.exec(a.getAttribute('href') || '');
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max;
};
// 详情页：主帖的 <video data-id=<tid>> 自带 data-source（直链）+
// data-poster；页里另有 20+ 个侧栏/推荐视频，绝不能全页乱取。
const extractMainVideo = (doc, html, tid) => {
  const main = doc.querySelector('video[data-id="' + tid + '"]');
  let url = '', cover = '';
  if (main) {
    url = main.getAttribute('data-source') || main.getAttribute('src') || '';
    cover = main.getAttribute('data-poster') || main.getAttribute('poster') || '';
  }
  if (!url) {
    // 回退：只取 URL 里含本帖 tid 的同帖候选（m3u8 优先），不取侧栏视频。
    const cands = [];
    const re = /https:\/\/video\.twimg\.com\/[^"'\\\s]+\.(?:m3u8|mp4)[^"'\\\s]*/g;
    let m;
    while ((m = re.exec(html || '')) !== null) {
      if (tid && m[0].indexOf(tid) >= 0 && !cands.includes(m[0])) cands.push(m[0]);
    }
    cands.sort((a, b) => (b.indexOf('.m3u8') >= 0 ? 1 : 0) - (a.indexOf('.m3u8') >= 0 ? 1 : 0));
    url = cands[0] || '';
    if (url && !cover) {
      for (const im of doc.querySelectorAll('img')) {
        const src = im.getAttribute('src') || '';
        if (src.indexOf('pbs.twimg.com') >= 0) { cover = src; break; }
      }
    }
  }
  return { url, cover };
};
Park.register({
  i18n: {
    'zh-Hant': { 'X 视频聚合，支持最新、搜索与站内播放': 'X 影片聚合，支援最新、搜尋與站內播放' },
    ja: { 'X 视频聚合，支持最新、搜索与站内播放': 'X動画アグリゲーター。最新・検索・アプリ内再生に対応' },
    ko: { 'X 视频聚合，支持最新、搜索与站内播放': 'X 동영상 모음, 최신·검색·앱 내 재생 지원' },
    en: { 'X 视频聚合，支持最新、搜索与站内播放': 'X video aggregation with latest, search and in-app playback' },
    es: { 'X 视频聚合，支持最新、搜索与站内播放': 'Agregador de vídeos de X con novedades, búsqueda y reproducción en la app' },
    ru: { 'X 视频聚合，支持最新、搜索与站内播放': 'Агрегатор видео X: новинки, поиск и воспроизведение в приложении' },
    ar: { 'X 视频聚合，支持最新、搜索与站内播放': 'تجميع فيديوهات X مع الأحدث والبحث والتشغيل داخل التطبيق' },
  },
  key: 'badnews', name: 'Bad.news', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'video', category: 'adult', color: '#1D9BF0',
  homepage: SITE + '/', description: 'X 视频聚合，支持最新、搜索与站内播放',
  domains: ['bad.news'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['bad\\.news/t/(\\d+)'],
  idPattern: '^\\d+$',
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 Bad.news 列表');
    const page = pageOf(req.page);
    const url = page <= 1 ? SITE + '/' : SITE + '/page-' + page;
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    const items = parseList(doc);
    if (page <= 1 && !items.length) throw Park.error('PARSE', 'Bad.news 列表没有解析到卡片');
    return { items, page, hasNext: page < parseMaxPage(doc) };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    // 站内搜索是 GET /search?q=<词>&type=porn（搜索表单原样提交）。
    const r = this.http.ensureOk(await this.http.get(SITE + '/search', {
      params: { q: keyword, type: 'porn', page },
    }));
    const doc = Park.html.parse(r.body);
    const items = parseList(doc);
    return { items, page, hasNext: page < parseMaxPage(doc) };
  },
  async detail(id) {
    const tid = String(id || '').trim();
    if (!/^\d+$/.test(tid)) throw Park.error('NOT_FOUND', '视频编号无效');
    const url = SITE + '/t/' + tid;
    const r = this.http.ensureOk(await this.http.get(url));
    const doc = Park.html.parse(r.body);
    let title = clean((Park.html.text(doc.querySelector('title')) || '').split('|')[0]);
    if (!title || /^(watch video|bad\.?news)$/i.test(title)) title = '视频 ' + tid;
    const main = extractMainVideo(doc, r.body, tid);
    return {
      id: tid, title, cover: main.cover || '', url,
      chapters: null, singleChapterId: '_',
    };
  },
  async videos(id) {
    const tid = String(id || '').trim();
    if (!/^\d+$/.test(tid)) throw Park.error('NOT_FOUND', '视频编号无效');
    const r = this.http.ensureOk(await this.http.get(SITE + '/t/' + tid));
    const main = extractMainVideo(Park.html.parse(r.body), r.body, tid);
    if (!main.url) throw Park.error('UNSUPPORTED', '此视频没有可用的直链');
    const isHls = /\.m3u8/i.test(main.url.split('?')[0]);
    return [{ url: main.url, format: isHls ? 'hls' : 'mp4', label: '原画', quality: 0,
      preferred: true, headers: { Referer: SITE + '/t/' + tid } }];
  },
});
})();
