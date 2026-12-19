(function () {
'use strict';
const SITE = 'https://18comic.vip';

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

function albumItems(doc, base) {
  const items = [];
  const seen = new Set();

  for (const link of Array.from(doc.querySelectorAll('a[href]'))) {
    const url = absoluteUrl(link.getAttribute('href'), base);
    if (!url || !/\/album\/[^/?#]+\/?/i.test(new URL(url).pathname) || seen.has(url)) continue;
    seen.add(url);

    const image = link.querySelector('img');
    const title = textOf(link) || image?.getAttribute('alt') || image?.getAttribute('title') || '';
    if (!title && !image) continue;

    items.push({
      id: url,
      title: title || '18Comic gallery',
      cover: absoluteUrl(
        image?.getAttribute('data-src') || image?.getAttribute('data-original') || image?.getAttribute('src') || '',
        base,
      ),
      url,
      authors: [],
      mediaKind: 'comic',
    });
  }

  return items;
}

function detailFromDocument(doc, url, fallbackId) {
  const item = albumItems(doc, url).find((entry) => entry.url === url);
  const metaTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
  const metaCover = doc.querySelector('meta[property="og:image"]')?.getAttribute('content');
  const title = item?.title || textOf(doc.querySelector('h1')) || metaTitle || '18Comic gallery';

  return {
    id: fallbackId,
    title,
    cover: item?.cover || absoluteUrl(metaCover || '', url),
    url,
    authors: [],
    mediaKind: 'comic',
  };
}

Park.register({
  key: '18comic_vip',
  name: '18Comic VIP',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'comic',
  category: 'gallery',
  color: '#e94755',
  homepage: SITE + '/',
  description: '禁漫天堂 VIP 镜像，提供漫画与画廊内容。',
  domains: ['18comic.vip', '18comic.ink'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'browser', origin: SITE, vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', name: '最新' }],
  i18n: {
    'zh-Hant': { description: '禁漫天堂 VIP 鏡像，提供漫畫與畫廊內容。' },
    ja: { description: '漫画やギャラリーを提供する18Comic VIPミラーです。' },
    ko: { description: '만화와 갤러리 콘텐츠를 제공하는 18Comic VIP 미러입니다.' },
    en: { description: 'An 18Comic VIP mirror featuring manga and gallery content.' },
    es: { description: 'Espejo de 18Comic VIP con manga y galerías.' },
    ru: { description: 'Зеркало 18Comic VIP с мангой и галереями.' },
    ar: { description: 'مرآة 18Comic VIP تضم قصصًا مصورة ومعارض.' },
  },

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req?.page);

    // TODO-VERIFY: homepage gallery listing and pagination behavior; page is retained but the URL pattern is unverified.
    // Cloudflare may block server-side requests. A datacenter IP received HTTP 403, so server-side verification is not possible there.
    const r = await this.http.get(SITE + '/');
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const items = albumItems(doc, SITE);

    return { items, page, hasNext: items.length > 0 };
  },

  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };

    const page = pageOf(req?.page);
    // TODO-VERIFY: /search?query= is a reported search pattern; query parameter and pagination need live verification.
    const url = SITE + '/search?query=' + encodeURIComponent(keyword);
    const r = await this.http.get(url);
    this.http.ensureOk(r);
    const doc = Park.html.parse(r.body);
    const items = albumItems(doc, url);

    return { items, page, hasNext: items.length > 0 };
  },

  async detail(value) {
    const id = String(value || '');
    const url = /^https?:\/\//i.test(id)
      ? id
      : SITE + '/album/' + encodeURIComponent(id) + '/';

    try {
      const r = await this.http.get(url);
      this.http.ensureOk(r);
      return detailFromDocument(Park.html.parse(r.body), url, id);
    } catch (_) {
      return {
        id,
        title: '18Comic gallery',
        cover: '',
        url,
        authors: [],
        mediaKind: 'comic',
      };
    }
  },
});
})();
