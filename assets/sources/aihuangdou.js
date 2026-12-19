(function () {
'use strict';
const SITE = 'https://aihuangdou.com';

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
  // Only real drama pages: /drama/<id>/. The logo/nav links are NOT content.
  const contentPattern = /^\/drama\/\d+\/?$/i;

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
  key: 'aihuangdou',
  name: '黄桃短剧',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#df9b32',
  homepage: SITE + '/',
  description: '提供 AI 成人短剧、AI 漫剧与 AI 魔改视频。',
  domains: ['aihuangdou.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', name: '最新' }],
  i18n: {
    'zh-Hant': { description: '提供 AI 成人短劇、AI 漫劇與 AI 魔改影片。' },
    ja: { description: 'AI成人ショートドラマ、AI漫画ドラマ、AI編集動画を提供します。' },
    ko: { description: 'AI 성인 숏드라마, AI 만화 드라마와 AI 편집 영상을 제공합니다.' },
    en: { description: 'Watch AI adult short dramas, AI comic dramas, and AI-modified videos.' },
    es: { description: 'Ofrece dramas cortos para adultos con IA, dramas de cómic y videos modificados con IA.' },
    ru: { description: 'Сайт предлагает короткие взрослые AI-драмы, AI-комикс-драмы и изменённые AI-видео.' },
    ar: { description: 'يقدم مسلسلات قصيرة للبالغين بالذكاء الاصطناعي ورسومًا مصورة ومقاطع معدلة بالذكاء الاصطناعي.' },
  },

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req?.page);

    // The homepage shows the latest 32 dramas. ?page=N is ignored (page 1, 2
    // and 3 all return the same 32), and there is no list page with working
    // pagination, so this feed is a single page.
    const url = SITE + '/';
    const r = await this.http.get(url);
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const items = videoItems(doc, SITE);

    return { items, page, hasNext: false };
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
        title: item?.title || textOf(doc.querySelector('h1')) || metaTitle || '黄桃短剧',
        cover: item?.cover || absoluteUrl(metaCover || '', url),
        url,
        authors: [],
        mediaKind: 'video',
      };
    } catch (_) {
      return { id, title: '黄桃短剧', cover: '', url, authors: [], mediaKind: 'video' };
    }
  },
});
})();
