(function () {
'use strict';
// CosXive（https://cosxive.net）：X Cosplay 帖子聚合，视频与图集混合。
// 实测 2026-12-13（VM 出口）：GET /api/adult/cosplayers 返回 JSON
// （schemaVersion 1，groups[].posts[]，按 score 倒序；每帖含 media[]，
// mediaType image/video，sourceUrl 为 pbs.twimg.com 原图或 video.twimg.com
// 直链 MP4，thumbnailUrl 为封面；canonicalUrl 为 x.com 帖子地址）。
// 周期固定 7 天，接口无分页参数，插件在本地按 24 条分页；接口不提供
// 正文与站内搜索，搜索只按 Coser 用户名/显示名在已拉取的帖子里过滤。
const SITE = 'https://cosxive.net';
const API = SITE + '/api/adult/cosplayers';
const PAGE_SIZE = 24;
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const tweetIdOf = (url) => {
  const clean = String(url || '').split('?')[0].split('#')[0].replace(/\/+$/, '');
  const tail = clean.split('/').pop();
  return /^\d{10,25}$/.test(tail || '') ? tail : '';
};
const titleOf = (p) => {
  const user = p.cosplayerUsername || '';
  const date = String(p.providerPublishedAt || p.discoveredAt || '').slice(0, 10);
  const base = user ? '@' + user : 'CosXive';
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? base + ' · ' + date : base;
};
const itemOf = (p) => {
  if (!p || typeof p !== 'object') return null;
  const media = Array.isArray(p.media) ? p.media.filter((m) => m && typeof m === 'object') : [];
  if (!media.length) return null;
  const id = tweetIdOf(p.canonicalUrl);
  if (!id) return null;
  const m0 = media[0];
  const isVideo = (Array.isArray(p.mediaTypes) && p.mediaTypes.includes('video'))
    || m0.mediaType === 'video';
  let videoUrl = '';
  if (isVideo) {
    for (const m of media) {
      if (m.mediaType === 'video' && m.sourceUrl) { videoUrl = m.sourceUrl; break; }
    }
    if (!videoUrl) videoUrl = m0.sourceUrl || '';
  }
  return {
    id, title: titleOf(p),
    cover: absUrl(m0.thumbnailUrl || m0.sourceUrl || ''),
    authors: p.cosplayerDisplayName ? [String(p.cosplayerDisplayName)] : [],
    url: p.canonicalUrl || '',
    mediaKind: isVideo && media.every((m) => m.mediaType === 'video') ? 'video'
      : (isVideo ? 'mixed' : 'image'),
    likes: Number(p.likeCount) || undefined,
  };
};
Park.register({
  i18n: {
    'zh-Hant': { 'X Cosplay 帖子聚合，支持热门、按 Coser 搜索与视频直链播放': 'X Cosplay 帖子聚合，支援熱門、按 Coser 搜尋與影片直鏈播放' },
    ja: { 'X Cosplay 帖子聚合，支持热门、按 Coser 搜索与视频直链播放': 'X コスプレ投稿の集約。人気・Coser 検索・動画直リンク再生に対応' },
    ko: { 'X Cosplay 帖子聚合，支持热门、按 Coser 搜索与视频直链播放': 'X 코스프레 게시물 집계, 인기·Coser 검색·동영상 직링크 재생 지원' },
    en: { 'X Cosplay 帖子聚合，支持热门、按 Coser 搜索与视频直链播放': 'Aggregated X cosplay posts with trending, search by cosplayer and direct video playback' },
    es: { 'X Cosplay 帖子聚合，支持热门、按 Coser 搜索与视频直链播放': 'Publicaciones cosplay de X agregadas, con tendencias, búsqueda por cosplayer y reproducción directa de vídeo' },
    ru: { 'X Cosplay 帖子聚合，支持热门、按 Coser 搜索与视频直链播放': 'Агрегированные косплей-посты X: популярное, поиск по косплееру и прямое воспроизведение видео' },
    ar: { 'X Cosplay 帖子聚合，支持热门、按 Coser 搜索与视频直链播放': 'منشورات كوسبلاي مجمّعة من X مع الرائج والبحث حسب الكوسبلاير وتشغيل الفيديو المباشر' },
  },
  key: 'cosxive', name: 'CosXive', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'video', category: 'adult', color: '#1DA1F2',
  homepage: SITE + '/', description: 'X Cosplay 帖子聚合，支持热门、按 Coser 搜索与视频直链播放',
  domains: ['cosxive.net'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'trending', feeds: [{ key: 'trending', label: '热门' }],
  linkPatterns: ['cosxive\\.net/(?:post|status)/(\\d+)', 'x\\.com/[^/]+/status/(\\d+)'],
  idPattern: '^\\d{10,25}$',
  async posts() {
    const data = await this.http.json(API);
    if (!data || !Array.isArray(data.groups)) throw Park.error('PARSE', 'CosXive 接口返回无效数据');
    const posts = [];
    for (const g of data.groups) {
      if (g && Array.isArray(g.posts)) posts.push(...g.posts);
    }
    posts.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
    return posts;
  },
  async feed(key, req) {
    if (key !== 'trending') throw Park.error('CONFIG', '未知 CosXive 列表');
    const page = pageOf(req.page);
    const posts = await this.posts();
    const chunk = posts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const items = chunk.map(itemOf).filter(Boolean);
    if (page <= 1 && !items.length) throw Park.error('PARSE', 'CosXive 列表没有解析到帖子');
    return { items, page, hasNext: page * PAGE_SIZE < posts.length };
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim().toLowerCase();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = pageOf(req.page);
    const posts = await this.posts();
    const matched = posts.filter((p) => {
      const hay = String(p.cosplayerUsername || '') + ' ' + String(p.cosplayerDisplayName || '')
        + ' ' + String(p.providerPublishedAt || '').slice(0, 10) + ' ' + String(p.discoveredAt || '').slice(0, 10);
      return hay.toLowerCase().includes(keyword);
    });
    const chunk = matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    return { items: chunk.map(itemOf).filter(Boolean), page, hasNext: page * PAGE_SIZE < matched.length };
  },
  async post(value) {
    const id = String(value || '').trim();
    if (!/^\d{10,25}$/.test(id)) throw Park.error('NOT_FOUND', '帖子编号无效');
    const posts = await this.posts();
    const p = posts.find((x) => tweetIdOf(x.canonicalUrl) === id);
    if (!p) throw Park.error('NOT_FOUND', '帖子不在最近 7 天榜单内');
    return p;
  },
  async detail(value) {
    const p = await this.post(value);
    const media = Array.isArray(p.media) ? p.media.filter((m) => m && typeof m === 'object') : [];
    const images = [], videos = [];
    for (const m of media) {
      if (m.mediaType === 'video') { if (m.sourceUrl && !videos.includes(m.sourceUrl)) videos.push(m.sourceUrl); }
      else if (m.sourceUrl) images.push({ thumb: m.thumbnailUrl || m.sourceUrl, full: m.sourceUrl });
    }
    const base = itemOf(p) || { id: String(value), title: titleOf(p), cover: '', url: '' };
    return {
      id: base.id, title: base.title, cover: base.cover, url: base.url,
      authors: base.authors, likes: base.likes, mediaKind: base.mediaKind,
      pages: images.length || undefined,
      chapters: images.length ? [{ id: '_', title: '图集', count: images.length }] : null,
      description: videos.length ? ('含 ' + videos.length + ' 个视频') : '',
    };
  },
  async chapter(value) {
    const p = await this.post(value);
    const media = Array.isArray(p.media) ? p.media.filter((m) => m && typeof m === 'object') : [];
    const pages = media.filter((m) => m.mediaType !== 'video' && m.sourceUrl)
      .map((m) => ({ url: m.sourceUrl }));
    if (!pages.length) throw Park.error('NOT_FOUND', '该帖子没有图片');
    return { pages };
  },
  async videos(value) {
    const p = await this.post(value);
    const media = Array.isArray(p.media) ? p.media.filter((m) => m && typeof m === 'object') : [];
    const urls = [];
    for (const m of media) {
      if (m.mediaType === 'video' && m.sourceUrl && !urls.includes(m.sourceUrl)) urls.push(m.sourceUrl);
    }
    if (!urls.length) throw Park.error('NOT_FOUND', '该帖子没有视频');
    return urls.map((u, i) => ({ url: u, format: 'mp4', label: '视频 ' + (i + 1), preferred: i === 0, headers: { Referer: SITE + '/' } }));
  },
});
})();
