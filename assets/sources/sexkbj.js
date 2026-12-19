/* SexKBJ：WordPress 视频站。列表与搜索走 wp-json；详情页 iframe 多为 Streamtape 嵌页，
   跟随嵌页用 botlink 结构还原 get_video 直链；旧链为站内 /embed/ 打包 JS，解包取 hls 地址。
   streamtape.com 是本站播放器嵌页所在域，sexkbj.top 是本站旧版嵌页域。 */
Park.register({
  i18n: {
    "zh-Hant": {"韩国 BJ 视频，支持最新与搜索": "韓國 BJ 影片，支援最新與搜尋", "最新": "最新", "影片不存在": "影片不存在", "视频列表没有解析到数据": "影片列表沒有解析到資料", "原站文件已过期或删除": "原站檔案已過期或刪除", "暂无可播地址": "暫無可播位址", "原画": "原畫"},
    "ja": {"韩国 BJ 视频，支持最新与搜索": "韓国のBJ動画。最新・検索に対応", "最新": "最新", "影片不存在": "動画が見つかりません", "视频列表没有解析到数据": "動画リストを解析できませんでした", "原站文件已过期或删除": "原サイトのファイルは期限切れか削除されました", "暂无可播地址": "再生可能なアドレスがありません", "原画": "オリジナル画質"},
    "ko": {"韩国 BJ 视频，支持最新与搜索": "한국 BJ 동영상. 최신 및 검색 지원", "最新": "최신", "影片不存在": "동영상을 찾을 수 없습니다", "视频列表没有解析到数据": "동영상 목록을 파싱하지 못했습니다", "原站文件已过期或删除": "원본 파일이 만료되었거나 삭제되었습니다", "暂无可播地址": "재생 가능한 주소가 없습니다", "原画": "원본 화질"},
    "en": {"韩国 BJ 视频，支持最新与搜索": "Korean BJ videos with latest and search", "最新": "Latest", "影片不存在": "Video not found", "视频列表没有解析到数据": "Could not parse the video list", "原站文件已过期或删除": "The original file has expired or been deleted", "暂无可播地址": "No playable address", "原画": "Original"},
    "es": {"韩国 BJ 视频，支持最新与搜索": "Videos de BJ coreanas con recientes y búsqueda", "最新": "Recientes", "影片不存在": "Video no encontrado", "视频列表没有解析到数据": "No se pudo analizar la lista de videos", "原站文件已过期或删除": "El archivo original caducó o fue eliminado", "暂无可播地址": "Sin dirección reproducible", "原画": "Original"},
    "ru": {"韩国 BJ 视频，支持最新与搜索": "Корейские BJ-видео: новые и поиск", "最新": "Новые", "影片不存在": "Видео не найдено", "视频列表没有解析到数据": "Не удалось разобрать список видео", "原站文件已过期或删除": "Исходный файл истёк или удалён", "暂无可播地址": "Нет доступного адреса", "原画": "Оригинал"},
    "ar": {"韩国 BJ 视频，支持最新与搜索": "فيديوهات BJ كورية مع الأحدث والبحث", "最新": "الأحدث", "影片不存在": "الفيديو غير موجود", "视频列表没有解析到数据": "تعذّر تحليل قائمة الفيديو", "原站文件已过期或删除": "انتهت صلاحية الملف الأصلي أو تم حذفه", "暂无可播地址": "لا يوجد عنوان قابل للتشغيل", "原画": "الجودة الأصلية"},
  },
  key: 'sexkbj',
  name: 'SexKBJ',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  type: 'video',
  category: 'adult',
  color: '#DB2777',
  description: '韩国 BJ 视频，支持最新与搜索',
  homepage: 'https://sexkbj.com',
  domains: ['sexkbj.com', 'sexkbj.top', 'streamtape.com'],
  imageHeaders: { Referer: 'https://sexkbj.com/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: 'https://sexkbj.com' },
  idPattern: '^\\d+$',
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],
  searchHint: '搜索标题，如 KBJ26120851',
  BASE: 'https://sexkbj.com',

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

  async jsonBody(url) {
    const text = await this.getText(url);
    try { return JSON.parse(text); }
    catch (_) { throw Park.error('PARSE', '视频列表没有解析到数据'); }
  },

  async covers(ids) {
    const out = {};
    if (!ids.length) return out;
    try {
      const media = await this.jsonBody(this.BASE + '/wp-json/wp/v2/media?include=' + ids.join(',') + '&per_page=100&_fields=id,source_url');
      if (Array.isArray(media)) {
        for (const m of media) {
          if (m && typeof m.id === 'number') out[m.id] = String(m.source_url || '');
        }
      }
    } catch (_) { /* 封面失败不丢整页 */ }
    return out;
  },

  async restList(page, keyword) {
    const params = new URLSearchParams({
      per_page: '20', page: String(page), _embed: '0',
      _fields: 'id,title,link,featured_media,date',
    });
    if (keyword) params.set('search', keyword);
    const url = this.BASE + '/wp-json/wp/v2/posts?' + params.toString();
    const r = await this.http.get(url, { headers: { Referer: this.BASE + '/' } });
    if (!r.ok) throw Park.error('HTTP', '站点返回 HTTP {status}', { params: { status: r.status }, status: r.status });
    let posts = null;
    try { posts = typeof r.json === 'function' ? await r.json() : JSON.parse(r.body); }
    catch (_) { throw Park.error('PARSE', '视频列表没有解析到数据'); }
    if (!Array.isArray(posts)) throw Park.error('PARSE', '视频列表没有解析到数据');
    const totalPages = Number(r.headers['x-wp-totalpages'] || r.headers['X-WP-TotalPages'] || page);
    const mids = [...new Set(posts.map((p) => p?.featured_media).filter((v) => typeof v === 'number' && v > 0))];
    const coverMap = await this.covers(mids);
    const items = [];
    for (const p of posts) {
      if (!p || typeof p !== 'object' || !p.link) continue;
      const title = this.stripTags(p.title?.rendered || '');
      if (!title) continue;
      items.push({
        id: String(p.id), title,
        cover: coverMap[p.featured_media] || '',
        url: String(p.link),
        uploaded: String(p.date || '').slice(0, 10),
        mediaKind: 'video', chapters: null,
      });
    }
    return { items, page, totalPages, hasNext: page < totalPages };
  },

  htmlCards(doc) {
    const out = [], seen = new Set();
    for (const a of doc.querySelectorAll('a[href]')) {
      const href = this.absUrl(a.getAttribute('href') || '');
      if (!href.startsWith(this.BASE + '/') || href.replace(/\/$/, '') === this.BASE) continue;
      const img = a.querySelector('img');
      if (!img) continue;
      const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
      if (!src.includes('wp-content/uploads') || !/\.(jpe?g|png|webp|gif)(\?|#|$)/i.test(src)) continue;
      if (seen.has(href)) continue;
      const title = this.stripTags(img.getAttribute('alt') || img.getAttribute('title') || Park.html.text(a));
      if (!title) continue;
      seen.add(href);
      const dur = (Park.html.text(a).match(/\d{1,2}:\d{2}(?::\d{2})?/) || [''])[0];
      out.push({
        id: href, title, cover: this.absUrl(src), url: href,
        duration: dur, mediaKind: 'video', chapters: null,
      });
    }
    return out;
  },

  async feed(key, req = {}) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知视频列表');
    const page = this.page(req.page);
    try {
      return await this.restList(page, '');
    } catch (e) {
      // REST 失败时第 1 页回退 HTML 抓取；第 2 页起直接报空。
      if (page > 1) return { items: [], page, hasNext: false };
      const doc = Park.html.parse(await this.getText(this.BASE + '/'));
      const items = this.htmlCards(doc);
      if (!items.length) throw e;
      return { items, page, hasNext: items.length > 0 };
    }
  },

  async search(req = {}) {
    const keyword = String(req.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = this.page(req.page);
    try {
      return await this.restList(page, keyword);
    } catch (e) {
      if (page > 1) return { items: [], page, hasNext: false };
      throw e;
    }
  },

  validId(id) {
    const v = String(id || '').trim();
    if (!/^\d+$/.test(v)) throw Park.error('NOT_FOUND', '影片不存在');
    return v;
  },

  async postMeta(id) {
    const data = await this.jsonBody(this.BASE + '/wp-json/wp/v2/posts/' + id + '?_fields=id,title,link,featured_media,date');
    if (!data || typeof data !== 'object' || !data.link) throw Park.error('NOT_FOUND', '影片不存在');
    let cover = '';
    if (typeof data.featured_media === 'number' && data.featured_media > 0) {
      try {
        const m = await this.jsonBody(this.BASE + '/wp-json/wp/v2/media/' + data.featured_media + '?_fields=source_url');
        cover = String(m?.source_url || '');
      } catch (_) { /* 封面失败不影响详情 */ }
    }
    return {
      id: String(data.id), title: this.stripTags(data.title?.rendered || ''),
      cover, url: String(data.link),
      uploaded: String(data.date || '').slice(0, 10),
    };
  },

  async detail(id) {
    const meta = await this.postMeta(this.validId(id));
    if (!meta.title) throw Park.error('NOT_FOUND', '影片不存在');
    return { ...meta, authors: [], description: '', chapters: null, singleChapterId: '_', mediaKind: 'video' };
  },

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
    return /^https?:\/\/[^\s"'<>]+\.(?:mp4|m3u8)(?:\?[^\s"'<>]*)?$/i.test(u || '');
  },

  directMediaUrls(html) {
    const found = [];
    for (const m of String(html).matchAll(/https?:\/\/[^\s"'<>\\]+\.(?:mp4|m3u8)(?:\?[^\s"'<>\\]*)?/gi)) {
      if (!/\.mp4\.jpg$/i.test(m[0]) && !found.includes(m[0])) found.push(m[0]);
    }
    return found;
  },

  async streamtapeUrl(embedUrl) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await this.http.get(embedUrl, { headers: { Referer: this.BASE + '/' } });
      if (!r.ok) return null;
      const url = this.streamtapeBotlink(r.body);
      if (url) return url;
    }
    return null;
  },

  async embedPackedUrl(embedUrl, referer) {
    const r = await this.http.get(embedUrl, { headers: { Referer: referer } });
    if (!r.ok) return { error: 'embed_http_' + r.status };
    if (r.body.includes('File is no longer available')) return { error: 'expired' };
    for (const payload of this.unpackPacked(r.body)) {
      for (const key of ['hls2', 'hls3', 'hls', 'file']) {
        const m = new RegExp('"' + key + '":"([^"]+)"').exec(payload);
        if (m && this.isDirectMedia(m[1])) return { url: m[1] };
      }
    }
    return { error: 'no_hls_link' };
  },

  async videos(id) {
    const meta = await this.postMeta(this.validId(id));
    const html = await this.getText(meta.url);
    const doc = Park.html.parse(html);
    // 1) Streamtape 直嵌优先。
    let stEmbed = null;
    for (const tag of doc.querySelectorAll('iframe')) {
      const src = this.absUrl(tag.getAttribute('src') || tag.getAttribute('data-src') || '');
      if (src.includes('streamtape.com/e/')) { stEmbed = src; break; }
    }
    if (stEmbed) {
      const url = await this.streamtapeUrl(stEmbed);
      if (url) return [{ url, label: '原画', preferred: true }];
    }
    // 2) 旧链 /embed/ 打包 JS 回退。
    const embeds = [];
    for (const tag of doc.querySelectorAll('iframe')) {
      const src = this.absUrl(tag.getAttribute('src') || tag.getAttribute('data-src') || '');
      if (src.includes('/embed/') && !embeds.includes(src)) embeds.push(src);
    }
    const m2 = /https:\/\/sexkbj\.top\/embed\/[A-Za-z0-9_-]+/.exec(html);
    if (m2 && !embeds.includes(m2[0])) embeds.push(m2[0]);
    let lastError = stEmbed ? 'streamtape_failed' : 'no_iframe';
    for (const emb of embeds) {
      const res = await this.embedPackedUrl(emb, this.BASE + '/');
      if (res.url) {
        const hls = /\.m3u8(\?|$)/i.test(res.url);
        return [{ url: res.url, format: hls ? 'hls' : undefined, label: '原画', preferred: true }];
      }
      lastError = res.error || 'no_hls_link';
    }
    if (lastError === 'expired') throw Park.error('UNSUPPORTED', '原站文件已过期或删除');
    throw Park.error('UNSUPPORTED', '暂无可播地址');
  },
});
