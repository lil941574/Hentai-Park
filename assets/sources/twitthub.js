/* TwitHub：Next.js 视频站。列表与详情为 RSC/HTML；详情页 RSC 的 video_variants 只给变体信息，
   播放地址需 POST media.twitthub.com/token 当场换签——签名与 /token 响应设置的
   __Host-tw_media_session 会话 Cookie 绑定，换签得到的地址须同一会话取用。
   注意：本站对 VM 出口间歇性 Vercel 429，列表取不到时如实报限流，不伪装空列表。 */
Park.register({
  i18n: {
    "zh-Hant": {"X 视频站，按原站首页与详情取播放地址": "X 影片站，按原站首頁與詳情取播放位址", "最新": "最新", "影片不存在": "影片不存在", "视频列表没有解析到数据": "影片列表沒有解析到資料", "TwitHub 正在限流，请稍后再试": "TwitHub 正在限流，請稍後再試", "暂无可播地址": "暫無可播位址", "原画": "原畫"},
    "ja": {"X 视频站，按原站首页与详情取播放地址": "X動画サイト。原サイトのトップと詳細から再生アドレスを取得", "最新": "最新", "影片不存在": "動画が見つかりません", "视频列表没有解析到数据": "動画リストを解析できませんでした", "TwitHub 正在限流，请稍后再试": "TwitHubは現在レート制限中です。しばらくしてからお試しください", "暂无可播地址": "再生可能なアドレスがありません", "原画": "オリジナル画質"},
    "ko": {"X 视频站，按原站首页与详情取播放地址": "X 동영상 사이트. 원본 사이트 홈과 상세에서 재생 주소 조회", "最新": "최신", "影片不存在": "동영상을 찾을 수 없습니다", "视频列表没有解析到数据": "동영상 목록을 파싱하지 못했습니다", "TwitHub 正在限流，请稍后再试": "TwitHub 속도가 제한되고 있습니다. 잠시 후 다시 시도하세요", "暂无可播地址": "재생 가능한 주소가 없습니다", "原画": "원본 화질"},
    "en": {"X 视频站，按原站首页与详情取播放地址": "X video site. Playback addresses come from the site's home and detail pages", "最新": "Latest", "影片不存在": "Video not found", "视频列表没有解析到数据": "Could not parse the video list", "TwitHub 正在限流，请稍后再试": "TwitHub is rate-limiting right now. Please try again later", "暂无可播地址": "No playable address", "原画": "Original"},
    "es": {"X 视频站，按原站首页与详情取播放地址": "Sitio de videos de X. Las direcciones de reproducción provienen de la portada y el detalle del sitio", "最新": "Recientes", "影片不存在": "Video no encontrado", "视频列表没有解析到数据": "No se pudo analizar la lista de videos", "TwitHub 正在限流，请稍后再试": "TwitHub está limitando las solicitudes. Inténtalo más tarde", "暂无可播地址": "Sin dirección reproducible", "原画": "Original"},
    "ru": {"X 视频站，按原站首页与详情取播放地址": "Видео с X. Адреса воспроизведения — с главной и страниц сайта", "最新": "Новые", "影片不存在": "Видео не найдено", "视频列表没有解析到数据": "Не удалось разобрать список видео", "TwitHub 正在限流，请稍后再试": "TwitHub сейчас ограничивает запросы. Попробуйте позже", "暂无可播地址": "Нет доступного адреса", "原画": "Оригинал"},
    "ar": {"X 视频站，按原站首页与详情取播放地址": "موقع فيديو X. عناوين التشغيل من الصفحة الرئيسية وصفحة التفاصيل", "最新": "الأحدث", "影片不存在": "الفيديو غير موجود", "视频列表没有解析到数据": "تعذّر تحليل قائمة الفيديو", "TwitHub 正在限流，请稍后再试": "يقوم TwitHub بتقييد الطلبات حاليًا. حاول لاحقًا", "暂无可播地址": "لا يوجد عنوان قابل للتشغيل", "原画": "الجودة الأصلية"},
  },
  key: 'twitthub',
  name: 'TwitHub',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  type: 'video',
  category: 'adult',
  color: '#1D9BF0',
  description: 'X 视频站，按原站首页与详情取播放地址',
  homepage: 'https://www.twitthub.com',
  domains: ['twitthub.com'],
  imageHeaders: { Referer: 'https://www.twitthub.com/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: 'https://www.twitthub.com' },
  linkPatterns: ['twitthub\\.com/v/([A-Za-z0-9_-]+)'],
  idPattern: '^[A-Za-z0-9_-]{1,64}$',
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],
  BASE: 'https://www.twitthub.com',
  MEDIA: 'https://media.twitthub.com',

  page(value) { return Math.max(1, Math.floor(Number(value) || 1)); },

  /* 按平衡括号从 text[start] 处切出一个 JSON 值并解析。 */
  jsonSlice(text, start) {
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') {
          inStr = false;
          if (depth === 0) {
            try { return JSON.parse(text.slice(start, i + 1)); } catch (_) { return null; }
          }
        }
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === '{' || ch === '[') depth++;
      else if (ch === '}' || ch === ']') {
        depth--;
        if (depth === 0) {
          try { return JSON.parse(text.slice(start, i + 1)); } catch (_) { return null; }
        }
        if (depth < 0) return null;
      }
    }
    return null;
  },

  jsonAfter(text, key) {
    const idx = text.indexOf('"' + key + '":');
    if (idx < 0) return null;
    let j = idx + key.length + 3;
    while (j < text.length && (text[j] === ' ' || text[j] === '\t')) j++;
    if (j >= text.length) return null;
    const ch = text[j];
    if (ch === '{' || ch === '[' || ch === '"') return this.jsonSlice(text, j);
    const m = /^(true|false|null|-?\d+(?:\.\d+)?)/.exec(text.slice(j));
    return m ? JSON.parse(m[1]) : null;
  },

  async getText(url) {
    const r = await this.http.get(url, { headers: { Referer: this.BASE + '/' } });
    if (r.status === 404) throw Park.error('NOT_FOUND', '影片不存在');
    if (!r.ok) throw Park.error('HTTP', '站点返回 HTTP {status}', { params: { status: r.status }, status: r.status });
    return r.body;
  },

  /* 延迟图封面表：首屏少数卡自带 src，其余在同卡 <noscript> 回退图里。 */
  noscriptCovers(html) {
    const covers = {};
    for (const m of html.matchAll(/<a href="\/v\/(\d+)"[^>]*>([\s\S]*?)<\/a>/g)) {
      const tid = m[1], block = m[2];
      const imgs = [...block.matchAll(/<noscript>[\s\S]*?<img[^>]+src="([^"]+)"/g)].map((x) => x[1]);
      for (const src of imgs) {
        if (src.includes('supabase.co') && !covers[tid]) covers[tid] = src;
      }
    }
    return covers;
  },

  cards(html) {
    const doc = Park.html.parse(html);
    const nsCovers = this.noscriptCovers(html);
    const out = [], seen = new Set();
    for (const a of doc.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href') || '';
      const m = /^\/v\/([A-Za-z0-9_-]+)\/?$/.exec(href);
      if (!m || seen.has(m[1])) continue;
      const img = a.querySelector('img');
      if (!img) continue;
      const tid = m[1];
      let src = img.getAttribute('src') || img.getAttribute('data-src') || '';
      if (!src.includes('supabase.co')) src = nsCovers[tid] || '';
      if (!src.includes('supabase.co')) continue;
      const title = (img.getAttribute('alt') || Park.html.text(a) || '').trim();
      if (!title) continue;
      seen.add(tid);
      const am = /@([A-Za-z0-9_]+)/.exec(img.getAttribute('alt') || '');
      out.push({
        id: tid, title,
        authors: am ? [am[1]] : [],
        cover: src, url: this.BASE + '/v/' + tid,
        mediaKind: 'video', chapters: null,
      });
    }
    return out;
  },

  isBlockedPage(html) {
    const low = String(html || '').toLowerCase();
    return ['checkpoint', 'are you a robot', 'verify you are human', 'too many requests',
      'rate limit', 'error code: 429', 'just a moment', 'attention required'].some((s) => low.includes(s));
  },

  async feed(key, req = {}) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知视频列表');
    const page = this.page(req.page);
    const html = await this.getText(page <= 1 ? this.BASE + '/' : this.BASE + '/?page=' + page);
    const items = this.cards(html);
    if (!items.length) {
      if (this.isBlockedPage(html)) throw Park.error('BLOCKED', 'TwitHub 正在限流，请稍后再试');
      throw Park.error('PARSE', '视频列表没有解析到数据');
    }
    return { items, page, hasNext: items.length > 0 };
  },

  validId(id) {
    const v = String(id || '').trim();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(v)) throw Park.error('NOT_FOUND', '影片不存在');
    return v;
  },

  /* RSC video_variants：只取 mp4 变体，按（清晰度，码率）降序。 */
  variants(html) {
    const flat = String(html).replace(/\\"/g, '"');
    const out = [];
    const data = this.jsonAfter(flat, 'video_variants');
    if (Array.isArray(data)) {
      for (const v of data) {
        if (!v || typeof v !== 'object' || !v.id || !v.height) continue;
        if (v.content_type !== undefined && v.content_type !== null && v.content_type !== 'video/mp4') continue;
        const h = Number(v.height), b = Number(v.bitrate) || 0;
        if (h > 0) out.push({ height: h, bitrate: b, id: String(v.id) });
      }
    }
    if (!out.length) {
      for (const m of flat.matchAll(/"id":"(\d+)","width":(\d+),"height":(\d+),"bitrate":(\d+),"content_type":"video\/mp4"/g)) {
        out.push({ height: Number(m[3]), bitrate: Number(m[4]), id: m[1] });
      }
    }
    if (!out.length) {
      for (const m of flat.matchAll(/"id":"(\d+)"[^}]{0,120}?"height":(\d+)/g)) {
        const span = flat.slice(Math.max(0, m.index - 80), m.index + m[0].length + 80);
        if (span.includes('x-mpegURL')) continue;
        out.push({ height: Number(m[2]), bitrate: 0, id: m[1] });
      }
    }
    out.sort((a, b) => (b.height - a.height) || (b.bitrate - a.bitrate));
    return out;
  },

  async detail(id) {
    const tid = this.validId(id);
    const url = this.BASE + '/v/' + tid;
    const html = await this.getText(url);
    const doc = Park.html.parse(html);
    const titleEl = doc.querySelector('title');
    const title = titleEl ? Park.html.text(titleEl).split(/\s\|\s/)[0].trim() : '';
    if (!title) throw Park.error('NOT_FOUND', '影片不存在');
    let cover = '';
    for (const img of doc.querySelectorAll('img')) {
      const src = img.getAttribute('src') || '';
      if (src.includes('supabase.co')) { cover = src; break; }
    }
    const qualities = this.variants(html).map((v) => v.height);
    return {
      id: tid, title, cover, url,
      authors: [], description: '',
      chapters: null, singleChapterId: '_', mediaKind: 'video',
      qualities,
    };
  },

  async token(tweetId, variantId, detailUrl) {
    const r = await this.http.post(this.MEDIA + '/token', {
      json: { tweetId, variantId, purpose: 'playback' },
      headers: {
        Origin: this.BASE,
        Referer: detailUrl,
        'Sec-Fetch-Site': 'same-site',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Dest': 'empty',
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    });
    if (r.status !== 200) return { error: 'token_http_' + r.status };
    let data = null;
    try { data = typeof r.json === 'function' ? await r.json() : JSON.parse(r.body); }
    catch (_) { return { error: 'token_bad_json' }; }
    const u = String(data?.url || '');
    if (u.startsWith(this.MEDIA + '/video/')) return { url: u };
    return { error: 'token_no_url' };
  },

  async videos(id) {
    const tid = this.validId(id);
    const url = this.BASE + '/v/' + tid;
    const html = await this.getText(url);
    const list = this.variants(html);
    if (!list.length) throw Park.error('UNSUPPORTED', '暂无可播地址');
    let lastError = 'token_failed';
    for (const v of list.slice(0, 5)) {
      const res = await this.token(tid, v.id, url);
      if (res.url) {
        return [{ url: res.url, label: v.height + 'P', quality: v.height, preferred: true }];
      }
      lastError = res.error || 'token_failed';
    }
    throw Park.error('UNSUPPORTED', '暂无可播地址');
  },
});
