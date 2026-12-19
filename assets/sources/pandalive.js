/* PandaLive 直播：热门直播列表来自站方 list.m3u（人工维护的人气榜），流为 AWS IVS 直播 m3u8。
   只读直播间列表与房间信息，不做推流；直播本身需真机实播验证。 */
Park.register({
  i18n: {
    "zh-Hant": {"韩国直播，按原站热门榜取房": "韓國直播，按原站熱門榜取房", "直播中": "直播中", "主播已下播或不存在": "主播已下播或不存在", "直播列表暂时是空的": "直播列表暫時是空的", "直播间暂无可用播放地址": "直播間暫無可用播放位址"},
    "ja": {"韩国直播，按原站热门榜取房": "韓国のライブ配信。原サイトの人気ランキングから取得", "直播中": "配信中", "主播已下播或不存在": "配信者はオフラインか存在しません", "直播列表暂时是空的": "ライブ一覧が現在空です", "直播间暂无可用播放地址": "再生可能なライブ配信がありません"},
    "ko": {"韩国直播，按原站热门榜取房": "한국 라이브. 원본 사이트 인기 목록에서 가져옴", "直播中": "방송 중", "主播已下播或不存在": "방송이 종료되었거나 존재하지 않습니다", "直播列表暂时是空的": "라이브 목록이 현재 비어 있습니다", "直播间暂无可用播放地址": "재생 가능한 라이브 방송이 없습니다"},
    "en": {"韩国直播，按原站热门榜取房": "Korean live streams from the site's popular list", "直播中": "Live now", "主播已下播或不存在": "Streamer is offline or does not exist", "直播列表暂时是空的": "The live list is currently empty", "直播间暂无可用播放地址": "No playable live stream is available"},
    "es": {"韩国直播，按原站热门榜取房": "Directos coreanos de la lista popular del sitio", "直播中": "En directo", "主播已下播或不存在": "El streamer está desconectado o no existe", "直播列表暂时是空的": "La lista de directos está vacía por ahora", "直播间暂无可用播放地址": "No hay un directo reproducible disponible"},
    "ru": {"韩国直播，按原站热门榜取房": "Корейские эфиры из популярного списка сайта", "直播中": "В эфире", "主播已下播或不存在": "Стример офлайн или не существует", "直播列表暂时是空的": "Список эфиров сейчас пуст", "直播间暂无可用播放地址": "Нет доступного потока"},
    "ar": {"韩国直播，按原站热门榜取房": "بث كوري مباشر من قائمة الموقع الرائجة", "直播中": "مباشر الآن", "主播已下播或不存在": "البث متوقف أو غير موجود", "直播列表暂时是空的": "قائمة البث فارغة حاليًا", "直播间暂无可用播放地址": "لا يوجد بث مباشر قابل للتشغيل"},
  },
  key: 'pandalive',
  name: 'PandaLive 直播',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  type: 'video',
  category: 'live',
  color: '#F97316',
  description: '韩国直播，按原站热门榜取房',
  homepage: 'https://5721004.xyz',
  domains: ['5721004.xyz'],
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: 'https://5721004.xyz' },
  defaultFeed: 'live',
  feeds: [{ key: 'live', label: '直播中' }],
  searchHint: '搜索主播名',
  LIST: 'https://5721004.xyz/player/list.m3u',
  API: 'https://5721004.xyz/player/api.php',
  PLAYER: 'https://5721004.xyz/player/pandalive.html',

  /* list.m3u 解析：#EXTINF:-1 ,<sid>,<显示名> 后跟一行 m3u8 地址；顺序即人气排名。
     去重键为播单地址；同名前缀撞房时用完整显示名区分，再撞加序号。 */
  parseList(text) {
    const rows = [];
    let curName = '';
    for (const raw of String(text || '').split('\n')) {
      const line = raw.trim();
      if (line.startsWith('#EXTINF')) {
        curName = line.split(',').slice(-1)[0].trim();
      } else if (line.startsWith('http') && curName) {
        const sid = curName.split('(')[0].trim() || curName;
        rows.push({ sid, name: curName, url: line });
        curName = '';
      }
    }
    const seenUrls = new Set(), used = new Map(), out = [];
    for (const row of rows) {
      if (seenUrls.has(row.url)) continue;
      seenUrls.add(row.url);
      let sid = row.sid;
      if (used.has(sid) && used.get(sid) !== row.name + '|' + row.url) {
        sid = row.name;
        if (used.has(sid) && used.get(sid) !== row.name + '|' + row.url) sid = row.name + '#' + (out.length + 1);
      }
      used.set(sid, row.name + '|' + row.url);
      out.push({ id: sid, name: row.name, url: row.url });
    }
    return out;
  },

  async fetchList() {
    const r = await this.http.get(this.LIST, { headers: { Referer: this.PLAYER } });
    if (!r.ok) throw Park.error('HTTP', '站点返回 HTTP {status}', { params: { status: r.status }, status: r.status });
    const rooms = this.parseList(r.body);
    if (!rooms.length) throw Park.error('PARSE', '直播列表暂时是空的');
    return rooms;
  },

  item(room) {
    return {
      id: room.id, title: room.name, cover: '',
      url: this.PLAYER, authors: [room.id.split('(')[0]],
      mediaKind: 'video', chapters: null,
    };
  },

  async feed(key, req = {}) {
    if (key !== 'live') throw Park.error('CONFIG', '未知直播列表');
    const rooms = await this.fetchList();
    return { items: rooms.map((r) => this.item(r)), page: 1, hasNext: false };
  },

  async search(req = {}) {
    const keyword = String(req.keyword || '').trim().toLowerCase();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const rooms = await this.fetchList();
    const items = rooms
      .filter((r) => r.name.toLowerCase().includes(keyword) || r.id.toLowerCase().includes(keyword))
      .map((r) => this.item(r));
    return { items, page: 1, hasNext: false };
  },

  shanghaiToday() {
    const d = new Date(Date.now() + 8 * 3600 * 1000);
    return d.toISOString().slice(0, 10).replace(/-/g, '');
  },

  async room(id) {
    const sid = String(id || '').trim();
    if (!sid) throw Park.error('NOT_FOUND', '主播已下播或不存在');
    try {
      const rooms = await this.fetchList();
      const found = rooms.find((r) => r.id === sid);
      if (found) return { title: found.name, author: found.id, url: found.url };
    } catch (_) { /* 列表失败时走单查回退 */ }
    // 不在热门榜：走站方 api.php 单查（需带 Referer）。
    const r = await this.http.get(this.API + '?id=' + encodeURIComponent(sid) + '&t=' + this.shanghaiToday(), {
      headers: { Referer: this.PLAYER },
    });
    if (!r.ok) throw Park.error('HTTP', '站点返回 HTTP {status}', { params: { status: r.status }, status: r.status });
    let data = null;
    try { data = typeof r.json === 'function' ? await r.json() : JSON.parse(r.body); }
    catch (_) { throw Park.error('PARSE', '直播数据无效'); }
    if (data && String(data.code) === '200' && data.url) {
      return { title: sid, author: sid, url: String(data.url) };
    }
    throw Park.error('NOT_FOUND', '主播已下播或不存在');
  },

  async detail(id) {
    const info = await this.room(id);
    return {
      id: String(id), title: info.title, cover: '',
      url: this.PLAYER, authors: [info.author],
      description: '', chapters: null, mediaKind: 'video',
    };
  },

  async videos(id) {
    const info = await this.room(id);
    if (!info.url) throw Park.error('UNSUPPORTED', '直播间暂无可用播放地址');
    return [{
      url: info.url, format: 'hls', label: '直播', preferred: true,
      headers: { Origin: 'https://5721004.xyz', Referer: this.PLAYER },
    }];
  },
});
