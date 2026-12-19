(function () {
'use strict';
const SITE = 'https://5721004.xyz';
const PAGE = 20;
const SEASONS = [
  ['bu', 'JinriCP 第一季'], ['s2', 'JinriCP 第二季'], ['s3', 'JinriCP 第三季'],
  ['s4', 'JinriCP 第四季'], ['s5', 'JinriCP 第五季'], ['s6', 'JinriCP 第六季'],
  ['pc', 'PandaClass 第一季'], ['pc2', 'PandaClass 第二季'], ['pc3', 'PandaClass 第三季'],
  ['pc4', 'PandaClass 第四季'], ['pc5', 'PandaClass 第五季'], ['pc6', 'PandaClass 第六季'],
  ['pc7', 'PandaClass 第七季'],
];
const SEASON_LABEL = Object.fromEntries(SEASONS);
const pageOf = (value) => Math.max(1, Math.floor(Number(value) || 1));
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
// 文件夹名 -> 可排序日期 YYYYMMDD（无年份信息的按本季处理）。
const episodeDate = (season, folder) => {
  const f = String(folder || '').trim();
  let m = /(20\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/.exec(f);
  if (m) return m[1] + String(Number(m[2])).padStart(2, '0') + String(Number(m[3])).padStart(2, '0');
  m = /(20\d{6})/.exec(f);
  if (m) return m[1];
  m = /^(\d{1,2})\.(\d{1,2})(?:-\d+)?/.exec(f);
  if (m && season === 'bu') return '2024' + String(Number(m[1])).padStart(2, '0') + String(Number(m[2])).padStart(2, '0');
  return '';
};
const monthDay = (folder) => {
  const m = /^(\d{1,2})\.(\d{1,2})(?:-\d+)?/.exec(String(folder || '').trim());
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
};
// 季页：期目是 href="/<季>/?/<文件夹>/" 的链接；pic/preview 是保留目录，不是期目。
// 封面是季页里 src="/<季>/pic/<日期>[-N].jpg" 的缩略图，按（日期，序号）配给同日期的期目。
const parseSeason = (season, html) => {
  const esc = season.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const folders = [];
  const seen = new Set();
  const fre = new RegExp('href="/' + esc + '/\\?/([^"/]+)/"', 'g');
  let m;
  while ((m = fre.exec(html || '')) !== null) {
    let f = '';
    try { f = decodeURIComponent(m[1]); } catch (_) { f = m[1]; }
    f = clean(f);
    if (!f || /^(pic|preview)$/i.test(f) || seen.has(f)) continue;
    seen.add(f);
    folders.push(f);
  }
  const pics = new Map();
  const pre = new RegExp('src="/' + esc + '/pic/([^"]+)"', 'g');
  while ((m = pre.exec(html || '')) !== null) {
    const pm = /(20\d{6})(?:-(\d+))?\./.exec(m[1]);
    if (!pm) continue;
    const key = pm[1] + ':' + (pm[2] ? Number(pm[2]) : 0);
    if (!pics.has(key)) pics.set(key, SITE + '/' + season + '/pic/' + m[1]);
  }
  const eps = folders.map((folder) => ({ season, folder, date: episodeDate(season, folder), cover: '' }));
  const counts = {};
  for (const e of eps) { if (e.date) counts[e.date] = (counts[e.date] || 0) + 1; }
  const seenDate = {};
  for (const e of eps) {
    if (!e.date) continue;
    seenDate[e.date] = (seenDate[e.date] || 0) + 1;
    const idx = seenDate[e.date];
    e.cover = pics.get(e.date + ':' + idx) || '';
    if (!e.cover && counts[e.date] === 1) {
      e.cover = pics.get(e.date + ':0') || '';
      if (!e.cover) {
        for (const [k, u] of pics) { if (k.startsWith(e.date + ':')) { e.cover = u; break; } }
      }
    }
  }
  // 季内按日期倒序、无日期的排在季内顶部附近，文件夹再按（月，日）排。
  const anchor = eps.reduce((a, e) => (e.date > a ? e.date : a), '');
  eps.sort((a, b) => {
    const da = a.date || anchor, db = b.date || anchor;
    if (da !== db) return db < da ? -1 : 1;
    const [am, ad] = monthDay(a.folder), [bm, bd] = monthDay(b.folder);
    if (am !== bm) return bm - am;
    if (ad !== bd) return bd - ad;
    return b.folder < a.folder ? -1 : 1;
  });
  return eps;
};
const parseId = (value) => {
  const m = /^([A-Za-z0-9]+):(.+)$/.exec(String(value || '').trim());
  if (!m || !SEASON_LABEL[m[1]]) throw Park.error('NOT_FOUND', '期目编号无效');
  return { season: m[1], folder: m[2] };
};
const partLabel = (filename, idx) => {
  let m = /-(\d{3})\.m3u8$/.exec(filename);
  if (m) return '第' + Number(m[1]) + '部分';
  m = /_(\d{2})(\d{2})_/.exec(filename);
  if (m) return m[1] + ':' + m[2];
  return '第' + (idx + 1) + '部分';
};
// 期目页：分段是 data-sort-name="<文件名>.m3u8"，回退抓 href="….m3u8"；
// 分段地址 = /<季>/<文件夹>/<编码后的文件名>。
const extractParts = (season, folder, html) => {
  const names = [];
  const re1 = /data-sort-name="([^"]+\.m3u8)"/g;
  let m;
  while ((m = re1.exec(html || '')) !== null) { if (!names.includes(m[1])) names.push(m[1]); }
  if (!names.length) {
    const re2 = /href="([^"]+\.m3u8)(?:[?#][^"]*)?"/g;
    while ((m = re2.exec(html || '')) !== null) {
      const fn = m[1].split('?')[0].split('#')[0].split('/').pop();
      if (fn && fn.endsWith('.m3u8') && !names.includes(fn)) names.push(fn);
    }
  }
  names.sort();
  const base = SITE + '/' + season + '/' + encodeURIComponent(folder) + '/';
  return names.map((n, i) => ({ id: n, title: partLabel(n, i), url: base + encodeURIComponent(n) }));
};
Park.register({
  i18n: {
    'zh-Hant': { 'JinriCP / PandaClass 录播，按季分期、分段播放': 'JinriCP / PandaClass 錄播，按季分期、分段播放' },
    ja: { 'JinriCP / PandaClass 录播，按季分期、分段播放': 'JinriCP / PandaClass 録画。シーズン・回・パート別に再生' },
    ko: { 'JinriCP / PandaClass 录播，按季分期、分段播放': 'JinriCP / PandaClass 녹화, 시즌·회차·파트별 재생' },
    en: { 'JinriCP / PandaClass 录播，按季分期、分段播放': 'JinriCP / PandaClass recordings, by season, episode and part' },
    es: { 'JinriCP / PandaClass 录播，按季分期、分段播放': 'Grabaciones de JinriCP / PandaClass por temporada, episodio y parte' },
    ru: { 'JinriCP / PandaClass 录播，按季分期、分段播放': 'Записи JinriCP / PandaClass: по сезонам, выпускам и частям' },
    ar: { 'JinriCP / PandaClass 录播，按季分期、分段播放': 'تسجيلات JinriCP / PandaClass حسب الموسم والحلقة والجزء' },
  },
  key: 'jinricp', name: 'JinriCP 录播', version: '0.0.1', minAppVersion: '0.9.2', apiVersion: 2,
  type: 'video', category: 'recording', color: '#7C3AED',
  homepage: SITE + '/', description: 'JinriCP / PandaClass 录播，按季分期、分段播放',
  domains: ['5721004.xyz'],
  imageHeaders: { Referer: SITE + '/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: SITE },
  defaultFeed: 'pc7',
  feeds: SEASONS.map(([k, label]) => ({ key: k, label })),
  linkPatterns: ['5721004\\.xyz/([A-Za-z0-9]+)/\\?/([^/"?#]+)/'],
  idPattern: '^[A-Za-z0-9]+:.+$',
  async feed(key, req) {
    if (!SEASON_LABEL[key]) throw Park.error('CONFIG', '未知 JinriCP 季');
    const page = pageOf(req.page);
    const r = this.http.ensureOk(await this.http.get(SITE + '/' + key + '/'));
    const eps = parseSeason(key, r.body);
    if (page <= 1 && !eps.length) throw Park.error('PARSE', 'JinriCP 季页没有解析到期目');
    const chunk = eps.slice((page - 1) * PAGE, page * PAGE);
    return {
      items: chunk.map((e) => ({
        id: e.season + ':' + e.folder, title: e.folder, cover: e.cover,
        authors: [SEASON_LABEL[e.season]], url: SITE + '/' + e.season + '/?/' + encodeURIComponent(e.folder) + '/',
 mediaKind: 'video',
      })),
      page, hasNext: page * PAGE < eps.length,
    };
  },
  // 本站没有站内搜索接口（季页就是全部目录），故不声明 search。
  async detail(id) {
    const { season, folder } = parseId(id);
    const url = SITE + '/' + season + '/?/' + encodeURIComponent(folder) + '/';
    const r = this.http.ensureOk(await this.http.get(url));
    const parts = extractParts(season, folder, r.body);
    return {
      id: season + ':' + folder, title: folder, cover: '',
      authors: [SEASON_LABEL[season]], url,
      chapters: parts.length ? parts.map((p) => ({ id: p.id, title: p.title })) : null,
      singleChapterId: parts.length ? undefined : '_',
    };
  },
  async videos(id, episodeId) {
    const { season, folder } = parseId(id);
    const url = SITE + '/' + season + '/?/' + encodeURIComponent(folder) + '/';
    const r = this.http.ensureOk(await this.http.get(url));
    const parts = extractParts(season, folder, r.body);
    if (!parts.length) throw Park.error('UNSUPPORTED', '这期没有可播的分段');
    const part = parts.find((p) => p.id === episodeId) || parts[0];
    return [{ url: part.url, format: 'hls', label: part.title, quality: 0,
      preferred: true, headers: { Referer: url } }];
  },
});
})();
