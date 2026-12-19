/* Twixive：X 视频榜单站。榜单页直接嵌有推文视频直链（video.twimg.com MP4）与缩略图；
   详情与播放复用榜单卡片数据（按推文 ID 在三个榜单中查找）。本站无搜索入口，不声明 search。 */
Park.register({
  i18n: {
    "zh-Hant": {"X 视频榜单，直链为 X 视频 MP4": "X 影片榜單，直鏈為 X 影片 MP4", "24小时榜": "24 小時榜", "3天榜": "3 天榜", "7天榜": "7 天榜", "影片不存在": "影片不存在", "视频列表没有解析到数据": "影片列表沒有解析到資料", "暂无可播地址": "暫無可播位址", "原画": "原畫"},
    "ja": {"X 视频榜单，直链为 X 视频 MP4": "X動画ランキング。直リンクはX動画のMP4", "24小时榜": "24時間ランキング", "3天榜": "3日ランキング", "7天榜": "7日ランキング", "影片不存在": "動画が見つかりません", "视频列表没有解析到数据": "動画リストを解析できませんでした", "暂无可播地址": "再生可能なアドレスがありません", "原画": "オリジナル画質"},
    "ko": {"X 视频榜单，直链为 X 视频 MP4": "X 동영상 랭킹. 직접 링크는 X 동영상 MP4", "24小时榜": "24시간 랭킹", "3天榜": "3일 랭킹", "7天榜": "7일 랭킹", "影片不存在": "동영상을 찾을 수 없습니다", "视频列表没有解析到数据": "동영상 목록을 파싱하지 못했습니다", "暂无可播地址": "재생 가능한 주소가 없습니다", "原画": "원본 화질"},
    "en": {"X 视频榜单，直链为 X 视频 MP4": "X video rankings. Direct links are X video MP4s", "24小时榜": "24h ranking", "3天榜": "3-day ranking", "7天榜": "7-day ranking", "影片不存在": "Video not found", "视频列表没有解析到数据": "Could not parse the video list", "暂无可播地址": "No playable address", "原画": "Original"},
    "es": {"X 视频榜单，直链为 X 视频 MP4": "Ranking de videos de X. Los enlaces directos son MP4 de videos de X", "24小时榜": "Ranking 24 h", "3天榜": "Ranking 3 días", "7天榜": "Ranking 7 días", "影片不存在": "Video no encontrado", "视频列表没有解析到数据": "No se pudo analizar la lista de videos", "暂无可播地址": "Sin dirección reproducible", "原画": "Original"},
    "ru": {"X 视频榜单，直链为 X 视频 MP4": "Рейтинг видео X. Прямые ссылки — MP4 видео X", "24小时榜": "Рейтинг за 24 ч", "3天榜": "Рейтинг за 3 дня", "7天榜": "Рейтинг за 7 дней", "影片不存在": "Видео не найдено", "视频列表没有解析到数据": "Не удалось разобрать список видео", "暂无可播地址": "Нет доступного адреса", "原画": "Оригинал"},
    "ar": {"X 视频榜单，直链为 X 视频 MP4": "تصنيف فيديوهات X. الروابط المباشرة هي MP4 لفيديو X", "24小时榜": "تصنيف 24 ساعة", "3天榜": "تصنيف 3 أيام", "7天榜": "تصنيف 7 أيام", "影片不存在": "الفيديو غير موجود", "视频列表没有解析到数据": "تعذّر تحليل قائمة الفيديو", "暂无可播地址": "لا يوجد عنوان قابل للتشغيل", "原画": "الجودة الأصلية"},
  },
  key: 'twixive',
  name: 'Twixive',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  type: 'video',
  category: 'adult',
  color: '#0EA5E9',
  description: 'X 视频榜单，直链为 X 视频 MP4',
  homepage: 'https://twixive.net',
  domains: ['twixive.net'],
  imageHeaders: { Referer: 'https://twixive.net/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: 'https://twixive.net' },
  idPattern: '^\\d+$',
  defaultFeed: 'day',
  feeds: [
    { key: 'day', label: '24小时榜' },
    { key: '3days', label: '3天榜' },
    { key: '7days', label: '7天榜' },
  ],
  BASE: 'https://twixive.net',
  PERIODS: { day: '24h', '3days': '3days', '7days': '7days' },

  resolution(url) {
    const m = /\/(\d+)x(\d+)\//.exec(url || '');
    return m ? Number(m[1]) * Number(m[2]) : 0;
  },

  /* 榜单页内嵌的 video.twimg.com 直链按推文 ID 取最大分辨率。 */
  pageVideos(html) {
    const out = {};
    const re = /https:\/\/video\.twimg\.com\/(amplify_video|ext_tw_video)\/(\d+)\/(pu\/)?vid\/(avc1|hevc)\/(\d+)x(\d+)\/([^"'\\\s]+)/g;
    for (const m of html.matchAll(re)) {
      const tid = m[2];
      const cand = 'https://video.twimg.com/' + m[1] + '/' + tid + '/' + (m[3] || '') + 'vid/' + m[4] + '/' + m[5] + 'x' + m[6] + '/' + m[7];
      if (!out[tid] || this.resolution(cand) > this.resolution(out[tid])) out[tid] = cand;
    }
    return out;
  },

  cards(html) {
    const doc = Park.html.parse(html);
    const videos = this.pageVideos(html);
    const out = [], seen = new Set();
    for (const card of doc.querySelectorAll('div.ranking-thumbnail-card')) {
      const tid = card.getAttribute('data-video-card-id') || card.getAttribute('data-list-card-id') || '';
      if (!/^\d+$/.test(tid) || seen.has(tid)) continue;
      const img = card.querySelector('img');
      if (!img) continue;
      const thumb = img.getAttribute('src') || img.getAttribute('data-src') || '';
      const text = Park.html.text(card).replace(/\s+/g, ' ').trim();
      const authorM = /@\s*([A-Za-z0-9_]+)/.exec(text);
      const author = text.split('@')[0].replace(/^#\s*\d+\s*/, '').trim();
      let body = '';
      if (authorM) body = text.slice(text.indexOf(authorM[0]) + authorM[0].length).trim();
      else body = text.replace(/^#\s*\d+\s*/, '').trim();
      const title = body || (authorM ? '@' + authorM[1] : (author || tid));
      if (!title) continue;
      seen.add(tid);
      out.push({
        id: tid, title,
        authors: author ? [author] : [],
        cover: thumb,
        url: 'https://x.com/i/status/' + tid,
        videoUrl: videos[tid] || '',
        mediaKind: 'video', chapters: null,
      });
    }
    return out;
  },

  async fetchRanking(key) {
    const period = this.PERIODS[key];
    if (!period) throw Park.error('CONFIG', '未知视频列表');
    const r = await this.http.get(this.BASE + '/ranking/' + period, { headers: { Referer: this.BASE + '/' } });
    if (r.status === 404) throw Park.error('NOT_FOUND', '影片不存在');
    if (!r.ok) throw Park.error('HTTP', '站点返回 HTTP {status}', { params: { status: r.status }, status: r.status });
    return r.body;
  },

  async feed(key, req = {}) {
    const html = await this.fetchRanking(key);
    const items = this.cards(html);
    if (!items.length) throw Park.error('PARSE', '视频列表没有解析到数据');
    return { items, page: 1, hasNext: false };
  },

  validId(id) {
    const v = String(id || '').trim();
    if (!/^\d+$/.test(v)) throw Park.error('NOT_FOUND', '影片不存在');
    return v;
  },

  async findCard(id) {
    for (const key of ['day', '3days', '7days']) {
      const items = this.cards(await this.fetchRanking(key));
      const found = items.find((it) => it.id === id);
      if (found) return found;
    }
    return null;
  },

  async detail(id) {
    const tid = this.validId(id);
    const card = await this.findCard(tid);
    if (!card) throw Park.error('NOT_FOUND', '影片不存在');
    const { videoUrl, ...rest } = card;
    return { ...rest, chapters: null, singleChapterId: '_', mediaKind: 'video' };
  },

  async videos(id) {
    const tid = this.validId(id);
    const card = await this.findCard(tid);
    if (!card || !card.videoUrl) throw Park.error('UNSUPPORTED', '暂无可播地址');
    return [{ url: card.videoUrl, label: '原画', preferred: true }];
  },
});
