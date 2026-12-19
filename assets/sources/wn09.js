/* WN09 — 绅士漫画 (wn09.cfd)，MeiuPic 漫画站，与 WNACG 同族。
解析逻辑对照用户网站的 wn09 抓取器（personal-website/app/scrapers.py
的 _wn09_*：列表 /albums.html 与 /albums-index-page-{page}.html、
分类 /albums-index-cate-{cate}.html、详情 photos-index-aid-{aid}.html、
图片页 photos-item-aid-{chid}.html 的 mReader.initData page_url，
图片走 wnimg CDN、http 统一改 https）。
取资源走 App 原版站点的标准路子（对照 wnacg.js）：this.http.get +
this.http.ensureOk + Park.html.parse，失败用标准 error()/missing()，
不另起 HTTP 客户端。2026-12-14 实测验通：列表、分类、排行榜
（day/week/month/year）、站内搜索、详情、单话图片页、评论接口。 */
(function () {
const ORIGIN = 'https://www.wn09.cfd';
const CATEGORIES = [
['5', '同人誌'], ['1', '同人誌／漢化'], ['12', '同人誌／日語'], ['16', '同人誌／English'],
['2', 'CG畫集'], ['37', 'AI圖集'], ['22', '3D漫畫'], ['3', 'Cosplay'],
['6', '單行本'], ['9', '單行本／漢化'], ['13', '單行本／日語'], ['17', '單行本／English'],
['7', '雜誌&短篇'], ['10', '雜誌&短篇／漢化'], ['14', '雜誌&短篇／日語'], ['18', '雜誌&短篇／English'],
].map(([value, label]) => ({ value, label}));
const text = (node) => Park.html.text(node).replace(/\s+/g, ' ').trim();
const error = () => Park.error('PARSE', '站点返回了无效结果');
const missing = () => Park.error('NOT_FOUND', '内容不存在');
const idOf = (value) => {
const id = String(value?? '');
if (!/^\d{1,9}$/.test(id)) throw missing();
return id;
};
const imageUrl = (value, origin) => {
const raw = String(value || '').trim().replace(/^\/{2,}/, '//');
if (!raw) return '';
try {
const url = new URL(raw, origin);
if (!/^https?:$/.test(url.protocol)) return '';
url.protocol = 'https:';
return url.href;
} catch (_) { return '';}
};
const pageNumber = (url) => Number(/-page-(\d+)/.exec(url.pathname)?.[1] || url.searchParams.get('p') || url.searchParams.get('page') || 1);
const pageInfo = (doc, origin, page) => {
const links = [...doc.querySelectorAll('.paginator a[href]')].map((a) => new URL(a.getAttribute('href'), origin));
const next = links.find((url) => pageNumber(url) === page + 1);
const cursor = next? next.pathname + next.search: null;
return { page, hasNext:!!cursor, cursor};
};
const language = (category) => /漢化|汉化/.test(category)? 'chinese': /日語|日文/.test(category)? 'japanese': /English|英文/i.test(category)? 'english': '';

Park.register({
i18n: {
"zh-Hant": {"3D漫畫": "3D 漫畫", "AI圖集": "AI 圖集", "CG畫集": "CG 畫集", "今年": "今年", "同人誌": "同人誌", "同人誌／English": "同人誌／English", "同人誌／日語": "同人誌／日語", "同人誌／漢化": "同人誌／漢化", "單行本": "單行本", "單行本／English": "單行本／English", "單行本／日語": "單行本／日語", "單行本／漢化": "單行本／漢化", "可搜索作品名、作者；支持 tag:标签和编号直达。输入 tag:全彩 tag:原创 可同时匹配两个标签。": "可搜尋作品名、作者；支援 tag:標籤和編號直達。輸入 tag:全彩 tag:原創 可同時比對兩個標籤。", "汉化漫画与图集，支持多话合集": "漢化漫畫與圖集，支援多話合集", "绅士漫画": "紳士漫畫", "雜誌&短篇": "雜誌&短篇", "雜誌&短篇／English": "雜誌&短篇／English", "雜誌&短篇／日語": "雜誌&短篇／日語", "雜誌&短篇／漢化": "雜誌&短篇／漢化"},
"ja": {"3D漫畫": "3D 漫画", "AI圖集": "AI 画集", "CG畫集": "CG 画集", "今年": "今年", "同人誌": "同人誌", "同人誌／English": "同人誌（英語）", "同人誌／日語": "同人誌（日本語）", "同人誌／漢化": "同人誌（中国語翻訳）", "單行本": "単行本", "單行本／English": "単行本（英語）", "單行本／日語": "単行本（日本語）", "單行本／漢化": "単行本（中国語翻訳）", "可搜索作品名、作者；支持 tag:标签和编号直达。输入 tag:全彩 tag:原创 可同时匹配两个标签。": "作品名・作者で検索できます。tag:タグ によるタグ検索や番号による直接表示にも対応。tag:全彩 tag:原創 と入力すると両方のタグに一致します。", "汉化漫画与图集，支持多话合集": "中国語翻訳の漫画や画集。複数話をまとめた作品に対応", "绅士漫画": "紳士漫画", "雜誌&短篇": "雑誌・短編", "雜誌&短篇／English": "雑誌・短編（英語）", "雜誌&短篇／日語": "雑誌・短編（日本語）", "雜誌&短篇／漢化": "雑誌・短編（中国語翻訳）"},
"ko": {"3D漫畫": "3D 만화", "AI圖集": "AI 이미지 모음", "CG畫集": "CG 화집", "今年": "올해", "同人誌": "동인지", "同人誌／English": "동인지 (영어)", "同人誌／日語": "동인지 (일본어)", "同人誌／漢化": "동인지 (중국어 번역)", "單行本": "단행본", "單行本／English": "단행본 (영어)", "單行本／日語": "단행본 (일본어)", "單行本／漢化": "단행본 (중국어 번역)", "可搜索作品名、作者；支持 tag:标签和编号直达。输入 tag:全彩 tag:原创 可同时匹配两个标签。": "제목이나 작가로 검색할 수 있습니다. tag:태그 검색과 번호로 작품 바로 열기도 지원합니다. tag:全彩 tag:原創을 입력하면 두 태그를 모두 검색합니다.", "汉化漫画与图集，支持多话合集": "중국어 번역 만화와 화보를 제공하며, 여러 화 모음을 지원합니다", "绅士漫画": "WN09", "雜誌&短篇": "잡지·단편", "雜誌&短篇／English": "잡지·단편 (영어)", "雜誌&短篇／日語": "잡지·단편 (일본어)", "雜誌&短篇／漢化": "잡지·단편 (중국어 번역)"},
"en": {"3D漫畫": "3D comics", "AI圖集": "AI galleries", "CG畫集": "CG art collections", "今年": "This year", "同人誌": "Doujinshi", "同人誌／English": "Doujinshi (English)", "同人誌／日語": "Doujinshi (Japanese)", "同人誌／漢化": "Doujinshi (Chinese-translated)", "單行本": "Manga volumes", "單行本／English": "Manga volumes (English)", "單行本／日語": "Manga volumes (Japanese)", "單行本／漢化": "Manga volumes (Chinese-translated)", "可搜索作品名、作者；支持 tag:标签和编号直达。输入 tag:全彩 tag:原创 可同时匹配两个标签。": "Search by title or author; use tag:keyword for tags or a work number to open a work directly. Enter tag:全彩 tag:原創 to match both tags.", "汉化漫画与图集，支持多话合集": "Chinese-translated comics and galleries, with multi-chapter collections", "绅士漫画": "WN09", "雜誌&短篇": "Magazine one-shots", "雜誌&短篇／English": "Magazine one-shots (English)", "雜誌&短篇／日語": "Magazine one-shots (Japanese)", "雜誌&短篇／漢化": "Magazine one-shots (Chinese-translated)"},
"es": {"3D漫畫": "Cómics 3D", "AI圖集": "Galerías de IA", "CG畫集": "Colecciones de arte CG", "今年": "Este año", "同人誌": "Doujinshi", "同人誌／English": "Doujinshi (inglés)", "同人誌／日語": "Doujinshi (japonés)", "同人誌／漢化": "Doujinshi (traducidos al chino)", "單行本": "Tomos de manga", "單行本／English": "Tomos de manga (inglés)", "單行本／日語": "Tomos de manga (japonés)", "單行本／漢化": "Tomos de manga (traducidos al chino)", "可搜索作品名、作者；支持 tag:标签和编号直达。输入 tag:全彩 tag:原创 可同时匹配两个标签。": "Busca por título o autor; usa tag:etiqueta para buscar etiquetas o un número de obra para abrirla directamente. Escribe tag:全彩 tag:原創 para exigir ambas etiquetas.", "汉化漫画与图集，支持多话合集": "Cómics traducidos al chino y galerías, con colecciones de varios capítulos", "绅士漫画": "WN09", "雜誌&短篇": "Historias cortas de revista", "雜誌&短篇／English": "Historias cortas de revista (inglés)", "雜誌&短篇／日語": "Historias cortas de revista (japonés)", "雜誌&短篇／漢化": "Historias cortas de revista (traducidas al chino)"},
"ru": {"3D漫畫": "3D-комиксы", "AI圖集": "Галереи ИИ", "CG畫集": "Сборники CG-иллюстраций", "今年": "В этом году", "同人誌": "Додзинси", "同人誌／English": "Додзинси (английский)", "同人誌／日語": "Додзинси (японский)", "同人誌／漢化": "Додзинси (перевод на китайский)", "單行本": "Тома манги", "單行本／English": "Тома манги (английский)", "單行本／日語": "Тома манги (японский)", "單行本／漢化": "Тома манги (перевод на китайский)", "可搜索作品名、作者；支持 tag:标签和编号直达。输入 tag:全彩 tag:原创 可同时匹配两个标签。": "Ищите по названию или автору; используйте tag:тег для поиска по тегу или номер произведения для прямого открытия. Введите tag:全彩 tag:原創 для поиска по обоим тегам.", "汉化漫画与图集，支持多话合集": "Комиксы в переводе на китайский и галереи, сборники из нескольких глав", "绅士漫画": "WN09", "雜誌&短篇": "Журнальные короткие истории", "雜誌&短篇／English": "Журнальные короткие истории (английский)", "雜誌&短篇／日語": "Журнальные короткие истории (японский)", "雜誌&短篇／漢化": "Журнальные короткие истории (перевод на китайский)"},
"ar": {"3D漫畫": "قصص مصورة ثلاثية الأبعاد", "AI圖集": "معارض صور بالذكاء الاصطناعي", "CG畫集": "مجموعات رسومات CG", "今年": "هذا العام", "同人誌": "دوجينشي", "同人誌／English": "دوجينشي (الإنجليزية)", "同人誌／日語": "دوجينشي (اليابانية)", "同人誌／漢化": "دوجينشي (مترجم إلى الصينية)", "單行本": "مجلدات مانغا", "單行本／English": "مجلدات مانغا (الإنجليزية)", "單行本／日語": "مجلدات مانغا (اليابانية)", "單行本／漢化": "مجلدات مانغا (مترجمة إلى الصينية)", "可搜索作品名、作者；支持 tag:标签和编号直达。输入 tag:全彩 tag:原创 可同时匹配两个标签。": "ابحث بالعنوان أو المؤلف؛ استخدم tag:وسم للبحث بالوسوم أو رقم العمل لفتح العمل مباشرة. اكتب ‎tag:全彩 tag:原創‎ لمطابقة الوسمين.", "汉化漫画与图集，支持多话合集": "قصص مصورة مترجمة إلى الصينية ومعارض صور، مع مجموعات متعددة الفصول", "绅士漫画": "WN09", "雜誌&短篇": "قصص قصيرة من المجلات", "雜誌&短篇／English": "قصص قصيرة من المجلات (الإنجليزية)", "雜誌&短篇／日語": "قصص قصيرة من المجلات (اليابانية)", "雜誌&短篇／漢化": "قصص قصيرة من المجلات (مترجمة إلى الصينية)"},
},
key: 'wn09', name: '绅士漫画', version: '0.0.1', minAppVersion: '0.9.2', type: 'comic', category: 'doujin', color: '#C96A9E',
description: '汉化漫画与图集，支持多话合集',
homepage: 'https://www.wn09.cfd', language: 'multi',
domains: ['wn09.cfd'],
linkPatterns: [
'(?:^|[\\s:：（(>,;，；。?#])',
'(?:^|[\\s:：（(【<])(?:[Ww][Nn]09|[Ww][Nn][Aa][Cc][Gg]|[Ww][Nn])\\s*[-_:：#]?\\s*(\\d{1,9})(?!\\d)',
],
idPattern: '^(?:(?:[Ww][Nn]09|[Ww][Nn][Aa][Cc][Gg]|[Ww][Nn])\\s*)?(\\d{1,9})$',
idExample: 'WN09413333',
imageHeaders: { Referer: 'https://www.wn09.cfd/'},
network: { mode: 'native', headers: {
'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
}},
rankings: [{ key: 'ranking', label: '排行榜', category: 'doujin', metric: '站内热度', feed: 'ranking'}],
defaultFeed: 'ranking',
feeds: [
{ key: 'latest', label: '最新'},
{ key: 'ranking', label: '排行榜', options: [{ key: 'period', label: '周期', default: 'week', values: [
{ value: 'day', label: '今日'}, { value: 'week', label: '本周'}, { value: 'month', label: '本月'}, { value: 'year', label: '今年'},
]}]},
{ key: 'category', label: '分类', options: [{ key: 'category', label: '分类', default: '5', values: CATEGORIES}]},
],
searchHint: '可搜索作品名、作者；支持 tag:标签和编号直达。输入 tag:全彩 tag:原创 可同时匹配两个标签。',
searchFilters: [{ key: 'sort', label: '排序', default: 'create_time_DESC', values: [
{ value: 'create_time_DESC', label: '最新'}, { value: 'heat_day_DESC', label: '今日热门'},
{ value: 'heat_week_DESC', label: '本周热门'}, { value: 'heat_month_DESC', label: '本月热门'}, { value: 'heat_year_DESC', label: '今年'},
]}],

async init() {
this.pageCache = new Map();
this.pageRequests = new Map();
this.thumbSizes = new Map();
},

async request(path, parse) {
if (!path.startsWith('/') || path.startsWith('//')) throw error();
const res = await this.http.get(ORIGIN + path, { timeout: 12000, headers: { Referer: ORIGIN + '/'}});
this.http.ensureOk(res);
return parse(String(res.body), ORIGIN);
},

async document(path) {
return this.request(path, (html, origin) => {
const doc = Park.html.parse(html);
const id = /^\/photos-index-.*?aid-(\d+)/.exec(path)?.[1];
if (id) {
const labels = [...doc.querySelectorAll('.uwconn label')].map(text);
if (!doc.querySelector('.userwrap h2') ||!labels.some((label) => new RegExp(`\\bwnacg${id}(?!\\d)`, 'i').test(label))) throw missing();
}
if (!doc.querySelector('.gallary_wrap,.userwrap,.sr_compact')) throw error();
return { doc, origin};
});
},

parseList(doc, origin, page) {
const items = [];
const seen = new Set();
for (const card of doc.querySelectorAll('.gallary_item')) {
const anchor = card.querySelector('.title a[href]');
const id = /\/photos-index-aid-(\d+)\.html/.exec(anchor?.getAttribute('href') || '')?.[1];
if (!id || seen.has(id)) continue;
seen.add(id);
const img = card.querySelector('.pic_box img');
const info = text(card.querySelector('.info_col'));
const categoryId = /\bcate-(\d+)\b/.exec(card.querySelector('.pic_box')?.className || '')?.[1];
const category = CATEGORIES.find((c) => c.value === categoryId)?.label || '';
items.push({
id, title: text(anchor), cover: imageUrl(img?.getAttribute('data-original') || img?.getAttribute('src'), origin),
pages: Number(/(\d+)\s*張圖片/.exec(info)?.[1]) || undefined,
uploaded: /\d{4}-\d{2}-\d{2}/.exec(info)?.[0] || '',
category, language: language(category), badge: text(card.querySelector('.sr_ctag')),
});
}
return { items,...pageInfo(doc, origin, page)};
},

async feed(key, { page = 1, cursor, options = {}} = {}) {
let path;
if (key === 'ranking') {
const period = ['day', 'week', 'month', 'year'].includes(options.period)? options.period: 'week';
path = `/albums-favorite_ranking-page-${page}-type-${period}.html`;
} else if (key === 'category') {
const category = CATEGORIES.some((c) => c.value === String(options.category))? String(options.category): '5';
path = page === 1? `/albums-index-cate-${category}.html`: `/albums-index-page-${page}-cate-${category}.html`;
} else {
path = page === 1? '/albums.html': `/albums-index-page-${page}.html`;
}
if (cursor && page > 1) path = cursor;
const { doc, origin} = await this.document(path);
return this.parseList(doc, origin, page);
},

async search({ keyword = '', page = 1, cursor, filters = {}}) {
const query = keyword.trim();
if (!query) return this.feed('latest', { page, cursor});
let path;
const terms = query.split(/\s+/);
const sort = this.searchFilters[0].values.some((v) => v.value === filters.sort)? filters.sort: 'create_time_DESC';
if (terms.length > 1 && terms.every(term => /^tag:[^\s,"，]+$/iu.test(term))) {
const names = terms.map(term => term.slice(4)).join(',');
path = `/search/index.php?q=*&f=_all&s=${sort}&syn=yes&tag=${encodeURIComponent(names)}&p=${page}`;
} else if (/^tag:/i.test(query)) {
const tag = query.slice(4).trim().replace(/^"(.*)"$/, '$1');
if (!tag) return { items: [], page, hasNext: false};
path = `/albums-index-page-${page}-tag-${encodeURIComponent(tag)}.html`;
} else {
path = `/search/?q=${encodeURIComponent(query)}&f=_all&s=${sort}&syn=yes&p=${page}`;
}
const { doc, origin} = await this.document(cursor && page > 1? cursor: path);
return this.parseList(doc, origin, page);
},

thumbs(doc, origin, offset = 0) {
return [...doc.querySelectorAll('.gallary_item')].map((card, index) => {
const img = card.querySelector('.pic_box img');
return { url: imageUrl(img?.getAttribute('data-original') || img?.getAttribute('src'), origin), index: offset + index};
}).filter((img) => img.url);
},

async comments(value, req = {}) {
const id = idOf(value), page = Math.max(1, Math.floor(Number(req.page) || 1));
if (req.parentId) throw Park.error('UNSUPPORTED', '此内容暂不支持评论');
const sort = req.sort === 'new'? 'new': 'hot';
const {doc, origin} = await this.request(`/?ctl=comment&act=frag&aid=${id}&sort=${sort}&page=${page}`,
(html, origin) => {
const doc = Park.html.parse(html);
if (!doc.querySelector('.plItem,.plEmpty')) throw Park.error('PARSE', '评论数据无效');
return {doc, origin};
});
const parse = (row, parentId) => {
const cid = row.getAttribute('data-id'), content = row.querySelector('.plText');
if (!/^\d+$/.test(cid || '') ||!content) throw Park.error('PARSE', '评论数据无效');
const replies = parentId? []: [...row.querySelectorAll('.plReplies.plRe')].map(r => parse(r, cid)).filter(c => c.body.length);
return {id: cid, parentId, author: {name: text(row.querySelector('.plName')),
avatar: Park.comments.url(row.querySelector('.plAv,.plReAv')?.getAttribute('src'), origin) || undefined},
body: Park.comments.html(content.innerHTML, origin), date: text(row.querySelector('.plTime')),
likes: Number(text(row.querySelector('.plUp i'))) || 0, replies, replyCount: replies.length};
};
const rows = [...doc.querySelectorAll('.plItem')];
return {items: rows.map(row => parse(row)).filter(c => c.body.length), hasNext: rows.length === 10,
sorts: [{value: 'hot', label: '热门'}, {value: 'new', label: '最新'}]};
},

async detail(value) {
const id = idOf(value);
const path = `/photos-index-aid-${id}.html?order=asc&mode=list`;
const { doc, origin} = await this.document(path);
const heading = doc.querySelector('.userwrap h2');
const info = doc.querySelector('.uwconn');
const labels = [...(info?.querySelectorAll('label') || [])].map(text);
const category = labels.find((s) => s.startsWith('分類：'))?.replace(/^分類：/, '') || '';
const pages = Number(/頁數：(\d+)/.exec(labels.join(' '))?.[1]) || undefined;
const totalChapters = Number(/章節：(\d+)/.exec(labels.join(' '))?.[1]) || 0;
let chapters = null;
if (doc.querySelector('#sr_pub')) {
const collected = new Map();
let current = { doc, origin};
let page = 1;
const visited = new Set();
while (true) {
const before = collected.size;
for (const a of current.doc.querySelectorAll('a[data-chid]')) {
const chapterId = idOf(a.getAttribute('data-chid'));
collected.set(chapterId, { id: chapterId, title: text(a)});
}
if (collected.size === before) throw error();
const next = pageInfo(current.doc, current.origin, page).cursor;
if (!next) break;
if (visited.has(next)) throw error();
visited.add(next);
const nextUrl = new URL(next, origin);
nextUrl.searchParams.set('order', 'asc');
nextUrl.searchParams.set('mode', 'list');
current = await this.document(nextUrl.pathname + nextUrl.search);
page++;
}
chapters = [...collected.values()];
if (totalChapters && chapters.length!== totalChapters) throw error();
}
const tags = [...doc.querySelectorAll('.addtags a.tagshow[href]')].map((a) => {
const name = text(a), keyword = 'tag:' + name;
return { name, keyword, searchTerm: /^[^\s,"，]+$/u.test(name)? keyword: undefined};
});
const thumbnails = chapters? []: this.thumbs(doc, origin);
if (thumbnails.length) this.thumbSizes.set(id, thumbnails.length);
return {
id, title: text(heading), url: `${origin}/photos-index-aid-${id}.html`,
cover: imageUrl(doc.querySelector('.uwthumb img')?.getAttribute('src'), origin),
category, language: language(category), pages, chapters, singleChapterId: chapters? null: id, authors: [],
description: text(info?.querySelector('p')).replace(/^簡介：/, ''),
uploader: text(doc.querySelector('.uwuinfo a[href*="albums-user"]')),
tags: tags.length? [{ namespace: 'tag', label: '标签', tags}]: [],
thumbnails, thumbnailsTotal: chapters? 0: pages,
};
},

async thumbnails(value, page) {
const id = idOf(value);
const { doc, origin} = await this.document(`/photos-index-page-${page + 1}-aid-${id}.html`);
return { thumbnails: this.thumbs(doc, origin, page * (this.thumbSizes.get(id) || 12)),...pageInfo(doc, origin, page + 1)};
},

async imagePages(value, refresh = false) {
const id = idOf(value);
if (this.pageRequests.has(id)) return this.pageRequests.get(id);
const cached = this.pageCache.get(id);
if (!refresh && cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.pages;
const pending = this.request(`/photos-item-aid-${id}.html`, (script, origin) => {
const call = /\bmReader\.initData\(\s*\{/.exec(script);
if (!call) throw error();
const start = call.index + call[0].length - 1;
let end = start, depth = 0, quoted = false, escaped = false;
for (; end < script.length; end++) {
const ch = script[end];
if (quoted) {
if (escaped) escaped = false;
else if (ch === '\\') escaped = true;
else if (ch === '"') quoted = false;
} else if (ch === '"') quoted = true;
else if (ch === '{') depth++;
else if (ch === '}' && --depth === 0) break;
}
if (depth!== 0 || quoted) throw error();
const raw = script.slice(start, end + 1);
let data;
try {
// 站点返回的 JavaScript 数组带尾随逗号，先去掉再解析，引用文本原样保留。
data = JSON.parse(raw.replace(/"(?:[^"\\]|\\.)*"|,\s*(?=[}\]])/g, (token) => token.startsWith('"')? token: ''));
} catch (_) { throw error();}
if (!Array.isArray(data.page_url) ||!data.page_url.length) throw missing();
return data.page_url.map((rawUrl, index) => {
const url = imageUrl(rawUrl, origin);
if (!url) throw error();
const size = data.page_size?.[index];
return { url, headers: { Referer: origin + '/'}, width: Number(size?.[0]) || undefined, height: Number(size?.[1]) || undefined, cacheKey: `wn09:${id}:${index}`};
});
});
this.pageRequests.set(id, pending);
try {
const pages = await pending;
this.pageCache.delete(id);
this.pageCache.set(id, { at: Date.now(), pages});
while (this.pageCache.size > 8) this.pageCache.delete(this.pageCache.keys().next().value);
return pages;
} finally { this.pageRequests.delete(id);}
},

async chapter(id, chapterId) {
const aid = idOf(chapterId || id);
const pages = await this.imagePages(aid);
return { pages: pages.map((page, index) => ({ token: String(index), width: page.width, height: page.height, cacheKey: page.cacheKey}))};
},

async resolveImage({ id, chapterId, index, token, retry = 0}) {
const page = Number(token?? index);
if (!Number.isInteger(page) || page < 0) throw missing();
const pages = await this.imagePages(chapterId || id, retry > 0);
if (!pages[page]) throw missing();
return pages[page];
},
});
})();

// 更新订阅维度由本站插件声明，保留原有浏览入口。
Park.enableUpdateSubscriptions(Park.__pending, {"dimensions":[{"key":"search","label":"搜索关键词","hint":"输入作品、作者或话题关键词"},{"key":"filter","label":"标签或作者筛选","hint":"从详情页标签菜单添加"},{"key":"work","label":"作品连载","hint":"作品编号或详情链接"}]});
