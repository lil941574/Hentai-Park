(function () {
'use strict';
const API = 'https://api.openverse.org/v1/images/';
const PAGE_SIZE = 20;
const uuidOf = (value) => {
  const id = String(value || '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw Park.error('NOT_FOUND', '图片编号无效');
  return id;
};
const itemOf = (row) => {
  if (!row || typeof row !== 'object' || !row.id) throw Park.error('PARSE', 'Openverse 返回无效数据');
  // SVG 原图的缩略图服务返回 424，且应用图片管线不解 SVG：只收位图
  if (String(row.filetype || '').toLowerCase() === 'svg') return null;
  const full = typeof row.url === 'string' ? row.url : '';
  if (!/^https?:\/\//.test(full)) return null;
  const lic = String(row.license || '').trim();
  const licLabel = lic ? ('CC ' + lic.toUpperCase() + ' ' + String(row.license_version || '').trim()).trim() : '';
  const title = (String(row.title || 'Untitled').trim() || 'Untitled') + (licLabel ? ' [' + licLabel + ']' : '');
  const tags = (Array.isArray(row.tags) ? row.tags : []).map((t) => t && t.name).filter((name) => typeof name === 'string' && name);
  if (licLabel) tags.push(licLabel);
  return {
    id: String(row.id),
    title,
    cover: typeof row.thumbnail === 'string' && row.thumbnail ? row.thumbnail : full,
    coverAspect: Number(row.width) && Number(row.height) ? Number(row.width) / Number(row.height) : undefined,
    authors: row.creator ? [String(row.creator)] : [],
    url: typeof row.foreign_landing_url === 'string' && row.foreign_landing_url ? row.foreign_landing_url : (API + row.id + '/'),
    tags: tags.length ? [{ namespace: 'tag', label: '标签', tags: tags.map((name) => ({ name, keyword: name })) }] : [],
    pages: 1,
  };
};
Park.register({
  i18n: {
    'zh-Hant': { 'CC 授权图片，支持搜索与单图原图': 'CC 授權圖片，支援搜尋與單圖原圖' },
    ja: { 'CC 授权图片，支持搜索与单图原图': 'CCライセンス画像。検索と単体画像の原寸表示に対応' },
    ko: { 'CC 授权图片，支持搜索与单图原图': 'CC 라이선스 이미지, 검색 및 원본 이미지 보기 지원' },
    en: { 'CC 授权图片，支持搜索与单图原图': 'CC-licensed images with search and originals' },
    es: { 'CC 授权图片，支持搜索与单图原图': 'Imágenes con licencia CC, con búsqueda y originales' },
    ru: { 'CC 授权图片，支持搜索与单图原图': 'Изображения по лицензии CC: поиск и оригиналы' },
    ar: { 'CC 授权图片，支持搜索与单图原图': 'صور بترخيص CC مع البحث والصور الأصلية' },
  },
  key: 'openverse', name: 'Openverse', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'comic', category: 'gallery', color: '#34A853',
  homepage: 'https://openverse.org/', description: 'CC 授权图片，支持搜索与单图原图',
  domains: ['openverse.org', 'api.openverse.org'],
  defaultFeed: 'latest', feeds: [{ key: 'latest', label: '最新' }],
  linkPatterns: ['openverse\\.org/image/([0-9a-f-]{36})'],
  idPattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
  async listing(params, page) {
    const data = await this.http.json(API, { params: { ...params, page_size: PAGE_SIZE, page: Math.max(1, Math.floor(Number(page) || 1)) } });
    if (!data || !Array.isArray(data.results)) throw Park.error('PARSE', 'Openverse 返回无效数据');
    const items = [];
    for (const row of data.results) { const item = itemOf(row); if (item) items.push(item); }
    // hasNext 按原始返回条数算（SVG 过滤后条数会变少，不能拿过滤后条数判断）
    return { items, page: Math.max(1, Math.floor(Number(page) || 1)), hasNext: data.results.length >= PAGE_SIZE && (Number(data.page_count) || 0) > Math.max(1, Math.floor(Number(page) || 1)) };
  },
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 Openverse 列表');
    // 只取 Flickr 摄影类：无过滤时列表多为 Wikimedia 的 SVG/徽标，其缩略图服务 424，封面全灭
    return this.listing({ source: 'flickr', category: 'photograph' }, req.page);
  },
  async search(req) {
    const keyword = String(req?.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    return this.listing({ q: keyword, source: 'flickr', category: 'photograph' }, req.page);
  },
  async detail(value) {
    const id = uuidOf(value);
    const row = await this.http.json(API + id + '/');
    if (String(row.filetype || '').toLowerCase() === 'svg') throw Park.error('UNSUPPORTED', '该图片为 SVG 格式，应用暂不支持显示');
    const item = itemOf(row);
    if (!item) throw Park.error('NOT_FOUND', '图片不存在');
    return { ...item, description: row.attribution ? String(row.attribution) : '', chapters: [{ id: '_', title: '原图', count: 1 }] };
  },
  async chapter(value) {
    const id = uuidOf(value);
    const row = await this.http.json(API + id + '/');
    if (String(row.filetype || '').toLowerCase() === 'svg') throw Park.error('UNSUPPORTED', '该图片为 SVG 格式，应用暂不支持显示');
    const full = typeof row.url === 'string' ? row.url : '';
    if (!/^https?:\/\//.test(full)) throw Park.error('NOT_FOUND', '图片不存在');
    return { pages: [{ url: full }] };
  },
});
})();
