/* Gameossip：Next.js 漫画站，列表与详情数据嵌在 RSC（Flight）分块里解析。 */
Park.register({
  i18n: {
    "zh-Hant": {"漫画列表没有解析到数据": "漫畫列表沒有解析到資料", "漫画页面没有解析到图片": "漫畫頁面沒有解析到圖片", "本站点暂无搜索入口": "本站點暫無搜尋入口", "最新": "最新", "漫画站，按原站浏览页与章节取图": "漫畫站，按原站瀏覽頁與章節取圖"},
    "ja": {"漫画列表没有解析到数据": "漫画リストを解析できませんでした", "漫画页面没有解析到图片": "漫画ページから画像を解析できませんでした", "本站点暂无搜索入口": "このサイトに検索機能はありません", "最新": "最新", "漫画站，按原站浏览页与章节取图": "漫画サイト。原サイトの閲覧ページとチャプターから画像を取得"},
    "ko": {"漫画列表没有解析到数据": "만화 목록을 파싱하지 못했습니다", "漫画页面没有解析到图片": "만화 페이지에서 이미지를 파싱하지 못했습니다", "本站点暂无搜索入口": "이 사이트에는 검색 기능이 없습니다", "最新": "최신", "漫画站，按原站浏览页与章节取图": "만화 사이트. 원본 사이트의 탐색 페이지와 챕터에서 이미지를 가져옵니다"},
    "en": {"漫画列表没有解析到数据": "Could not parse the comic list", "漫画页面没有解析到图片": "Could not parse images from the comic page", "本站点暂无搜索入口": "This site has no search", "最新": "Latest", "漫画站，按原站浏览页与章节取图": "Comic site. Images come from the site's browse page and chapters"},
    "es": {"漫画列表没有解析到数据": "No se pudo analizar la lista de cómics", "漫画页面没有解析到图片": "No se pudo analizar las imágenes de la página del cómic", "本站点暂无搜索入口": "Este sitio no tiene búsqueda", "最新": "Recientes", "漫画站，按原站浏览页与章节取图": "Sitio de cómics. Las imágenes provienen de la página de exploración y los capítulos del sitio"},
    "ru": {"漫画列表没有解析到数据": "Не удалось разобрать список комиксов", "漫画页面没有解析到图片": "Не удалось разобрать изображения страницы комикса", "本站点暂无搜索入口": "На этом сайте нет поиска", "最新": "Новые", "漫画站，按原站浏览页与章节取图": "Сайт комиксов. Изображения берутся со страницы обзора и из глав сайта"},
    "ar": {"漫画列表没有解析到数据": "تعذّر تحليل قائمة القصص المصورة", "漫画页面没有解析到图片": "تعذّر تحليل الصور من صفحة القصة المصورة", "本站点暂无搜索入口": "لا يحتوي هذا الموقع على بحث", "最新": "الأحدث", "漫画站，按原站浏览页与章节取图": "موقع قصص مصورة. الصور من صفحة التصفح والفصول في الموقع الأصلي"},
  },
  key: 'gameossip',
  name: 'Gameossip',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  type: 'comic',
  category: 'doujin',
  color: '#6D28D9',
  description: '漫画站，按原站浏览页与章节取图',
  homepage: 'https://gameossip.com',
  domains: ['gameossip.com'],
  imageHeaders: { Referer: 'https://gameossip.com/' },
  linkPatterns: ['gameossip\\.com/comic/([A-Za-z0-9_-]+)'],
  idPattern: '^[A-Za-z0-9_-]{1,128}$',
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],
  BASE: 'https://gameossip.com',
  IMG: 'https://img.gameossip.com',

  page(value) { return Math.max(1, Math.floor(Number(value) || 1)); },

  /* 按平衡括号从 text[start] 处切出一个 JSON 值并解析；字符串值同样处理。 */
  jsonSlice(text, start) {
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') {
          inStr = false;
          if (depth === 0) {
            try { return JSON.parse(text.slice(start, i + 1)); } catch (_) { return null; }
          }
        }
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === '{' || ch === '[') depth++;
      else if (ch === '}' || ch === ']') {
        depth--;
        if (depth === 0) {
          try { return JSON.parse(text.slice(start, i + 1)); } catch (_) { return null; }
        }
        if (depth < 0) return null;
      }
    }
    return null;
  },

  jsonAfter(text, key) {
    const idx = text.indexOf('"' + key + '":');
    if (idx < 0) return null;
    let j = idx + key.length + 3;
    while (j < text.length && (text[j] === ' ' || text[j] === '\t')) j++;
    if (j >= text.length) return null;
    const ch = text[j];
    if (ch === '{' || ch === '[' || ch === '"') return this.jsonSlice(text, j);
    const m = /^(true|false|null|-?\d+(?:\.\d+)?)/.exec(text.slice(j));
    return m ? JSON.parse(m[1]) : null;
  },

  /* Next.js RSC Flight 分块还原成纯文本：字符串分块 JSON 解码，对象分块转 JSON 文本。 */
  rscText(html) {
    const out = [];
    for (const m of html.matchAll(/self\.__next_f\.push\(\[\d+,/g)) {
      const start = m.index + m[0].length;
      if (html[start] === '{') {
        const v = this.jsonSlice(html, start);
        if (v !== null && v !== undefined) out.push(JSON.stringify(v));
      }
    }
    for (const m of html.matchAll(/self\.__next_f\.push\(\[\d+,"((?:[^"\\]|\\.)*)"\]\)/g)) {
      try { out.push(JSON.parse('"' + m[1] + '"')); }
      catch (_) { out.push(m[1]); }
    }
    return out.join('\n');
  },

  async getPage(path) {
    const r = await this.http.get(this.BASE + path, { headers: { Referer: this.BASE + '/' } });
    if (r.status === 404) throw Park.error('NOT_FOUND', '漫画不存在');
    if (!r.ok) throw Park.error('HTTP', '站点返回 HTTP {status}', { params: { status: r.status }, status: r.status });
    return r.body;
  },

  comicItem(c) {
    const slug = String(c.slug || c.id || '');
    if (!slug) return null;
    const title = String(c.title || '').trim();
    if (!title) return null;
    return {
      id: slug, title,
      authors: c.author ? [String(c.author)] : [],
      cover: String(c.cover_url || ''),
      url: this.BASE + '/comic/' + slug,
      mediaKind: 'comic', chapters: null,
    };
  },

  async feed(key, req = {}) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知漫画列表');
    const page = this.page(req.page);
    const html = await this.getPage(page <= 1 ? '/browse' : '/browse?page=' + page);
    const comics = this.jsonAfter(this.rscText(html), 'comics');
    if (!Array.isArray(comics) || !comics.length) throw Park.error('PARSE', '漫画列表没有解析到数据');
    const items = comics.map((c) => this.comicItem(c)).filter(Boolean);
    if (!items.length) throw Park.error('PARSE', '漫画列表没有解析到数据');
    return { items, page, hasNext: items.length > 0 };
  },

  async detail(id) {
    const slug = String(id || '').trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(slug)) throw Park.error('NOT_FOUND', '漫画不存在');
    const html = await this.getPage('/comic/' + slug);
    const txt = this.rscText(html);
    const doc = Park.html.parse(html);
    let title = '';
    const titleEl = doc.querySelector('title');
    if (titleEl) title = Park.html.text(titleEl).split(/\s[-|]\s/)[0].trim();
    if (!title) {
      const comics = this.jsonAfter(txt, 'comics');
      if (Array.isArray(comics) && comics[0]) title = String(comics[0].title || '');
    }
    if (!title) throw Park.error('NOT_FOUND', '漫画不存在');
    const mu = /img\.gameossip\.com\/comics\/([A-Za-z0-9-]+)\/cover\.webp/.exec(txt + html);
    const uuid = mu ? mu[1] : '';
    const chapters = this.jsonAfter(txt, 'chapters');
    const list = [];
    if (Array.isArray(chapters)) {
      const sorted = chapters.filter((c) => c && typeof c === 'object')
        .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
      sorted.forEach((ch, i) => {
        const cid = String(ch.id || '');
        if (!cid) return;
        list.push({ id: cid, title: String(ch.title || '') || ('第 ' + (i + 1) + ' 话') });
      });
    }
    let author = '';
    const av = this.jsonAfter(txt, 'author');
    if (typeof av === 'string') author = av.trim();
    else if (av && typeof av === 'object') author = String(av.name || av.username || '').trim();
    if (!author) {
      const am = /"author"\s*:\s*"([^"]+)"/.exec(txt);
      if (am) author = am[1].trim();
    }
    return {
      id: slug, title,
      cover: uuid ? this.IMG + '/comics/' + uuid + '/cover.webp' : '',
      url: this.BASE + '/comic/' + slug,
      authors: author ? [author] : [],
      description: '',
      chapters: list.length ? list : null,
      mediaKind: 'comic',
    };
  },

  async chapter(id, chapterId) {
    const slug = String(id || '').trim();
    const cid = String(chapterId || '').trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(slug) || !cid) throw Park.error('NOT_FOUND', '漫画不存在');
    const html = await this.getPage('/comic/' + slug);
    const txt = this.rscText(html);
    const mu = /img\.gameossip\.com\/comics\/([A-Za-z0-9-]+)\/cover\.webp/.exec(txt + html);
    const uuid = mu ? mu[1] : '';
    const chapters = this.jsonAfter(txt, 'chapters');
    let total = 0;
    if (Array.isArray(chapters)) {
      for (const ch of chapters) {
        if (ch && typeof ch === 'object' && String(ch.id || '') === cid) {
          total = Number(ch.page_count) || 0;
          break;
        }
      }
    }
    const pages = [];
    if (uuid && total > 0) {
      for (let n = 1; n <= total; n++) {
        pages.push({ url: this.IMG + '/comics/' + uuid + '/' + cid + '/' + n + '.webp' });
      }
      return { pages };
    }
    // 回退：页内已嵌的本本页图（按页码数字排序）。
    const urls = [...new Set([...(txt + html).matchAll(/https:\/\/img\.gameossip\.com\/comics\/[A-Za-z0-9-]+\/[A-Za-z0-9-]+\/\d+\.webp/g)].map((m) => m[0]))]
      .filter((u) => !uuid || u.includes('/comics/' + uuid + '/'))
      .sort((a, b) => Number(a.rsplit('/', 1)[1].split('.')[0]) - Number(b.rsplit('/', 1)[1].split('.')[0]));
    if (!urls.length) throw Park.error('PARSE', '漫画页面没有解析到图片');
    return { pages: urls.map((u) => ({ url: u })) };
  },
});
