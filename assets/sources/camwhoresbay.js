(function () {
'use strict';
const SITE = 'https://www.camwhoresbay.com';

function pageOf(value) {
  const page = Number(value);
  return Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
}

function absoluteUrl(href, base) {
  try {
    return new URL(href, base).href;
  } catch (_) {
    return '';
  }
}

function textOf(node) {
  return String(node?.textContent || '').replace(/\s+/g, ' ').trim();
}

function videoItems(doc, base) {
  const items = [];
  const seen = new Set();
  // Only real video pages (KVS tube): /videos/<id>/<slug>/ or /video/<id>/.
  // The logo/nav links are NOT content and must be excluded.
  const contentPattern = /^\/(?:videos?|video)\/\d+\/[^/?#]*\/?$/i;

  for (const link of Array.from(doc.querySelectorAll('a[href]'))) {
    const url = absoluteUrl(link.getAttribute('href'), base);
    if (!url) continue;
    let u;
    try { u = new URL(url); } catch (_) { continue; }
    if (u.origin !== new URL(SITE).origin || !contentPattern.test(u.pathname) || seen.has(url)) continue;

    const image = link.querySelector('img');
    if (!image) continue;
    const title = textOf(link) || image.getAttribute('alt') || image.getAttribute('title') || '';
    if (!title) continue;

    seen.add(url);
    items.push({
      id: url,
      title,
      cover: absoluteUrl(
        image.getAttribute('data-src') || image.getAttribute('data-original') || image.getAttribute('src') || '',
        base,
      ),
      url,
      authors: [],
      mediaKind: 'video',
    });
  }

  return items;
}

Park.register({
  key: 'camwhoresbay',
  name: 'Camwhores Bay',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#a24368',
  homepage: SITE + '/',
  description: 'Free webcam porn videos and premium live sex cam clips.',
  domains: ['camwhoresbay.com'],
  imageHeaders: { Referer: SITE + '/' },
  // CamwhoresBay is JS-rendered: the server HTML has almost no video links
  // (content loads via AJAX). Use the browser session so the JS runs and the
  // videos appear in the DOM. (The Node test runner cannot verify browser-mode
  // sites; this needs on-device verification.)
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', name: 'Latest' }],
  i18n: {
    'zh-Hant': { description: '免費網路攝影機色情影片與付費直播性愛片段。' },
    ja: { description: '無料のウェブカメラポルノ動画とプレミアムライブセックス配信クリップ。' },
    ko: { description: '무료 웹캠 포르노 영상과 프리미엄 라이브 섹스 캠 클립을 제공합니다.' },
    en: { description: 'Free webcam porn videos and premium live sex cam clips.' },
    es: { description: 'Videos porno gratuitos de webcam y clips prémium de cámaras sexuales en directo.' },
    ru: { description: 'Бесплатные порно-видео с веб-камер и премиум-клипы прямых трансляций.' },
    ar: { description: 'مقاطع إباحية مجانية من كاميرات الويب ومقاطع مميزة للبث الجنسي المباشر.' },
  },

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', 'Unknown feed: ' + key);
    const page = pageOf(req?.page);

    // Pagination is /latest-updates/<N>/ (verified: page 2 returns different videos).
    // The homepage ignores ?page=N.
    const url = page <= 1 ? SITE + '/latest-updates/' : SITE + '/latest-updates/' + page + '/';
    const r = await this.http.get(url);
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const items = videoItems(doc, SITE);

    return { items, page, hasNext: items.length > 0 };
  },

  async detail(value) {
    const id = String(value || '');
    const url = /^https?:\/\//i.test(id) ? id : SITE + '/';

    try {
      const r = await this.http.get(url);
      this.http.ensureOk(r);
      const doc = Park.html.parse(r.body);
      const item = videoItems(doc, url).find((entry) => entry.url === url);
      const metaTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
      const metaCover = doc.querySelector('meta[property="og:image"]')?.getAttribute('content');

      return {
        id,
        title: item?.title || textOf(doc.querySelector('h1')) || metaTitle || 'Camwhores Bay video',
        cover: item?.cover || absoluteUrl(metaCover || '', url),
        url,
        authors: [],
        mediaKind: 'video',
      };
    } catch (_) {
      return { id, title: 'Camwhores Bay video', cover: '', url, authors: [], mediaKind: 'video' };
    }
  },
});
})();
