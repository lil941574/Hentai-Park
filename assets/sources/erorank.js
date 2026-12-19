(function () {
'use strict';
// X 视频榜（https://twitter-ero-video-ranking.com）：X 热门色情视频排行榜。
// 已知真实结构（合并版实测结论）：榜单页 /zh-CN 为服务端渲染的 HTML，
// 卡片含 pbs.twimg.com 缩略图、时长文本与详情链接；无公开榜单 API，
// 站内无搜索接口，故不声明 search；详情页 HTML 内含 video.twimg.com 的
// .m3u8/.mp4 直链。榜单为单页列表，无分页。
// 注意：2026-12-13 VM 出口实测榜单页返回 Cloudflare 403
// （Attention Required），本插件依赖框架 network.mode auto 的浏览器回退，
// 在 VM 出口下未验证通过，须在真机/住宅出口复测。
const SITE = 'https://twitter-ero-video-ranking.com';
const BASE = SITE + '/zh-CN';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const parseCards = (doc) => {
  const out = [], seen = new Set();
  for (const img of doc.querySelectorAll('img[src*="pbs.twimg.com"]')) {
    let el = img;
    let card = null;
    while (el) {
      const text = Park.html.text(el).replace(/\s+/g, ' ').trim();
      const link = el.querySelector ? el.querySelector('a[href]') : null;
      if (link && /\d{1,2}:\d{2}(:\d{2})?/.test(text)) { card = el; break; }
      el = el.parentElement;
    }
    if (!card) continue;
    const link = card.querySelector('a[href]');
    const href = absUrl(link && link.getAttribute('href'));
    if (!href || seen.has(href)) continue;
    seen.add(href);
    const text = Park.html.text(card).replace(/\s+/g, ' ').trim();
    const h = card.querySelector('h1, h2, h3, h4') || card.querySelector('a[class*="title" i]');
    let title = h ? Park.html.text(h).trim() : '';
    if (!title) {
      for (const seg of text.split(/\d{1,2}:\d{2}(?::\d{2})?/)) {
        const cand = seg.trim();
        if (cand && !/^\d+$/.test(cand) && cand.length >= 2) { title = cand; break; }
      }
    }
    if (!title) title = href;
    const dnode = card.querySelector('[class*="duration" i], [class*="time" i]');
    const dm = dnode ? /(\d{1,2}:\d{2}(?::\d{2})?)/.exec(Park.html.text(dnode)) : null;
    const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
    out.push({
      id: encodeURIComponent(href), title: title.slice(0, 120),
      cover: absUrl(src), url: href, duration: dm ? dm[1] : undefined,
      mediaKind: 'video',
    });
    if (out.length >= 40) break;
  }
  return out;
};
Park.register({
  i18n: {
    'zh-Hant': { 'X 热门视频排行榜，支持榜单浏览与直链播放': 'X 熱門影片排行榜，支援榜單瀏覽與直鏈播放' },
    ja: { 'X 热门视频排行榜，支持榜单浏览与直链播放': 'X 人気動画ランキング。ランキング閲覧・直リンク再生に対応' },
    ko: { 'X 热门视频排行榜，支持榜单浏览与直链播放': 'X 인기 동영상 순위, 순위 보기·직링크 재생 지원' },
    en: { 'X 热门视频排行榜，支持榜单浏览与直链播放': 'Trending X video ranking with list browsing and direct playback' },
    es: { 'X 热门视频排行榜，支持榜单浏览与直链播放': 'Ranking de vídeos populares de X, con lista y reproducción directa' },
    ru: { 'X 热门视频排行榜，支持榜单浏览与直链播放': 'Рейтинг популярных видео X: просмотр списка и прямое воспроизведение' },
    ar: { 'X 热门视频排行榜，支持榜单浏览与直链播放': 'ترتيب فيديوهات X الرائجة مع تصفح القائمة والتشغيل المباشر' },
  },
  key: 'erorank', name: 'X 视频榜', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'video', category: 'adult', color: '#E0245E',
  homepage: BASE, description: 'X 热门视频排行榜，支持榜单浏览与直链播放',
  domains: ['twitter-ero-video-ranking.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'ranking', feeds: [{ key: 'ranking', label: '排行榜' }],
  idPattern: '^https?%3A%2F%2F.+',
  async feed(key, req) {
    if (key !== 'ranking') throw Park.error('CONFIG', '未知 X 视频榜列表');
    const page = pageOf(req.page);
    if (page > 1) return { items: [], page, hasNext: false };
    const r = this.http.ensureOk(await this.http.get(BASE));
    const items = parseCards(Park.html.parse(r.body));
    if (!items.length) throw Park.error('PARSE', 'X 视频榜没有解析到卡片');
    return { items, page, hasNext: false };
  },
  async entry(value) {
    const url = decodeURIComponent(String(value || ''));
    if (!/^https:\/\/twitter-ero-video-ranking\.com\//.test(url)) throw Park.error('NOT_FOUND', '榜单条目无效');
    const r = this.http.ensureOk(await this.http.get(url));
    const html = r.body || '';
    const doc = Park.html.parse(html);
    const t = Park.html.text(doc.querySelector('title')) || '';
    const title = t.split('|')[0].trim();
    const m3u8 = html.match(/https:\/\/video\.twimg\.com\/[^"'\\\s]+\.m3u8[^"'\\\s]*/g) || [];
    const mp4s = html.match(/https:\/\/video\.twimg\.com\/[^"'\\\s]+\.mp4[^"'\\\s]*/g) || [];
    const videos = [...m3u8, ...mp4s.filter((u) => !m3u8.includes(u))];
    let thumb = '';
    for (const im of doc.querySelectorAll('img')) {
      const src = im.getAttribute('src') || '';
      if (src.includes('pbs.twimg.com')) { thumb = absUrl(src); break; }
    }
    return { url, title: title || url, thumb, videos };
  },
  async detail(value) {
    const e = await this.entry(value);
    return {
      id: String(value), title: e.title, cover: e.thumb, url: e.url,
      mediaKind: 'video', chapters: null, singleChapterId: '_',
      description: e.videos.length ? '' : '该条目暂无直链视频',
    };
  },
  async videos(value) {
    const e = await this.entry(value);
    if (!e.videos.length) throw Park.error('UNSUPPORTED', '该条目没有直链视频');
    return e.videos.map((u, i) => ({
      url: u, format: /\.m3u8/i.test(u) ? 'hls' : 'mp4',
      label: i === 0 ? '原画' : '备用 ' + (i + 1), preferred: i === 0,
      headers: { Referer: SITE + '/' },
    }));
  },
});
})();
