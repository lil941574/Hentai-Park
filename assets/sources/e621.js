(function () {
'use strict';
const E6_API = 'https://e621.net';
const E6_UA = 'HentaiPark (e621 image source)';
const ratingOf = (rating) => ({ s: 'sensitive', q: 'r18', e: 'r18' })[rating] || 'unknown';
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const idOf = (value) => {
  const id = String(value);
  if (!/^[1-9]\d{0,11}$/.test(id)) throw Park.error('NOT_FOUND', '内容不存在或已被删除');
  return id;
};
const imageExt = (post) => String((post.files && post.files.meta && post.files.meta.ext) || post.file_ext || '').toLowerCase();
const readable = (post) => post && !post.is_deleted && ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif'].includes(imageExt(post)) && post.files && post.files.original && post.files.original.url;
const postItem = (post) => {
  if (!post || !post.id) throw Park.error('PARSE', 'e621 返回无效数据');
  const files = post.files || {};
  const orig = files.original || {};
  const sample = files.sample || {};
  const preview = files.preview || {};
  const cover = sample.jpg || sample.webp || preview.jpg || orig.url;
  if (!cover) throw Park.error('PARSE', 'e621 返回无效数据');
  const tags = (Array.isArray(post.tags) ? post.tags : []).filter((t) => typeof t === 'string');
  const shown = tags.slice(0, 4).map((t) => t.replace(/_/g, ' '));
  return {
    id: idOf(post.id),
    title: shown.join(' ') || ('e621 #' + post.id),
    cover,
    url: E6_API + '/posts/' + post.id,
    subtitle: 'rating:' + (post.rating || '?'),
    likes: Number((post.score && post.score.total) || post.fav_count) || 0,
    contentRating: ratingOf(post.rating),
    coverRating: ratingOf(post.rating),
    coverAspect: orig.width && orig.height ? orig.width / orig.height : null,
    authors: post.uploader_name ? [String(post.uploader_name)] : [],
    uploaded: post.created_at || '',
    tags: tags.length ? [{ namespace: 'tag', label: '标签', tags: tags.slice(0, 20).map((name) => ({ name: name.replace(/_/g, ' '), keyword: name })) }] : [],
    pages: 1,
  };
};
Park.register({
  i18n: {
    'zh-Hant': { '兽人插画图库，支持评分排序、搜索与原图': '獸人插畫圖庫，支援評分排序、搜尋與原圖' },
    ja: { '兽人插画图库，支持评分排序、搜索与原图': 'ケモノ系イラスト集。評価順・検索・原寸画像に対応' },
    ko: { '兽人插画图库，支持评分排序、搜索与原图': '퍼리 일러스트 갤러리, 점수순 정렬·검색·원본 이미지 지원' },
    en: { '兽人插画图库，支持评分排序、搜索与原图': 'Furry illustration gallery with score sorting, search and originals' },
    es: { '兽人插画图库，支持评分排序、搜索与原图': 'Galería de ilustraciones furry con puntuación, búsqueda y originales' },
    ru: { '兽人插画图库，支持评分排序、搜索与原图': 'Галерея фурри-иллюстраций: рейтинг, поиск и оригиналы' },
    ar: { '兽人插画图库，支持评分排序、搜索与原图': 'معرض رسوم فوري مع الترتيب والبحث والصور الأصلية' },
  },
  key: 'e621', name: 'e621', version: '0.0.1', minAppVersion: '0.10.5', apiVersion: 2,
  type: 'comic', category: 'illustration', color: '#00549A',
  homepage: E6_API + '/', description: '兽人插画图库，支持评分排序、搜索与原图',
  domains: ['e621.net'],
  imageHeaders: { Referer: 'https://e621.net/' },
  network: { vpnHint: true, headers: { 'User-Agent': E6_UA, Accept: 'application/json' } },
  defaultFeed: 'latest', feeds: [
    { key: 'latest', label: '最新' },
    { key: 'popular', label: '热门' },
  ],
  linkPatterns: ['e621\\.net/posts/(\\d+)'],
  idPattern: '^(\\d{1,12})$',
  async listing(tags, page) {
    const data = await this.http.json(E6_API + '/posts.json', { params: { tags, limit: 20, page: pageOf(page) } });
    if (!Array.isArray(data)) throw Park.error('PARSE', 'e621 返回无效数据');
    const items = [];
    for (const post of data) { if (readable(post)) items.push(postItem(post)); }
    return { items, page: pageOf(page), hasNext: data.length >= 20 };
  },
  async feed(key, req) {
    if (key === 'latest') return this.listing('order:id_desc', req.page);
    if (key === 'popular') return this.listing('order:score', req.page);
    throw Park.error('CONFIG', '未知 e621 列表');
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim().replace(/\s+/g, '_');
    if (!keyword) return { items: [], page: 1, hasNext: false };
    return this.listing(keyword, req.page);
  },
  async post(value) {
    const id = idOf(value);
    const post = await this.http.json(E6_API + '/posts/' + id + '.json');
    const row = post && post.post ? post.post : post;
    if (!row || String(row.id) !== id) throw Park.error('PARSE', 'e621 返回无效数据');
    if (!readable(row)) throw Park.error('NOT_FOUND', 'e621 帖子没有可用原图');
    return row;
  },
  async detail(id) {
    const post = await this.post(id);
    const item = postItem(post);
    const files = post.files || {};
    const orig = files.original || {};
    return {
      ...item,
      chapters: [{ id: '_', title: '原图', count: 1 }],
      description: ['rating:' + (post.rating || '?'), 'score:' + Number((post.score && post.score.total) || 0)].join('\n'),
      tags: item.tags,
    };
  },
  async chapter(id) {
    const post = await this.post(id);
    const url = post.files && post.files.original && post.files.original.url;
    if (!url) throw Park.error('PARSE', 'e621 返回无效数据');
    return { pages: [{ url, width: Number(post.files.original.width) || undefined, height: Number(post.files.original.height) || undefined }] };
  },
});
})();
