(function () {
'use strict';
// 小黄鸟（https://xiaohuangniao.me）：X 热门视频聚合，Next.js 站。
// 实测 2026-12-13（VM 出口）：站内 JSON 接口
// GET /api/requestdb?type=hot-tweets&limit=50 返回 {success, data:[...]}，
// 每条含 tweetId、text、author.userName、tweetCreatedAt、extendedEntities.media[]，
// 视频在 media[].video_info.variants[] 里取 content_type 为 video/mp4 的
// 最高分辨率直链（video.twimg.com），封面为 media_url_https（pbs.twimg.com）。
// 接口无分页参数（服务端单次最多 20 条），第 2 页起无内容；接口不提供
// 站内搜索，搜索只在当次热门列表里按文本/作者过滤。
const SITE = 'https://xiaohuangniao.me';
const API = SITE + '/api/requestdb?type=hot-tweets&limit=50';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const bestMp4 = (variants) => {
  const mp4s = (Array.isArray(variants) ? variants : []).filter((v) => v && v.content_type === 'video/mp4' && v.url);
  if (!mp4s.length) return '';
  const res = (u) => { const m = /\/(\d+)x(\d+)\//.exec(String(u)); return m ? Number(m[1]) * Number(m[2]) : 0; };
  return mp4s.sort((a, b) => res(b.url) - res(a.url))[0].url;
};
const durOf = (ms) => {
  const s = Math.floor(Number(ms || 0) / 1000);
  if (!s) return undefined;
  if (s >= 3600) return Math.floor(s / 3600) + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
const itemOf = (it) => {
  if (!it || typeof it !== 'object') return null;
  const tid = String(it.tweetId || '');
  const author = it.author && typeof it.author === 'object' ? String(it.author.userName || '') : '';
  const text = String(it.text || '').trim();
  const title = text.split('\n')[0].trim() || (author ? '@' + author : '视频 ' + (tid || ''));
  const ext = it.extendedEntities && typeof it.extendedEntities === 'object' ? it.extendedEntities : {};
  const media = Array.isArray(ext.media) ? ext.media : [];
  for (const m of media) {
    if (!m || typeof m !== 'object') continue;
    const vi = m.video_info && typeof m.video_info === 'object' ? m.video_info : {};
    const videoUrl = bestMp4(vi.variants);
    if (!videoUrl) continue;
    return {
      id: tid, title: title.slice(0, 120), cover: String(m.media_url_https || ''),
      authors: author ? [author] : [], url: tid ? SITE + '/#tweet-' + tid : '',
      duration: durOf(vi.duration_millis),
      uploaded: it.tweetCreatedAt ? String(it.tweetCreatedAt).slice(0, 10) : undefined,
      mediaKind: 'video', _videoUrl: videoUrl,
    };
  }
  return null;
};
Park.register({
  i18n: {
    'zh-Hant': { 'X 热门视频聚合，支持热门榜单、按文本搜索与 MP4 直链播放': 'X 熱門影片聚合，支援熱門榜單、按文字搜尋與 MP4 直鏈播放' },
    ja: { 'X 热门视频聚合，支持热门榜单、按文本搜索与 MP4 直链播放': 'X 人気動画の集約。人気ランキング・テキスト検索・MP4 直リンク再生に対応' },
    ko: { 'X 热门视频聚合，支持热门榜单、按文本搜索与 MP4 直链播放': 'X 인기 동영상 집계, 인기 순위·텍스트 검색·MP4 직링크 재생 지원' },
    en: { 'X 热门视频聚合，支持热门榜单、按文本搜索与 MP4 直链播放': 'Aggregated trending X videos with a hot list, text search and direct MP4 playback' },
    es: { 'X 热门视频聚合，支持热门榜单、按文本搜索与 MP4 直链播放': 'Vídeos populares de X agregados, con lista de tendencias, búsqueda por texto y reproducción MP4 directa' },
    ru: { 'X 热门视频聚合，支持热门榜单、按文本搜索与 MP4 直链播放': 'Агрегированные популярные видео X: горячий список, поиск по тексту и прямое воспроизведение MP4' },
    ar: { 'X 热门视频聚合，支持热门榜单、按文本搜索与 MP4 直链播放': 'فيديوهات X الرائجة المجمّعة مع قائمة رائجة وبحث نصي وتشغيل MP4 مباشر' },
  },
  key: 'xiaohuangniao', name: '小黄鸟', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'video', category: 'adult', color: '#F5C518',
  homepage: SITE + '/', description: 'X 热门视频聚合，支持热门榜单、按文本搜索与 MP4 直链播放',
  domains: ['xiaohuangniao.me'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'hot', feeds: [{ key: 'hot', label: '热门' }],
  linkPatterns: ['xiaohuangniao\\.me/#tweet-(\\d+)'],
  idPattern: '^\\d{10,25}$',
  async tweets() {
    const data = await this.http.json(API);
    if (!data || !Array.isArray(data.data)) throw Park.error('PARSE', '小黄鸟接口返回无效数据');
    return data.data;
  },
  async feed(key, req) {
    if (key !== 'hot') throw Park.error('CONFIG', '未知小黄鸟列表');
    const page = pageOf(req.page);
    if (page > 1) return { items: [], page, hasNext: false };
    const items = (await this.tweets()).map(itemOf).filter(Boolean);
    if (!items.length) throw Park.error('PARSE', '小黄鸟热门列表没有解析到视频');
    return { items, page, hasNext: false };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim().toLowerCase();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    if (page > 1) return { items: [], page, hasNext: false };
    const matched = (await this.tweets()).filter((it) => {
      const hay = String(it.text || '') + ' ' + String(it.author && it.author.userName || '');
      return hay.toLowerCase().includes(keyword);
    }).map(itemOf).filter(Boolean);
    return { items: matched, page, hasNext: false };
  },
  async tweet(value) {
    const id = String(value || '').trim();
    if (!/^\d{10,25}$/.test(id)) throw Park.error('NOT_FOUND', '视频编号无效');
    const tweets = await this.tweets();
    const it = tweets.find((x) => String(x.tweetId || '') === id);
    if (!it) throw Park.error('NOT_FOUND', '视频不在当前热门列表内');
    const item = itemOf(it);
    if (!item) throw Park.error('NOT_FOUND', '该推文没有视频');
    return item;
  },
  async detail(value) {
    const it = await this.tweet(value);
    return {
      id: it.id, title: it.title, cover: it.cover, url: it.url,
      authors: it.authors, duration: it.duration, uploaded: it.uploaded,
      mediaKind: 'video', chapters: null, singleChapterId: '_',
    };
  },
  async videos(value) {
    const it = await this.tweet(value);
    return [{ url: it._videoUrl, format: 'mp4', label: '原画', preferred: true, headers: { Referer: SITE + '/' } }];
  },
});
})();
