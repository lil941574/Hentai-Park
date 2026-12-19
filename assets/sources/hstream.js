/* HStream：视频站。列表与搜索为站内 HTML 卡片；播放走详情页 e_id + POST /player/api（XSRF）。
   部分视频需登录：登录由用户本人在应用内完成，插件只按原站 Laravel 表单登录流程提交用户填入的账号。 */
Park.register({
  i18n: {
    "zh-Hant": {"视频站，支持最新、最近上传与搜索，登录后可看需登录的视频": "影片站，支援最新、最近上傳與搜尋，登入後可看需登入的影片", "最新": "最新", "最近上传": "最近上傳", "登录后可观看需登录的视频": "登入後可觀看需登入的影片", "邮箱": "郵箱", "密码": "密碼", "请先登录": "請先登入", "登录失败，请检查账号密码": "登入失敗，請檢查帳號密碼", "登录页加载失败": "登入頁載入失敗", "视频列表没有解析到数据": "影片列表沒有解析到資料", "影片不存在": "影片不存在", "播放接口未返回地址": "播放介面未回傳位址", "暂无可播地址": "暫無可播位址", "该视频需在原站登录后才能看": "該影片需在原站登入後才能看"},
    "ja": {"视频站，支持最新、最近上传与搜索，登录后可看需登录的视频": "動画サイト。最新・最近のアップロード・検索に対応し、ログイン後は要ログイン動画も視聴可能", "最新": "最新", "最近上传": "最近のアップロード", "登录后可观看需登录的视频": "ログイン後に要ログイン動画を視聴できます", "邮箱": "メールアドレス", "密码": "パスワード", "请先登录": "先にログインしてください", "登录失败，请检查账号密码": "ログインに失敗しました。アカウントとパスワードを確認してください", "登录页加载失败": "ログインページの読み込みに失敗しました", "视频列表没有解析到数据": "動画リストを解析できませんでした", "影片不存在": "動画が見つかりません", "播放接口未返回地址": "再生APIがアドレスを返しませんでした", "暂无可播地址": "再生可能なアドレスがありません", "该视频需在原站登录后才能看": "この動画は原サイトへのログイン後に視聴できます"},
    "ko": {"视频站，支持最新、最近上传与搜索，登录后可看需登录的视频": "동영상 사이트. 최신, 최근 업로드, 검색 지원, 로그인 후 로그인 필요 영상 시청 가능", "最新": "최신", "最近上传": "최근 업로드", "登录后可观看需登录的视频": "로그인 후 로그인 필요 영상을 볼 수 있습니다", "邮箱": "이메일", "密码": "비밀번호", "请先登录": "먼저 로그인하세요", "登录失败，请检查账号密码": "로그인에 실패했습니다. 계정과 비밀번호를 확인하세요", "登录页加载失败": "로그인 페이지를 불러오지 못했습니다", "视频列表没有解析到数据": "동영상 목록을 파싱하지 못했습니다", "影片不存在": "동영상을 찾을 수 없습니다", "播放接口未返回地址": "재생 API가 주소를 반환하지 않았습니다", "暂无可播地址": "재생 가능한 주소가 없습니다", "该视频需在原站登录后才能看": "이 영상은 원본 사이트 로그인 후 볼 수 있습니다"},
    "en": {"视频站，支持最新、最近上传与搜索，登录后可看需登录的视频": "Video site with latest, recently uploaded and search; login to watch login-gated videos", "最新": "Latest", "最近上传": "Recently uploaded", "登录后可观看需登录的视频": "Log in to watch login-gated videos", "邮箱": "Email", "密码": "Password", "请先登录": "Please log in first", "登录失败，请检查账号密码": "Login failed. Please check your account and password", "登录页加载失败": "Failed to load the login page", "视频列表没有解析到数据": "Could not parse the video list", "影片不存在": "Video not found", "播放接口未返回地址": "The playback API returned no address", "暂无可播地址": "No playable address", "该视频需在原站登录后才能看": "This video requires logging in on the original site"},
    "es": {"视频站，支持最新、最近上传与搜索，登录后可看需登录的视频": "Sitio de videos con recientes, subidos hace poco y búsqueda; inicia sesión para ver los videos que lo requieren", "最新": "Recientes", "最近上传": "Subidos hace poco", "登录后可观看需登录的视频": "Inicia sesión para ver los videos que requieren cuenta", "邮箱": "Correo", "密码": "Contraseña", "请先登录": "Inicia sesión primero", "登录失败，请检查账号密码": "Error al iniciar sesión. Revisa tu cuenta y contraseña", "登录页加载失败": "No se pudo cargar la página de inicio de sesión", "视频列表没有解析到数据": "No se pudo analizar la lista de videos", "影片不存在": "Video no encontrado", "播放接口未返回地址": "La API de reproducción no devolvió una dirección", "暂无可播地址": "Sin dirección reproducible", "该视频需在原站登录后才能看": "Este video requiere iniciar sesión en el sitio original"},
    "ru": {"视频站，支持最新、最近上传与搜索，登录后可看需登录的视频": "Видеосайт: новые, недавно загруженные и поиск; после входа доступны видео, требующие входа", "最新": "Новые", "最近上传": "Недавно загруженные", "登录后可观看需登录的视频": "Войдите, чтобы смотреть видео, требующие входа", "邮箱": "Почта", "密码": "Пароль", "请先登录": "Сначала войдите", "登录失败，请检查账号密码": "Не удалось войти. Проверьте логин и пароль", "登录页加载失败": "Не удалось загрузить страницу входа", "视频列表没有解析到数据": "Не удалось разобрать список видео", "影片不存在": "Видео не найдено", "播放接口未返回地址": "API воспроизведения не вернула адрес", "暂无可播地址": "Нет доступного адреса", "该视频需在原站登录后才能看": "Для просмотра нужна авторизация на исходном сайте"},
    "ar": {"视频站，支持最新、最近上传与搜索，登录后可看需登录的视频": "موقع فيديو يدعم الأحدث والرفوعات الأخيرة والبحث؛ سجّل الدخول لمشاهدة الفيديوهات التي تتطلب تسجيل الدخول", "最新": "الأحدث", "最近上传": "الرفوعات الأخيرة", "登录后可观看需登录的视频": "سجّل الدخول لمشاهدة الفيديوهات التي تتطلب حسابًا", "邮箱": "البريد الإلكتروني", "密码": "كلمة المرور", "请先登录": "يرجى تسجيل الدخول أولاً", "登录失败，请检查账号密码": "فشل تسجيل الدخول. تحقق من الحساب وكلمة المرور", "登录页加载失败": "تعذّر تحميل صفحة تسجيل الدخول", "视频列表没有解析到数据": "تعذّر تحليل قائمة الفيديو", "影片不存在": "الفيديو غير موجود", "播放接口未返回地址": "لم تُرجع واجهة التشغيل أي عنوان", "暂无可播地址": "لا يوجد عنوان قابل للتشغيل", "该视频需在原站登录后才能看": "هذا الفيديو يتطلب تسجيل الدخول في الموقع الأصلي"},
  },
  key: 'hstream',
  name: 'HStream',
  version: '0.0.1',
  minAppVersion: '0.13.6',
  type: 'video',
  category: 'adult',
  color: '#E11D48',
  description: '视频站，支持最新、最近上传与搜索，登录后可看需登录的视频',
  homepage: 'https://hstream.moe',
  domains: ['hstream.moe'],
  imageHeaders: { Referer: 'https://hstream.moe/' },
  network: { mode: 'auto', vpnHint: true },
  media: { mode: 'native', scope: 'session', origin: 'https://hstream.moe' },
  linkPatterns: ['hstream\\.moe/hentai/([a-z0-9-]+)'],
  idPattern: '^[a-z0-9-]{1,128}$',
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }, { key: 'recent', label: '最近上传' }],
  searchHint: '搜索视频标题',
  BASE: 'https://hstream.moe',

  account: {
    type: 'password', title: '登录', hint: '登录后可观看需登录的视频',
    fields: [{ key: 'email', label: '邮箱' }, { key: 'password', label: '密码', secret: true }],
    loginUrl: 'https://hstream.moe/login', cookieUrl: 'https://hstream.moe/',
    async login(values) {
      const email = String(values.email || '').trim();
      const password = String(values.password || '');
      if (!email || !password) throw Park.error('LOGIN_REQUIRED', '请先登录');
      const page = await this.http.get(this.BASE + '/login', { headers: { Referer: this.BASE + '/' } });
      if (!page.ok) throw Park.error('HTTP', '登录页加载失败', { status: page.status });
      const doc = Park.html.parse(page.body);
      const tokenEl = doc.querySelector('input[name="_token"]');
      const token = tokenEl ? tokenEl.getAttribute('value') || '' : '';
      if (!token) throw Park.error('HTTP', '登录页加载失败', { status: page.status });
      const res = await this.http.post(this.BASE + '/login', {
        form: { _token: token, email, password, remember: 'on' },
        headers: { Referer: this.BASE + '/login' },
      });
      const cookies = await this.cookies.get(this.BASE + '/');
      const ok = !String(res.url || '').includes('/login') && !!cookies.hstream_session;
      if (!ok) throw Park.error('LOGIN_REQUIRED', '登录失败，请检查账号密码');
      const status = await this.account.status.call(this);
      return { name: status.name || email };
    },
    async logout() { await this.cookies.clear(this.BASE + '/'); },
    async status() {
      // 已登录时原站会把 /login 重定向到首页；未登录时停留在 /login。
      const res = await this.http.get(this.BASE + '/login', { headers: { Referer: this.BASE + '/' } });
      if (String(res.url || '').includes('/login')) return { loggedIn: false, name: '', configured: false };
      let name = '';
      try {
        const home = await this.http.get(this.BASE + '/', { headers: { Referer: this.BASE + '/' } });
        const doc = Park.html.parse(home.body);
        for (const img of doc.querySelectorAll('img[alt]')) {
          const alt = (img.getAttribute('alt') || '').trim();
          if (alt && alt !== 'Guest') { name = alt; break; }
        }
      } catch (_) { /* 名字拿不到不影响登录态 */ }
      return { loggedIn: true, name, configured: true };
    },
  },

  page(value) { return Math.max(1, Math.floor(Number(value) || 1)); },

  absUrl(href) {
    if (!href) return '';
    try {
      const u = new URL(href, this.BASE + '/');
      return u.protocol === 'https:' ? u.href : '';
    } catch (_) { return ''; }
  },

  isCover(src) {
    const s = String(src || '');
    if (!s || /logo|avatar|default-avatar/i.test(s)) return false;
    return /cover-ep-|gallery-ep-|\/images\/hentai\//i.test(s);
  },

  cards(doc) {
    const out = [], seen = new Set();
    for (const a of doc.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href') || '';
      const m = /^https:\/\/hstream\.moe\/hentai\/([a-z0-9-]+)\/?$/.exec(href);
      if (!m || seen.has(m[1])) continue;
      const img = a.querySelector('img');
      if (!img) continue;
      const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
      if (!this.isCover(src)) continue;
      const title = (img.getAttribute('alt') || Park.html.text(a) || '').trim();
      if (!title) continue;
      seen.add(m[1]);
      out.push({
        id: m[1], title,
        cover: this.absUrl(src),
        url: href, mediaKind: 'video', chapters: null,
      });
    }
    return out;
  },

  async getPage(path) {
    const r = await this.http.get(this.BASE + path, { headers: { Referer: this.BASE + '/' } });
    if (r.status === 404) throw Park.error('NOT_FOUND', '影片不存在');
    if (!r.ok) throw Park.error('HTTP', '站点返回 HTTP {status}', { params: { status: r.status }, status: r.status });
    return r.body;
  },

  async feed(key, req = {}) {
    const page = this.page(req.page);
    if (key === 'latest') {
      const doc = Park.html.parse(await this.getPage('/'));
      const items = this.cards(doc);
      if (!items.length) throw Park.error('PARSE', '视频列表没有解析到数据');
      // 首页是固定 61 条多 tab，不分页。
      return { items, page: 1, hasNext: false };
    }
    if (key === 'recent') {
      const doc = Park.html.parse(await this.getPage('/search?order=recently-uploaded&page=' + page));
      const items = this.cards(doc);
      if (!items.length && page === 1) throw Park.error('PARSE', '视频列表没有解析到数据');
      return { items, page, hasNext: items.length >= 25 };
    }
    throw Park.error('CONFIG', '未知视频列表');
  },

  async search(req = {}) {
    const keyword = String(req.keyword || '').trim();
    if (!keyword) return { items: [], page: 1, hasNext: false };
    const page = this.page(req.page);
    const doc = Park.html.parse(await this.getPage('/search?search=' + encodeURIComponent(keyword) + '&page=' + page));
    const items = this.cards(doc);
    return { items, page, hasNext: items.length > 0 };
  },

  wallHtml(html) { return /please login to view this hentai/i.test(html); },

  async detail(id) {
    const slug = String(id || '').trim();
    if (!/^[a-z0-9-]{1,128}$/.test(slug)) throw Park.error('NOT_FOUND', '影片不存在');
    const html = await this.getPage('/hentai/' + slug);
    if (this.wallHtml(html)) throw Park.error('LOGIN_REQUIRED', '该视频需在原站登录后才能看');
    const doc = Park.html.parse(html);
    const titleEl = doc.querySelector('title');
    const title = titleEl ? Park.html.text(titleEl).split(/\s\|\s/)[0].trim() : '';
    if (!title) throw Park.error('NOT_FOUND', '影片不存在');
    let cover = '';
    for (const img of doc.querySelectorAll('img')) {
      const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
      if (this.isCover(src)) { cover = this.absUrl(src); break; }
    }
    return {
      id: slug, title, cover,
      url: this.BASE + '/hentai/' + slug,
      authors: [], description: '', chapters: null, singleChapterId: '_',
      mediaKind: 'video',
    };
  },

  async postPlayerApi(detailUrl, episodeId) {
    const cookies = await this.cookies.get(this.BASE + '/');
    const xsrf = cookies['XSRF-TOKEN'] || '';
    let token = '';
    try { token = decodeURIComponent(xsrf); } catch (_) { token = xsrf; }
    return this.http.post(this.BASE + '/player/api', {
      json: { episode_id: episodeId },
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'X-XSRF-TOKEN': token,
        Referer: detailUrl,
      },
    });
  },

  async videos(id) {
    const slug = String(id || '').trim();
    if (!/^[a-z0-9-]{1,128}$/.test(slug)) throw Park.error('NOT_FOUND', '影片不存在');
    const url = this.BASE + '/hentai/' + slug;
    let html = await this.getPage('/hentai/' + slug);
    if (this.wallHtml(html)) throw Park.error('LOGIN_REQUIRED', '该视频需在原站登录后才能看');
    const doc = Park.html.parse(html);
    const eTag = doc.querySelector('input#e_id');
    const eid = eTag ? (eTag.getAttribute('value') || '').trim() : '';
    if (!/^\d+$/.test(eid)) throw Park.error('UNSUPPORTED', '暂无可播地址');
    let res = await this.postPlayerApi(url, Number(eid));
    if (res.status === 419 || res.status === 403) {
      // XSRF 过期：重抓详情页拿新 token 再试一次。
      html = await this.getPage('/hentai/' + slug);
      if (this.wallHtml(html)) throw Park.error('LOGIN_REQUIRED', '该视频需在原站登录后才能看');
      res = await this.postPlayerApi(url, Number(eid));
    }
    if (!res.ok) throw Park.error('HTTP', '站点返回 HTTP {status}', { params: { status: res.status }, status: res.status });
    let data = null;
    try { data = typeof res.json === 'function' ? await res.json() : JSON.parse(res.body); }
    catch (_) { throw Park.error('PARSE', '播放接口未返回地址'); }
    const domains = Array.isArray(data?.stream_domains) ? data.stream_domains : [];
    const streamUrl = String(data?.stream_url || '').replace(/^\/+|\/+$/g, '');
    if (!domains.length || !streamUrl) throw Park.error('UNSUPPORTED', '播放接口未返回地址');
    return domains.map((dm, i) => ({
      url: String(dm).replace(/\/+$/, '') + '/' + streamUrl + '/x264.720p.mp4',
      label: '720P', quality: 720, preferred: i === 0,
    }));
  },
});
