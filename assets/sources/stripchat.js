(function () {
'use strict';
const SITE = 'https://zh.stripchat.com';
const API = SITE + '/api/front/v2/models?primaryTag=girls';
const PAGE_SIZE = 20;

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

const firstArray = (value, depth = 0) => {
  if (Array.isArray(value)) {
    // Stripchat API nests models under blocks[].models — flatten those.
    const flat = [];
    for (const el of value) {
      if (el && typeof el === 'object' && Array.isArray(el.models)) flat.push(...el.models);
    }
    if (flat.length) return flat;
    return value;
  }
  if (!value || typeof value !== 'object' || depth > 4) return [];
  for (const key of ['models', 'data', 'result', 'items', 'list', 'blocks']) {
    const found = firstArray(value[key], depth + 1);
    if (found.length) return found;
  }
  return [];
};

const firstValue = (obj, keys) => {
  for (const key of keys) {
    const value = obj && obj[key];
    if (typeof value === 'string' && value) return value;
  }
  return '';
};

const parseModels = (payload) => {
  const out = [];
  const seen = new Set();

  for (const model of firstArray(payload)) {
    if (!model || typeof model !== 'object') continue;

    const username = firstValue(model, ['username', 'userName', 'slug', 'nickname']);
    const name = firstValue(model, ['displayName', 'nickname', 'username', 'userName']);
    if (!username || !name) continue;

    const rawUrl = firstValue(model, ['link', 'url']) || '/' + encodeURIComponent(username);
    const url = absUrl(rawUrl);
    if (!url || seen.has(url)) continue;

    const cover = absUrl(firstValue(model, [
      'previewUrl', 'preview', 'previewUrlThumbSmall', 'previewUrlThumbBig',
      'snapshotUrl', 'thumbnailUrl', 'avatarUrl', 'imageUrl',
    ]));
    seen.add(url);
    out.push({
      id: String(model.id || username),
      title: name,
      cover,
      url,
      mediaKind: 'video',
    });
  }
  return out;
};

const pageItems = (items, page) => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

const detailFallback = (id) => ({
  id,
  title: id,
  cover: '',
  url: absUrl('/' + encodeURIComponent(id)),
  authors: [],
  mediaKind: 'video',
});

Park.register({
  i18n: {
    'zh-Hant': { '直播房间列表，支援最新直播': '直播房間列表，支援最新直播' },
    ja: { '直播房间列表，支持最新直播': 'ライブ配信ルーム一覧。最新ライブに対応' },
    ko: { '直播房间列表，支持最新直播': '라이브 방송 방 목록, 최신 방송 지원' },
    en: { '直播房间列表，支持最新直播': 'Live room listings with the latest broadcasts' },
    es: { '直播房间列表，支持最新直播': 'Lista de salas en directo con las emisiones más recientes' },
    ru: { '直播房间列表，支持最新直播': 'Список комнат с прямыми трансляциями и новейшие эфиры' },
    ar: { '直播房间列表，支持最新直播': 'قائمة غرف البث المباشر مع أحدث البثوث' },
  },
  key: 'stripchat',
  name: 'Stripchat',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  apiVersion: 2,
  type: 'video',
  category: 'adult',
  color: '#ff5722',
  homepage: SITE + '/',
  description: '直播房间列表，支持最新直播',
  domains: ['stripchat.com'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],
  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知 feed: ' + key);
    const page = pageOf(req && req.page);
    const payload = await this.http.json(API);
    const allItems = parseModels(payload);
    return {
      items: pageItems(allItems, page),
      page,
      hasNext: page * PAGE_SIZE < allItems.length,
    };
  },
  async detail(value) {
    const id = String(value || '');
    const fallback = detailFallback(id);
    try {
      const payload = await this.http.json(API);
      const item = parseModels(payload).find((entry) => entry.id === id);
      if (item) return { ...item, authors: [] };
    } catch (_) {}
    return fallback;
  },
});
})();
