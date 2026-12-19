(function () {
'use strict';
const SITE = 'https://91crdjai.com';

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
  // Only real drama/video pages: /duanju/<id>-<slug>/<ep>/, /manju/..., /zhenrenju/..., /shipin/...
  // The logo/nav links (homepage, categories) are NOT content and must be excluded.
  const contentPattern = /^\/(?:duanju|manju|zhenrenju|shipin)\/[^/?#]+\/?(?:\d+\/)?$/i;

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
  key: '91crdjai',
  name: '91成人短剧',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#8e3c72',
  homepage: SITE + '/',
  description: '提供 AI 成人短剧、成人漫剧与真人剧在线观看。',
  domains: ['91crdjai.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', name: '最新' }],
  i18n: {
    'zh-Hant': { description: '提供 AI 成人短劇、成人漫劇與真人劇線上觀看。' },
    ja: { description: 'AI成人ショートドラマ、成人漫画ドラマ、実写ドラマを視聴できます。' },
    ko: { description: 'AI 성인 숏드라마, 성인 만화 드라마와 실사 드라마를 제공합니다.' },
    en: { description: 'Watch AI adult short dramas, adult comic dramas, and live-action dramas.' },
    es: { description: 'Ofrece dramas cortos para adultos con IA, dramas de cómic y series de acción real.' },
    ru: { description: 'Сайт предлагает короткие взрослые AI-драмы, комикс-драмы и игровые сериалы.' },
    ar: { description: 'يقدم مسلسلات قصيرة للبالغين بالذكاء الاصطناعي ورسومًا مصورة وأعمالًا تمثيلية.' },
  },

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req?.page);

    // Pagination is /duanju/page/N/ (verified: page 2 returns different dramas).
    // The homepage ignores ?page=N, so the feed uses the duanju list for all pages.
    const url = page <= 1 ? SITE + '/duanju/' : SITE + '/duanju/page/' + page + '/';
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
        title: item?.title || textOf(doc.querySelector('h1')) || metaTitle || '91成人短剧',
        cover: item?.cover || absoluteUrl(metaCover || '', url),
        url,
        authors: [],
        mediaKind: 'video',
      };
    } catch (_) {
      return { id, title: '91成人短剧', cover: '', url, authors: [], mediaKind: 'video' };
    }
  },
});
})();
