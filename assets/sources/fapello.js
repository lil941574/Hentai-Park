(function () {
'use strict';
// Fapello（https://fapello.com）：模特图集站。
// 已知真实结构（合并版实测结论）：模特目录 /models/（分页 /models/N/，
// 每页随机 3–5 个模特，卡片链接为绝对地址 https://fapello.com/<slug>/）；
// 模特页 /<slug>/，分页 /<slug>/page-N/；帖子 /<slug>/<N>/，卡片图在
// fapello.com/content/…/<model>_<N>.jpg（多图帖为 _<N>_<k>.jpg，
// 后缀不限 jpg，可为 webp/avif/png）；详情页图片在 (n1.)fapello.com/content/
// 下，文件名含 /<model>_<4位帖号>/；视频帖在页面 var BOOT = {...} JSON 的
// items[] 里带 video_url 与 poster_url。站方对并发敏感，请求必须串行，
// 空页重试一次再认。站内无搜索接口，故不声明 search。
// 站方受 Cloudflare 保护，服务器端请求返回 403，改用浏览器模式复用设备端会话。
const SITE = 'https://fapello.com';
const RESERVED = new Set(['models', 'hot', 'forum', 'welcome', 'new', 'upload', 'login', 'signup', 'tags', 'search', 'dmca', 'privacy', 'terms']);
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const absUrl = (href) => {
  if (!href) return '';
  try { const u = new URL(href, SITE + '/'); return u.protocol === 'https:' ? u.href : ''; } catch (_) { return ''; }
};
const looksImage = (src) => /\.(?:jpg|jpeg|png|webp|avif)(?:[?#]|$)/i.test(String(src || ''));
const imageSrc = (img) => {
  if (!img) return '';
  for (const name of ['data-src', 'data-original', 'data-lazy-src', 'data-original-src', 'data-lazy', 'data-flickity-lazyload', 'src']) {
    const src = img.getAttribute(name) || '';
    if (looksImage(src)) return src;
  }
  return '';
};
const parseModelList = (doc, model) => {
  const out = [], seen = new Set();
  for (const a of doc.querySelectorAll('a[href]')) {
    const href = absUrl(a.getAttribute('href'));
    const m = new RegExp('^' + SITE.replace(/\./g, '\\.') + '/' + model.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/(\\d+)/?$').exec(href);
    if (!m) continue;
    const img = a.querySelector('img');
    if (!img) continue;
    const src = imageSrc(img);
    if (!src.includes('fapello.com/content/') || !looksImage(src)) continue;
    if (seen.has(href)) continue;
    seen.add(href);
    const num = m[1];
    let title = Park.html.text(a).replace(/\s+/g, ' ').trim();
    if (!title || title === num || title === model) title = model + ' #' + num;
    out.push({ id: model + ':' + num, title, cover: absUrl(src), authors: [model], url: href });
  }
  return out;
};
const extractBoot = (html) => {
  const bi = html.indexOf('var BOOT = ');
  if (bi < 0) return null;
  let j = bi + 'var BOOT = '.length;
  while (j < html.length && ' \t\n\r'.includes(html[j])) j++;
  if (html[j] !== '{') return null;
  let depth = 0, k = j, inStr = false, esc = false;
  while (k < html.length) {
    const ch = html[k];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; }
    else {
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth === 0) { try { return JSON.parse(html.slice(j, k + 1)); } catch (_) { return null; } } }
    }
    k++;
  }
  return null;
};
Park.register({
  i18n: {
    'zh-Hant': { '模特图集，支持最新与整套阅读；视频帖可直链播放': '模特圖集，支援最新與整套閱讀；影片帖可直鏈播放' },
    ja: { '模特图集，支持最新与整套阅读；视频帖可直链播放': 'モデル写真集。最新・全ページ表示に対応。動画投稿は直リンク再生可' },
    ko: { '模特图集，支持最新与整套阅读；视频帖可直链播放': '모델 화보집, 최신·전체 보기 지원. 동영상 게시물은 직링크 재생 가능' },
    en: { '模特图集，支持最新与整套阅读；视频帖可直链播放': 'Model photo albums with latest and full reading; video posts play via direct link' },
    es: { '模特图集，支持最新与整套阅读；视频帖可直链播放': 'Álbumes de fotos de modelos con novedades y lectura completa; las publicaciones de vídeo se reproducen por enlace directo' },
    ru: { '模特图集，支持最新与整套阅读；视频帖可直链播放': 'Фотоальбомы моделей: новинки и полный просмотр; видеопосты воспроизводятся по прямой ссылке' },
    ar: { '模特图集，支持最新与整套阅读；视频帖可直链播放': 'ألبومات صور عارضات مع الأحدث والقراءة الكاملة؛ منشورات الفيديو تُشغَّل برابط مباشر' },
  },
  key: 'fapello', name: 'Fapello', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'comic', category: 'gallery', color: '#FF5C8A',
  homepage: SITE + '/', description: '模特图集，支持最新与整套阅读；视频帖可直链播放',
  domains: ['fapello.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['fapello\\.com/([A-Za-z0-9_-]+/\\d+)/?$'],
  idPattern: '^[A-Za-z0-9_-]+:\\d+$',
  async models() {
    const slugs = [];
    for (const p of [1, 2]) {
      const url = p <= 1 ? SITE + '/models/' : SITE + '/models/' + p + '/';
      const r = this.http.ensureOk(await this.http.get(url));
      const doc = Park.html.parse(r.body);
      for (const a of doc.querySelectorAll('a[href]')) {
        const href = absUrl(a.getAttribute('href'));
        const m = new RegExp('^' + SITE.replace(/\./g, '\\.') + '/([A-Za-z0-9_-]+)/?$').exec(href);
        if (m && !RESERVED.has(m[1]) && !slugs.includes(m[1])) slugs.push(m[1]);
      }
    }
    return slugs;
  },
  async modelPage(model, page) {
    const url = page <= 1 ? SITE + '/' + model + '/' : SITE + '/' + model + '/page-' + page + '/';
    let r = this.http.ensureOk(await this.http.get(url));
    let items = parseModelList(Park.html.parse(r.body), model);
    if (!items.length) {
      // 空页可能是站方返回的无帖模板页，重试一次再认
      r = this.http.ensureOk(await this.http.get(url));
      items = parseModelList(Park.html.parse(r.body), model);
    }
    return items;
  },
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 Fapello 列表');
    const page = pageOf(req.page);
    const slugs = await this.models();
    if (!slugs.length) {
      // 目录抓不到时回落到已知模特，避免整站空白
      return { items: await this.modelPage('lora-zepam', page), page, hasNext: true };
    }
    const numBatches = Math.ceil(slugs.length / 2);
    const modelPage = Math.floor((page - 1) / numBatches) + 1;
    const batch = slugs.slice(((page - 1) % numBatches) * 2, ((page - 1) % numBatches) * 2 + 2);
    if (!batch.length) return { items: [], page, hasNext: false };
    const out = [];
    for (const slug of batch) {
      try { out.push(...await this.modelPage(slug, modelPage)); } catch (_) { /* 单模特失败不拖垮整页 */ }
    }
    return { items: out, page, hasNext: out.length > 0 };
  },
  resolveLink(id) {
    const m = /^([A-Za-z0-9_-]+)\/(\d+)$/.exec(String(id || '').trim());
    return m ? m[1] + ':' + m[2] : String(id || '');
  },
  async album(value) {
    const id = String(value || '').trim();
    const m = /^([A-Za-z0-9_-]+):(\d+)$/.exec(id);
    if (!m) throw Park.error('NOT_FOUND', '帖子编号无效');
    const model = m[1], num = m[2];
    const url = SITE + '/' + model + '/' + num + '/';
    const r = this.http.ensureOk(await this.http.get(url));
    const html = r.body || '';
    const doc = Park.html.parse(html);
    const t = Park.html.text(doc.querySelector('title')) || '';
    const title = t.split(/[-|]/)[0].trim() || (model + ' #' + num);
    const photos = [], seen = new Set();
    const postNum = Number(num);
    const imgRe = /https?:\/\/(?:[a-z0-9-]+\.)?fapello\.com\/content\/[^\s"'\\]+\.(?:jpg|jpeg|png|webp|avif)/gi;
    for (const src of html.match(imgRe) || []) {
      const mm = new RegExp('/' + model.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '_(\\d+)(?:_\\d+)?\\.(?:jpg|jpeg|png|webp|avif)', 'i').exec(src);
      if (!mm || Number(mm[1]) !== postNum) continue;
      if (!src.includes('/' + model + '/')) continue;
      if (seen.has(src)) continue;
      seen.add(src);
      photos.push({ thumb: src, full: src });
    }
    let videoUrl = '', poster = '';
    const boot = extractBoot(html);
    if (boot && Array.isArray(boot.items)) {
      for (const it of boot.items) {
        if (!it || typeof it !== 'object') continue;
        if (!videoUrl && it.video_url) videoUrl = String(it.video_url);
        if (!poster) poster = String(it.poster_url || it.image_url || '');
        if (videoUrl && poster) break;
      }
    }
    if (videoUrl && !photos.length && poster) photos.push({ thumb: poster, full: poster });
    if (!photos.length && !videoUrl) throw Park.error('PARSE', '帖子页面没有解析到图片');
    return { id, title, url, model, num, images: photos, videoUrl };
  },
  async detail(value) {
    const a = await this.album(value);
    return {
      id: a.id, title: a.title, cover: a.images.length ? a.images[0].thumb : '', url: a.url,
      authors: [a.model], pages: a.images.length || undefined,
      mediaKind: a.videoUrl && !a.images.length ? 'video' : (a.videoUrl ? 'mixed' : 'image'),
      chapters: a.images.length ? [{ id: '_', title: '图集', count: a.images.length }] : null,
      description: a.videoUrl ? '含 1 个视频' : '',
    };
  },
  async chapter(value) {
    const a = await this.album(value);
    if (!a.images.length) throw Park.error('NOT_FOUND', '该帖子没有图片');
    return { pages: a.images.map((im) => ({ url: im.full })) };
  },
  async videos(value) {
    const a = await this.album(value);
    if (!a.videoUrl) throw Park.error('NOT_FOUND', '该帖子没有视频');
    return [{ url: a.videoUrl, format: 'mp4', label: '视频', preferred: true, headers: { Referer: SITE + '/' } }];
  },
});
})();
