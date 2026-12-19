/* SexBJCam：WordPress 主播视频站。列表走主播页；详情页先直扫视频直链与打包 JS，
   再跟随全部非广告 iframe（直链/打包/botlink 逐个提取）；Streamtape 嵌页挖不到直链时
   以 webVideo 回退到嵌页本身播放。streamtape.com 是本站播放器嵌页所在域。 */
Park.register({
  i18n: {
    "zh-Hant": {"韩国 BJ 主播视频，支持主播筛选与搜索": "韓國 BJ 主播影片，支援主播篩選與搜尋", "最新": "最新", "主播": "主播", "默认主播": "預設主播", "影片不存在": "影片不存在", "视频列表没有解析到数据": "影片列表沒有解析到資料", "暂无可播地址": "暫無可播位址", "原画": "原畫"},
    "ja": {"韩国 BJ 主播视频，支持主播筛选与搜索": "韓国のBJ配信者動画。配信者フィルターと検索に対応", "最新": "最新", "主播": "配信者", "默认主播": "既定の配信者", "影片不存在": "動画が見つかりません", "视频列表没有解析到数据": "動画リストを解析できませんでした", "暂无可播地址": "再生可能なアドレスがありません", "原画": "オリジナル画質"},
    "ko": {"韩国 BJ 主播视频，支持主播筛选与搜索": "한국 BJ 방송인 동영상. 방송인 필터 및 검색 지원", "最新": "최신", "主播": "방송인", "默认主播": "기본 방송인", "影片不存在": "동영상을 찾을 수 없습니다", "视频列表没有解析到数据": "동영상 목록을 파싱하지 못했습니다", "暂无可播地址": "재생 가능한 주소가 없습니다", "原画": "원본 화질"},
    "en": {"韩国 BJ 主播视频，支持主播筛选与搜索": "Korean BJ streamer videos with streamer filter and search", "最新": "Latest", "主播": "Streamer", "默认主播": "Default streamer", "影片不存在": "Video not found", "视频列表没有解析到数据": "Could not parse the video list", "暂无可播地址": "No playable address", "原画": "Original"},
    "es": {"韩国 BJ 主播视频，支持主播筛选与搜索": "Videos de streamers BJ coreanas con filtro por streamer y búsqueda", "最新": "Recientes", "主播": "Streamer", "默认主播": "Streamer predeterminado", "影片不存在": "Video no encontrado", "视频列表没有解析到数据": "No se pudo analizar la lista de videos", "暂无可播地址": "Sin dirección reproducible", "原画": "Original"},
    "ru": {"韩国 BJ 主播视频，支持主播筛选与搜索": "Видео корейских BJ-стримеров: фильтр по стримеру и поиск", "最新": "Новые", "主播": "Стример", "默认主播": "Стример по умолчанию", "影片不存在": "Видео не найдено", "视频列表没有解析到数据": "Не удалось разобрать список видео", "暂无可播地址": "Нет доступного адреса", "原画": "Оригинал"},
    "ar": {"韩国 BJ 主播视频，支持主播筛选与搜索": "فيديوهات مذيعي BJ الكوريين مع تصفية حسب المذيع والبحث", "最新": "الأحدث", "主播": "المذيع", "默认主播": "المذيع الافتراضي", "影片不存在": "الفيديو غير موجود", "视频列表没有解析到数据": "تعذّر تحليل قائمة الفيديو", "暂无可播地址": "لا يوجد عنوان قابل للتشغيل", "原画": "الجودة الأصلية"},
  },
  key: 'sexbjcam',
  name: 'SexBJCam',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  type: 'video',
  category: 'adult',
  color: '#BE185D',
  description: '韩国 BJ 主播视频，支持主播筛选与搜索',
  homepage: 'https://sexbjcam.com',
  domains: ['sexbjcam.com', 'streamtape.com'],
  imageHeaders: { Referer: 'https://sexbjcam.com/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: 'https://sexbjcam.com' },
  linkPatterns: ['sexbjcam\\.com/(\\d{4}/\\d{1,2}/\\d{1,2}/[^/]+)'],
  idPattern: '^\\d{4}/\\d{1,2}/\\d{1,2}/[^/]+$',
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新', options: [{ key: 'actor', label: '主播', type: 'select', default: '', dynamic: true, values: [] }] }],
  searchHint: '搜索主播或标题',
  BASE: 'https://sexbjcam.com',
  DEFAULT_ACTOR: 'nyangnyang1004',

  page(value) { return Math.max(1, Math.floor(Number(value) || 1)); },

  absUrl(href) {
    if (!href) return '';
    try {
      const u = new URL(href, this.BASE + '/');
      return u.protocol === 'https:' ? u.href : '';
    } catch (_) { return ''; }
  },

  stripTags(s) { return String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); },

  async getText(url) {
    const r = await this.http.get(url, { headers: { Referer: this.BASE + '/' } });
    if (r.status === 404) throw Park.error('NOT_FOUND', '影片不存在');
    if (!r.ok) throw Park.error('HTTP', '站点返回 HTTP {status}', { params: { status: r.status }, status: r.status });
    return r.body;
  },

  async actors() {
    if (this._actors && Date.now() - this._actors.time < 3600000) return this._actors.values;
    let values = [];
    try {
      const html = await this.getText(this.BASE + '/actor/');
      const names = [];
      for (const m of html.matchAll(/\/actor\/([A-Za-z0-9\-_%]+)\//g)) {
        let name = '';
        try { name = decodeURIComponent(m[1]); } catch (_) { name = m[1]; }
        if (name && !names.includes(name)) names.push(name);
      }
      values = names.slice(0, 100);
    } catch (_) { /* 目录失败时只剩默认主播 */ }
    this._actors = { time: Date.now(), values };
    return values;
  },

  async filterOptions(request) {
    if (request.filter !== 'actor') throw Park.error('CONFIG', '筛选参数无效');
    const actors = await this.actors();
    return [{ value: '', label: '默认主播' }, ...actors.map((a) => ({ value: a, label: a }))];
  },

  actorOf(req) {
    const actor = String(req?.options?.actor || '').trim();
    return actor || this.DEFAULT_ACTOR;
  },

  listUrl(actor, page) {
    const a = encodeURIComponent(actor);
    return page <= 1 ? this.BASE + '/actor/' + a + '/' : this.BASE + '/actor/' + a + '/page/' + page + '/';
  },

  cards(doc) {
    const out = [], seen = new Set();
    for (const a of doc.querySelectorAll('a[href]')) {
      const href = this.absUrl(a.getAttribute('href') || '');
      const m = /^https:\/\/sexbjcam\.com\/(\d{4}\/\d{1,2}\/\d{1,2}\/[^/]+)\/?$/.exec(href);
      if (!m || seen.has(m[1])) continue;
      const img = a.querySelector('img');
      if (!img) continue;
      const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
      if (!src.includes('wp-content/uploads')) continue;
      const slug = m[1].rsplit('/', 1)[1];
      const title = this.stripTags(img.getAttribute('alt') || img.getAttribute('title') || '') || slug.replace(/_/g, ' ');
      if (!title) continue;
      seen.add(m[1]);
      out.push({
        id: m[1], title, cover: this.absUrl(src), url: href,
        mediaKind: 'video', chapters: null,
      });
    }
    return out;
  },

  async feed(key, req = {}) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知视频列表');
    const page = this.page(req.page);
    const doc = Park.html.parse(await this.getText(this.listUrl(this.actorOf(req), page)));
    const items = this.cards(doc);
    if (!items.length && page === 1) throw Park.error('PARSE', '视频列表没有解析到数据');
    return { items, page, hasNext: items.length > 0 };
  },

  async search(req = {}) {
    const keyword = String(req.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = this.page(req.page);
    const doc = Park.html.parse(await this.getText(this.BASE + '/?s=' + encodeURIComponent(keyword) + (page > 1 ? '&paged=' + page : '')));
    const items = this.cards(doc);
    return { items, page, hasNext: items.length > 0 };
  },

  validId(id) {
    const v = String(id || '').trim().replace(/^\/+|\/+$/g, '');
    if (!/^\d{4}\/\d{1,2}\/\d{1,2}\/[^/]+$/.test(v)) throw Park.error('NOT_FOUND', '影片不存在');
    return v;
  },

  detailUrl(id) { return this.BASE + '/' + this.validId(id) + '/'; },

  /* Dean Edwards packer 解包：只做字典替换，不执行脚本。 */
  unpackPacked(html) {
    const out = [];
    const re = /eval\(function\(p,a,c,k,e,[dr]\)[\s\S]*?\}\(\s*'((?:\\.|[^'\\])*)'\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*'((?:\\.|[^'\\])*)'\.split\('\|'\)/g;
    for (const m of html.matchAll(re)) {
      const radix = Number(m[2]), count = Number(m[3]);
      if (radix < 2 || radix > 62 || count > 10000) continue;
      const words = m[4].replace(/\\'/g, "'").split('|');
      const encode = (n) => (n < radix ? (n > 35 ? String.fromCharCode(n + 29) : n.toString(36)) : encode(Math.floor(n / radix)) + encode(n % radix));
      const dict = new Map();
      for (let i = 0; i < count; i++) if (words[i]) dict.set(encode(i), words[i]);
      const payload = m[1].replace(/\\'/g, "'");
      out.push(payload.replace(/\b[0-9a-zA-Z]+\b/g, (w) => dict.get(w) || w));
    }
    return out;
  },

  /* Streamtape 嵌页 botlink 结构还原：lit1 + lit2.substring(N…)。 */
  streamtapeBotlink(html) {
    const re = /getElementById\(['"]botlink['"]\)\.innerHTML\s*=\s*(['"])([^'"]*)\1\s*\+\s*(?:\(\s*)?(['"])([^'"]*)\3(?:\s*\))?((?:\.substring\(\d+\))*)/g;
    for (const m of html.matchAll(re)) {
      let s = m[4];
      for (const n of m[5].matchAll(/\.substring\((\d+)\)/g)) s = s.slice(Number(n[1]));
      const url = m[2] + s;
      if (url.includes('get_video?id=') && url.includes('&token=')) {
        return (url.startsWith('//') ? 'https:' + url : url) + '&stream=1';
      }
    }
    return null;
  },

  isDirectMedia(u) {
    return /^https?:\/\/[^\s"'<>]+\.(?:mp4|m3u8)(?:\?[^\s"'<>]*)?$/i.test(u || '') && !/\.mp4\.jpg$/i.test(u || '');
  },

  directMediaUrls(html) {
    const found = [];
    for (const m of String(html).matchAll(/https?:\/\/[^\s"'<>\\]+\.(?:mp4|m3u8)(?:\?[^\s"'<>\\]*)?/gi)) {
      if (!/\.mp4\.jpg$/i.test(m[0]) && !found.includes(m[0])) found.push(m[0]);
    }
    return found;
  },

  /* 详情页本身直扫：video/source 标签、JSON-LD contentUrl、页内直链（先认含本帖 slug 的）。 */
  pageDirectUrl(html, doc, url) {
    for (const tag of [...doc.querySelectorAll('video'), ...doc.querySelectorAll('source')]) {
      const src = (tag.getAttribute('src') || '').replace(/\\\//g, '/');
      if (this.isDirectMedia(src)) return this.absUrl(src);
    }
    const ld = /"contentUrl"\s*:\s*"([^"]+)"/.exec(html);
    if (ld) {
      const u = ld[1].replace(/\\\//g, '/');
      if (this.isDirectMedia(u)) return this.absUrl(u);
    }
    const urls = this.directMediaUrls(html);
    if (!urls.length) return null;
    const slug = url.replace(/\/$/, '').rsplit('/', 1)[1];
    const scoped = slug ? urls.filter((u) => u.includes(slug)) : [];
    if (scoped.length) return scoped[0];
    const scope = doc.querySelector('div.entry-content, div.article-content, div.post-content, article');
    if (scope) {
      const inScope = this.directMediaUrls(scope.outerHTML || '');
      if (inScope.length) return inScope[0];
    }
    return urls[0];
  },

  pagePackedUrl(html) {
    for (const payload of this.unpackPacked(html)) {
      for (const key of ['hls2', 'hls3', 'hls', 'file']) {
        const m = new RegExp('"' + key + '":"([^"]+)"').exec(payload);
        if (m && this.isDirectMedia(m[1])) return m[1];
      }
      for (const u of this.directMediaUrls(payload)) return u;
    }
    return null;
  },

  isAdIframe(src) {
    const low = src.toLowerCase();
    if (['google', 'facebook', 'twitter', 'doubleclick', 'googlesyndication', 'whitetrafsa', 'creative.', 'trafficjunky', 'exoclick', 'juicyads', 'popcash', 'adsterra', 'propellerads'].some((b) => low.includes(b))) return true;
    try {
      const host = new URL(src).hostname.toLowerCase().split('.');
      return ['ads', 'ad', 'popads', 'adcash', 'adserver', 'pop'].some((p) => host.includes(p));
    } catch (_) { return false; }
  },

  iframes(doc) {
    const out = [];
    for (const tag of doc.querySelectorAll('iframe')) {
      const src = this.absUrl((tag.getAttribute('src') || tag.getAttribute('data-src') || tag.getAttribute('data-lazy-src') || '').trim());
      if (!src || this.isAdIframe(src) || out.includes(src)) continue;
      out.push(src);
    }
    return out;
  },

  async followIframe(src) {
    const r = await this.http.get(src, { headers: { Referer: this.BASE + '/' } });
    if (!r.ok) return null;
    if (r.body.includes('File is no longer available')) return 'expired';
    const direct = this.directMediaUrls(r.body);
    if (direct.length) return direct[0];
    const packed = this.pagePackedUrl(r.body);
    if (packed) return packed;
    return this.streamtapeBotlink(r.body);
  },

  async extractVideo(url) {
    const html = await this.getText(url);
    const doc = Park.html.parse(html);
    let found = this.pageDirectUrl(html, doc, url);
    if (found) return { url: found };
    found = this.pagePackedUrl(html);
    if (found) return { url: found };
    found = this.streamtapeBotlink(html);
    if (found) return { url: found };
    let expired = false;
    for (const src of this.iframes(doc)) {
      const res = await this.followIframe(src);
      if (res === 'expired') { expired = true; continue; }
      if (res) return { url: res };
    }
    return { error: expired ? 'expired' : 'none' };
  },

  async detail(id) {
    const url = this.detailUrl(id);
    const html = await this.getText(url);
    const doc = Park.html.parse(html);
    const titleEl = doc.querySelector('title');
    const title = titleEl ? Park.html.text(titleEl).split(/\s\|\s/)[0].trim() : '';
    if (!title) throw Park.error('NOT_FOUND', '影片不存在');
    let cover = '';
    for (const img of doc.querySelectorAll('img')) {
      const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
      if (src.includes('wp-content/uploads') && !/logo|avatar|favicon/i.test(src)) { cover = this.absUrl(src); break; }
    }
    return {
      id: this.validId(id), title, cover, url,
      authors: [], description: '', chapters: null, singleChapterId: '_', mediaKind: 'video',
    };
  },

  async videos(id) {
    const res = await this.extractVideo(this.detailUrl(id));
    if (!res.url) {
      if (res.error === 'expired') throw Park.error('UNSUPPORTED', '原站文件已过期或删除');
      throw Park.error('UNSUPPORTED', '暂无可播地址');
    }
    const hls = /\.m3u8(\?|$)/i.test(res.url);
    return [{ url: res.url, format: hls ? 'hls' : undefined, label: '原画', preferred: true }];
  },

  async webVideo(id) {
    const html = await this.getText(this.detailUrl(id));
    const doc = Park.html.parse(html);
    for (const src of this.iframes(doc)) {
      if (src.includes('streamtape.com/e/')) {
        return { url: src, navigationDomains: ['streamtape.com'], frameDomains: [] };
      }
    }
    throw Park.error('UNSUPPORTED', '暂无可播地址');
  },
});
