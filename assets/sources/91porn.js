(function () {
'use strict';
// NOTE: 91porn has an age-verification gate with plain links to index.php.
// If server-side fetch is blocked by the gate, this needs an on-device WebView.
const SITE = 'https://91porn.com';

const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));

const absUrl = (href) => {
  if (!href) return '';
  try {
    const u = new URL(href, SITE + '/');
    return u.protocol === 'https:' ? u.href : '';
  } catch (_) {
    return '';
  }
};

const imageFrom = (el) => {
  let node = el;
  for (let depth = 0; node && depth < 3; depth += 1, node = node.parentElement) {
    const img = node.querySelector && node.querySelector('img');
    if (!img) continue;
    const src = img.getAttribute('data-original') ||
      img.getAttribute('data-src') ||
      img.getAttribute('src') ||
      '';
    const url = absUrl(src);
    if (url) return url;
  }
  return '';
};

const titleOf = (el) => {
  let title = Park.html.text(el).replace(/\s+/g, ' ').trim();
  if (!title) title = String(el.getAttribute('title') || '').trim();
  if (!title) {
    const img = el.querySelector && el.querySelector('img[alt]');
    if (img) title = String(img.getAttribute('alt') || '').trim();
  }
  return title;
};

const parseCards = (doc) => {
  const out = [];
  const seen = new Set();

  for (const a of doc.querySelectorAll('a[href]')) {
    const href = absUrl(a.getAttribute('href'));
    if (!href) continue;

    let u;
    try { u = new URL(href); } catch (_) { continue; }
    if (u.hostname !== '91porn.com' && u.hostname !== 'www.91porn.com') continue;
    if (!/^\/view_video\.php$/i.test(u.pathname)) continue;

    const match = /(?:^|&)viewkey=([^&]+)/i.exec(u.search.slice(1));
    if (!match || seen.has(href)) continue;

    const title = titleOf(a);
    if (!title) continue;

    seen.add(href);
    out.push({
      id: decodeURIComponent(match[1]),
      title,
      cover: imageFrom(a),
      url: href,
      mediaKind: 'video',
    });
  }
  return out;
};

const detailFallback = (id) => ({
  id,
  title: id,
  cover: '',
  url: SITE + '/view_video.php?viewkey=' + encodeURIComponent(id),
  authors: [],
  mediaKind: 'video',
});

const videoUrlFrom = (doc) => {
  const video = doc.querySelector('video');
  if (video) {
    const direct = absUrl(video.getAttribute('src'));
    if (direct && /\.mp4(?:[?#]|$)/i.test(direct)) return direct;

    const source = video.querySelector('source[src]');
    if (source) {
      const src = absUrl(source.getAttribute('src'));
      if (src && /\.mp4(?:[?#]|$)/i.test(src)) return src;
    }
  }

  // NOTE: The detail page is Cloudflare-challenged from datacenter IPs, so
  // extraction and playback need on-device verification.
  for (const script of doc.querySelectorAll('script')) {
    let text = String(script.textContent || '');
    text = text.replace(/\\\//g, '/').replace(/&amp;/g, '&');
    const match = /(?:file|src|url)\s*[:=]\s*['"]([^'"]+\.mp4(?:\?[^'"]*)?)['"]/i.exec(text) ||
      /https?:\/\/[^"'\\\s]+\.mp4(?:\?[^"'\\\s]*)?/i.exec(text);
    if (!match) continue;
    const url = absUrl(match[1] || match[0]);
    if (url) return url;
  }
  return '';
};

Park.register({
  i18n: {
    'zh-Hant': { '视频站，支持最新视频浏览': '影片網站，支援最新影片瀏覽' },
    ja: { '视频站，支持最新视频浏览': '動画サイト。最新動画の閲覧に対応' },
    ko: { '视频站，支持最新视频浏览': '동영상 사이트, 최신 동영상 보기 지원' },
    en: { '视频站，支持最新视频浏览': 'Video site with browsing for the latest videos' },
    es: { '视频站，支持最新视频浏览': 'Sitio de vídeos con los vídeos más recientes' },
    ru: { '视频站，支持最新视频浏览': 'Видеосайт с просмотром новейших видео' },
    ar: { '视频站，支持最新视频浏览': 'موقع فيديو لتصفح أحدث المقاطع' },
  },
  key: '91porn',
  name: '91PORN',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#607d8b',
  homepage: SITE + '/',
  description: '视频站，支持最新视频浏览',
  domains: ['91porn.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req && req.page);
    // NOTE: index.php ignores ?page=N (page 2 returns the same 24 videos as
    // page 1). The featured list v.php?category=rf&viewtype=basic&page=N does
    // paginate (verified: page 1 and page 2 have zero overlap), so the feed
    // uses it for all pages.
    const url = SITE + '/v.php?category=rf&viewtype=basic&page=' + page;
    const r = await this.http.get(url);
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const items = parseCards(doc);
    return { items, page, hasNext: items.length > 0 };
  },
  async detail(value) {
    const id = String(value || '');
    const fallback = detailFallback(id);
    try {
      const r = await this.http.get(fallback.url);
      this.http.ensureOk(r);
      const doc = Park.html.parse(r.body);
      const item = parseCards(doc).find((entry) => entry.id === id);
      if (item) return { ...item, authors: [] };
    } catch (_) {}
    try {
      const r = await this.http.get(SITE + '/index.php');
      this.http.ensureOk(r);
      const doc = Park.html.parse(r.body);
      const item = parseCards(doc).find((entry) => entry.id === id);
      if (item) return { ...item, authors: [] };
    } catch (_) {}
    return fallback;
  },
  async videos(value) {
    const id = String(value || '');
    const pageUrl = detailFallback(id).url;
    const r = await this.http.get(pageUrl);
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const url = videoUrlFrom(doc);
    if (!url) return [];
    return [{
      url,
      format: 'mp4',
      label: '原画',
      preferred: true,
      headers: { Referer: pageUrl },
    }];
  },
});
})();
