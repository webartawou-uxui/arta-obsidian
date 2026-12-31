// Сховище Obsidian у приватному репозиторії: читання, запис і все, що показує дашборд
import { ApiError, b64, unb64 } from './gh.js';
import { addTo, dayKey, folder, formatDate, fromKey, frontmatter, item, moodOf, pad, plain, section, setFront, shift, tasks, title, monday, weekId } from './util.js';

const IMG = /\.(png|jpe?g|gif|webp|svg|avif)$/i, SETTINGS = '.arta/settings.json';
export const ROTATE = ['Що вчора вийшло добре?', 'Що сьогодні може завадити і як це обійти?', 'Що нового стало відомо за вчора?', 'За що сьогодні хочеться подякувати?', 'Яка думка зараз крутиться в голові?', 'Що приємного можна зробити сьогодні для себе?', 'Яку ідею шкода було б забути?'];
const LABELS = ['Добре вчора', 'Може завадити', 'Нове', 'Вдячність', 'Думка', 'Для себе', 'Ідея'];
const enc = p => p.split('/').map(encodeURIComponent).join('/');
const TODO = 'Головне сьогодні', MORNING = 'Ранок', EVENING = 'Вечір', DONE_STATUS = /^(готово|завершено|пауза|архів|done)$/i, DONE = 'Що зробив', THOUGHTS = ['Ідеї / думки', 'Думки дня'];

export class Vault {
  constructor(session) { this.s = session; this.files = new Map(); this.images = new Map(); this.dates = new Map(); this.head = ''; this.rev = 0; this.queue = Promise.resolve(); this.wrote = 0; this.settings = {}; this.offline = false; }
  get branch() { return encodeURIComponent(this.s.conf.branch); }

  // ---------- Завантаження ----------
  async sync(progress = () => {}) {
    if (Date.now() - this.wrote < 10000 && this.head) return false; // GitHub віддає щойно записане не одразу
    const wrote = this.wrote;
    let tree, head;
    try {
      head = (await this.s.req(`/commits/${this.branch}`, { accept: 'application/vnd.github.sha' })).trim();
      this.offline = false;
      if (head === this.head) return false;
      const t = await this.s.req(`/git/trees/${head}?recursive=1`);
      tree = t.tree.filter(f => f.type === 'blob').map(({ path, sha, size }) => ({ path, sha, size }));
    } catch (e) {
      if (e.code !== 0 || this.head) { if (e.code === 0) this.offline = true; throw e; }
      const old = await this.s.cacheGet('tree'); // без інтернету показуємо останню копію
      if (!old) throw e;
      ({ tree, head } = old); this.offline = true;
    }
    const visible = p => !p.split('/').some(x => x.startsWith('.') || x === 'node_modules');
    const want = tree.filter(f => (/\.md$/i.test(f.path) && visible(f.path) && f.size < 1e6) || f.path === '.obsidian/daily-notes.json' || f.path === SETTINGS);
    const texts = new Map(), jobs = [...want];
    let n = 0;
    const work = async () => {
      for (let f; (f = jobs.shift());) {
        let text = await this.s.cacheGet('b:' + f.sha);
        if (text === undefined && !this.offline) {
          text = unb64((await this.s.req(`/git/blobs/${f.sha}`)).content);
          await this.s.cachePut('b:' + f.sha, text);
        }
        texts.set(f.path, { path: f.path, sha: f.sha, text: text ?? '' });
        progress(++n, want.length);
      }
    };
    await Promise.all(Array.from({ length: 8 }, work));
    if (this.wrote !== wrote) return false; // за цей час щось записали із сайту, тож ця копія вже стара
    const json = p => { try { return JSON.parse(texts.get(p).text); } catch { return {}; } };
    this.daily = json('.obsidian/daily-notes.json');
    this.settings = json(SETTINGS);
    this.settingsSha = texts.get(SETTINGS)?.sha;
    this.files = new Map([...texts].filter(([p]) => visible(p)));
    this.images = new Map(tree.filter(f => IMG.test(f.path) && visible(f.path)).map(f => [f.path, f]));
    this.head = head;
    this.rev++;
    if (!this.offline) {
      await this.s.cachePut('tree', { tree, head });
      await this.s.cacheKeep(want.map(f => 'b:' + f.sha));
      await this.loadDates().catch(() => {});
    }
    return true;
  }
  // У Git немає дат файлів, тому беремо їх з останніх збережень
  async loadDates() {
    const list = await this.s.req(`/commits?sha=${this.head}&per_page=20`), cache = await this.s.cacheGet('commits') || {}, now = {};
    await Promise.all(list.map(async c => {
      now[c.sha] = cache[c.sha] || { at: Date.parse(c.commit.committer.date), files: ((await this.s.req(`/commits/${c.sha}`)).files || []).map(f => f.filename).filter(f => f.endsWith('.md')) };
    }));
    await this.s.cachePut('commits', now);
    this.dates = new Map();
    // перше завантаження зачіпає всі файли одразу, це не "нещодавно змінені"
    for (const c of Object.values(now).sort((a, b) => a.at - b.at)) if (c.files.length <= 60) for (const f of c.files) this.dates.set(f, c.at);
  }
  async image(path) {
    const f = this.images.get(path);
    if (!f) return null;
    const data = (await this.s.req(`/git/blobs/${f.sha}`)).content.replace(/\s/g, ''), ext = path.split('.').pop().toLowerCase();
    return URL.createObjectURL(new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: { jpg: 'image/jpeg', svg: 'image/svg+xml' }[ext] || `image/${ext}` }));
  }

  // ---------- Запис ----------
  serial(fn) { const p = this.queue.then(fn); this.queue = p.catch(() => {}); return p; }
  async commit(path, text, sha, what) {
    if (this.offline) throw new ApiError(0, 'Без інтернету нотатки можна лише читати');
    const r = await this.s.req(`/contents/${enc(path)}`, { method: 'PUT', body: { message: `ArtaObsidian: ${what} ${title(path)}`, content: b64(text), branch: this.s.conf.branch, ...(sha ? { sha } : {}) } });
    const f = { path, sha: r.content.sha, text };
    if (r.commit.parents?.[0]?.sha === this.head) this.head = r.commit.sha;
    this.wrote = Date.now();
    this.rev++;
    await this.s.cachePut('b:' + f.sha, text);
    if (path.startsWith('.')) return f;
    this.files.set(path, f);
    this.dates.set(path, Date.now());
    return f;
  }
  checkName(path) {
    if (!/\.md$/i.test(path) || path.split('/').some(p => !p.trim() || p.startsWith('.') || /[<>:"\\|?*#^[\]\u0000-\u001f]/.test(p) || /[. ]$/.test(p))) throw new ApiError(400, 'У назві є символи, яких не дозволяє Obsidian');
  }
  // sha — та версія, яку бачила людина. Якщо файл відтоді змінився, GitHub відмовить, і нічого не загубиться
  save(path, text, sha) {
    return this.serial(async () => {
      if (!sha) {
        this.checkName(path);
        if ([...this.files.keys()].some(p => p.toLowerCase() === path.toLowerCase())) throw new ApiError(409, 'Нотатка з такою назвою вже є');
      }
      if (this.files.get(path)?.text.includes('\r\n')) text = text.replace(/\r?\n/g, '\r\n');
      return this.commit(path, text, sha, sha ? 'зміни в' : 'нова нотатка');
    });
  }
  // Дописування поверх найсвіжішої версії з GitHub
  change(path, what, fn) {
    return this.serial(async () => {
      for (let i = 0; ; i++) {
        let now = null;
        try { const r = await this.s.req(`/contents/${enc(path)}?ref=${this.branch}`); now = { sha: r.sha, text: unb64(r.content) }; } catch (e) { if (e.code !== 404) throw e; }
        const text = fn(now?.text ?? null);
        if (text === null || text === now?.text) return;
        try { return await this.commit(path, text, now?.sha, what); } catch (e) { if (e.code !== 409 || i === 3) throw e; await new Promise(r => setTimeout(r, 400 * (i + 1))); }
      }
    });
  }
  async saveSettings(patch) {
    const next = { ...this.settings, ...patch };
    await this.change(SETTINGS, 'налаштування', t => { let old = {}; try { old = JSON.parse(t); } catch {} return JSON.stringify({ ...old, ...patch }, null, 2) + '\n'; });
    this.settings = next;
  }

  // ---------- Щоденник ----------
  dailyPath(key) {
    const { folder: f = '', format = 'YYYY-MM-DD' } = this.daily || {}, name = formatDate(fromKey(key), format || 'YYYY-MM-DD') || key;
    return `${f ? f.replace(/^\/|\/$/g, '') + '/' : ''}${name}.md`;
  }
  // Нова нотатка дня: шаблон з Obsidian і незроблене з попереднього дня
  freshDaily(key) {
    const path = this.dailyPath(key), tpl = (this.daily?.template || '').replace(/\.md$/, '') + '.md';
    let text = this.fill(this.files.get(tpl)?.text || '', path);
    for (let i = 1; i <= 14; i++) {
      const prev = this.files.get(this.dailyPath(shift(key, -i)));
      if (!prev) continue;
      const left = tasks(prev.text).filter(t => !t.done).map(t => prev.text.split(/\r?\n/)[t.line].trim());
      text = addTo(text, TODO, left);
      break;
    }
    return text;
  }
  day(fn, what = 'щоденник') {
    const key = dayKey(new Date());
    return this.change(this.dailyPath(key), what, t => fn(t ?? this.freshDaily(key)));
  }
  createDaily() { return this.day(t => t || `## ${TODO}\n- [ ] \n`); }
  addTask(text, due) { return this.day(t => addTo(t, TODO, [`- [ ] ${text.trim().replace(/\s+/g, ' ')}${due ? ` 📅 ${due}` : ''}`]), 'задача в'); }
  addThought(text) {
    const d = new Date();
    return this.day(t => addTo(t, THOUGHTS.find(h => section(t.split(/\r?\n/), h)) || THOUGHTS[0], [item(`${pad(d.getHours())}:${pad(d.getMinutes())} `, text)]), 'думка в');
  }
  get rotate() { return this.settings.questions?.length ? this.settings.questions : ROTATE; }
  morning() {
    const key = dayKey(new Date()), text = this.files.get(this.dailyPath(key))?.text || '', lines = text.split(/\r?\n/), s = section(lines, MORNING);
    const [y, m, d] = key.split('-').map(Number), q = this.rotate[Math.floor(Date.UTC(y, m - 1, d) / 864e5) % this.rotate.length], known = ROTATE.indexOf(q);
    return { key, done: !!s && lines.slice(...s).some(l => /^\s*- \S/.test(l)), question: q, label: known >= 0 ? LABELS[known] : q.replace(/[?:]+$/, '') };
  }
  saveMorning({ mood, main, answer }) {
    const m = this.morning(), rows = [];
    if (mood) rows.push(item('**Настрій:** ', mood + ' ' + ['😞', '😕', '😐', '🙂', '😄'][mood - 1]));
    if (answer?.trim()) rows.push(item(`**${m.label}:** `, answer));
    if (!rows.length && main?.trim()) rows.push(item('**Головне на сьогодні:** ', main));
    return this.day(t => {
      const s = section(t.split(/\r?\n/), MORNING);
      if (s && t.split(/\r?\n/).slice(...s).some(l => /^\s*- \S/.test(l))) throw new ApiError(410, 'Цей ранок уже записано');
      if (main?.trim()) t = addTo(t, TODO, [`- [ ] ${main.trim().replace(/\s+/g, ' ')}`]);
      return addTo(t, MORNING, rows);
    }, 'ранок у');
  }
  // Що вже зроблено за день
  addDone(text) { return this.day(t => addTo(t, DONE, [item('', text)])); }

  // ---------- Зміна в Glovo ----------
  shiftNote(key = dayKey(new Date())) {
    const all = [...this.files.values()].filter(f => /^type:\s*glovo-зміна\s*$/m.test(f.text.slice(0, 400)) && !(this.service && f.path.startsWith(this.service + '/')));
    const dir = all.length ? folder(all[all.length - 1].path) : '05 Життя/Фінанси/Glovo/Зміни', path = `${dir}/Зміна_${key}.md`, now = this.files.get(path);
    return { key, path, exists: !!now, values: now ? frontmatter(now.text) : {} };
  }
  async saveShift(values, { spent, note }) {
    const { key, path } = this.shiftNote(), n = k => values[k] || 0, round = x => Math.round(x * 100) / 100;
    const tpl = this.templates().map(p => this.files.get(p)).find(f => /^type:\s*glovo-зміна\s*$/m.test(f.text));
    await this.change(path, 'зміна', t => {
      t ??= this.fill(tpl?.text || '---\ntype: glovo-зміна\n---\n## Витрати\n\n## Нотатки\n', path);
      t = setFront(t, { type: 'glovo-зміна', date: key, ...values });
      if (spent?.trim()) t = addTo(t, 'Витрати', [item('', spent)]);
      if (note?.trim()) t = addTo(t, 'Нотатки', [item('', note)]);
      return t;
    });
    const net = round(n('income') + n('tips') + n('bonus') - n('expenses')), row = `- [[${title(path)}|Зміна в Glovo]]: ${n('hours')} год, ${n('orders')} замовл., ${net} ₴ чистими`;
    await this.day(t => { const lines = t.split('\n'), i = lines.findIndex(l => l.includes(`[[${title(path)}|`)); if (i < 0) return addTo(t, DONE, [row]); lines[i] = row + (lines[i].endsWith('\r') ? '\r' : ''); return lines.join('\n'); });
  }

  // ---------- Профіль ----------
  // Нотатка з type: профіль. Розділи в ній — рядки "- 🎨 [[Нотатка|Назва]]"
  profile() {
    const f = [...this.files.values()].find(x => /^type:\s*профіль\s*$/m.test(x.text.slice(0, 300))), fm = f ? frontmatter(f.text) : {}, lines = f ? f.text.split(/\r?\n/) : [], s = section(lines, 'Розділи') || section(lines, 'Захоплення');
    const hobbies = (s ? lines.slice(...s) : []).map(l => /^\s*[-*]\s+(\S+)\s+\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/u.exec(l)).filter(Boolean).slice(0, 9).map(m => ({ icon: m[1].replace(/\uFE0F/g, ''), link: m[2].trim(), name: (m[3] || title(m[2])).trim() }));
    return { path: f?.path, name: this.settings.name || fm.name || '', hobbies };
  }
  hobby(h, find) {
    const path = h.link && find(h.link), dir = h.dir || (path && folder(path)), list = dir ? this.notes().filter(f => f.path.startsWith(dir + '/')) : [];
    return { ...h, path, dir, open: list.reduce((n, f) => n + tasks(f.text).filter(t => !t.done).length, 0), notes: list.length, at: Math.max(0, ...list.map(f => this.dates.get(f.path) || 0)) };
  }
  // Усе, що лежить у папці: підпапки, нотатки цього рівня і незроблене з усіх рівнів
  shelf(dir) {
    const inside = this.notes().filter(f => f.path.startsWith(dir + '/')), dirs = new Map(), notes = [], todo = [], cmp = (a, b) => a.localeCompare(b, 'uk', { numeric: true });
    for (const f of inside) {
      const rest = f.path.slice(dir.length + 1).split('/');
      if (rest.length > 1) { const d = dirs.get(rest[0]) || { name: rest[0], path: `${dir}/${rest[0]}`, n: 0, at: 0 }; d.n++; d.at = Math.max(d.at, this.dates.get(f.path) || 0); dirs.set(rest[0], d); }
      const fm = frontmatter(f.text);
      if (rest.length === 1 && fm.type !== 'розділ') notes.push({ path: f.path, at: this.dates.get(f.path), text: plain(f.text.replace(/^#{1,6} .*$/gm, '')).slice(0, 220), heads: f.text.replace(/```[\s\S]*?```/g, '').split(/\r?\n/).map(l => /^##\s+(.+?)\s*$/.exec(l)?.[1]).filter(Boolean).map(plain), status: fm.status || '' });
      for (const t of tasks(f.text)) if (!t.done && t.text) todo.push({ ...t, path: f.path });
    }
    return { total: inside.length, dirs: [...dirs.values()].sort((a, b) => cmp(a.name, b.name)), notes: notes.sort((a, b) => cmp(a.path, b.path)), todo: todo.sort((a, b) => (a.due || '9').localeCompare(b.due || '9')) };
  }
  fill(text, path) {
    const d = new Date();
    return text.replace(/{{\s*title\s*}}/gi, () => title(path)).replace(/{{\s*(date|time)\s*(?::([^}]*))?}}/gi, (all, k, f) => formatDate(d, (f || (k.toLowerCase() === 'date' ? 'YYYY-MM-DD' : 'HH:mm')).trim()) ?? all);
  }
  templates() { const dir = folder(this.daily?.template || ''); return dir ? [...this.files.keys()].filter(p => p.startsWith(dir + '/') && title(p) !== title(this.daily.template)).sort((a, b) => a.localeCompare(b, 'uk')) : []; }
  // ---------- Сторінки розділів ----------
  within(dir) { return this.notes().filter(f => f.path.startsWith(dir + '/')).map(f => ({ ...f, fm: frontmatter(f.text) })); }
  // Статуси беремо з шаблону: рядок "Статуси: ідея, дослідження, …"
  statuses(type) {
    const tpl = this.templates().map(p => this.files.get(p).text).find(t => frontmatter(t).type === type), own = /Статуси?(?:\s*\([^)]*\))?:\s*([^.\n]+)/.exec(tpl || '')?.[1].split(',').map(s => s.trim()).filter(Boolean) || [];
    return own.length ? own : [...new Set(this.notes().map(f => frontmatter(f.text)).filter(fm => fm.type === type && fm.status).map(fm => fm.status))];
  }
  part(text, ...names) { const lines = text.split(/\r?\n/); for (const n of names) { const s = section(lines, n); if (s) { const t = lines.slice(s[0] + 1, s[1]).join('\n').trim(); if (plain(t) || t.includes('![')) return t; } } return ''; }
  studio(dir) {
    const all = this.within(dir), by = t => all.filter(f => f.fm.type === t), stages = this.statuses('випуск').length > 2 ? this.statuses('випуск') : ['ідея', 'дослідження', 'сценарій', 'візуал', 'запис', 'монтаж', 'перевірка', 'опубліковано'];
    const work = f => {
      const list = tasks(f.text), script = this.part(f.text, 'Текст озвучення'), words = plain(script.replace(/^#{1,6} .*$/gm, '')).split(' ').filter(w => /[\p{L}\p{N}]/u.test(w)).length, first = this.part(f.text, 'Головне питання', 'Питання', 'Питання і межі теми').split(/\r?\n/).map(plain).find(Boolean) || '';
      return { path: f.path, title: title(f.path), type: f.fm.type, stage: stages.includes(f.fm.status) ? f.fm.status : f.fm.type === 'дослідження' ? 'дослідження' : stages[0], theme: f.fm.theme || '', deadline: /^\d{4}-\d\d-\d\d/.exec(f.fm.deadline)?.[0] || '', question: /^(головне питання|нотатки)/i.test(first) ? '' : first.slice(0, 160), words, done: list.filter(t => t.done).length, total: list.length, next: list.find(t => !t.done)?.text || '', links: new Set(f.text.match(/https?:\/\/[^\s)>\]]+/g) || []).size, at: this.dates.get(f.path) };
    };
    const episodes = by('випуск').map(work), linked = by('випуск').map(f => f.text).join('\n'), research = by('дослідження').filter(f => !linked.includes(`[[${title(f.path)}`)).map(work);
    const bank = by('банк-ідей')[0], bible = by('проєкт')[0], look = by('візуальна-система')[0], used = new Set([...episodes, ...research, bank, bible, look].filter(Boolean).map(x => x.path));
    return { stages, works: [...episodes, ...research], bank: bank && { path: bank.path, ideas: tasks(bank.text).filter(t => !t.done).map(t => ({ ...t, path: bank.path })) }, bible: bible && { path: bible.path, name: title(bible.path), motto: /принцип:?\*\*:?\s*>\s*(.+)/.exec(bible.text.replace(/\r/g, ''))?.[1].trim() || '', about: plain(this.part(bible.text, 'Позиціонування').split(/\n\s*\n/)[0]), todo: tasks(bible.text).map(t => ({ ...t, path: bible.path })) }, look: look && this.identity(look), other: all.filter(f => !used.has(f.path) && f.fm.type !== 'розділ').map(f => ({ path: f.path, title: title(f.path), text: plain(f.text).slice(0, 140) })) };
  }
  identity(f) {
    const colors = [], parts = [], lines = f.text.split(/\r?\n/);
    for (const l of lines) {
      if (!/^\s*\|/.test(l)) continue;
      const cells = l.trim().replace(/^\||\|$/g, '').split('|').map(c => plain(c)), hex = cells.join(' ').match(/#[0-9a-f]{6}\b/gi);
      if (hex) colors.push({ role: cells[0], name: cells[1] && !cells[1].startsWith('#') ? cells[1] : cells[0], light: hex[0], dark: hex[1] || '', use: cells[cells.length - 1].startsWith('#') ? '' : cells[cells.length - 1] });
    }
    for (const l of lines) { const h = /^##\s+(.+?)\s*$/.exec(l)?.[1]; if (h) { const body = this.part(f.text, h), rows = body.split('\n').filter(x => /^\s*\|/.test(x)), bare = plain(body.replace(/^\s*\|.*$/gm, '')), full = /!\[/.test(body) || rows.slice(2).some(r => /[^\s|]/.test(r)) || (bare && !/:$/.test(bare)); parts.push({ name: h, body: full ? body : '' }); } }
    // Файли бренду впізнаємо за назвою: banner, logo, watermark
    const pics = [...f.text.matchAll(/!\[\[([^\]|#]+)/g)].map(m => m[1].trim()), pick = re => pics.find(p => re.test(p)) || '';
    return { path: f.path, colors, parts, slogan: /\*\*Підпис:?\*\*:?\s*(.+)/.exec(f.text)?.[1].trim() || '', files: { banner: pick(/banner|банер/i), logo: pick(/logo|лого/i), mark: pick(/watermark|водян/i) } };
  }
  // Ідея з банку стає випуском, а на її місці лишається посилання
  async startEpisode(dir, idea, from) {
    const name = (idea || title(from.path)).replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 90) + (from ? ' (сценарій)' : ''), old = this.within(dir).find(f => f.fm.type === 'випуск'), path = `${old ? folder(old.path) : dir + '/Випуски'}/${name}.md`;
    const tpl = this.templates().find(p => frontmatter(this.files.get(p).text).type === 'випуск');
    let t = this.fill(tpl ? this.files.get(tpl).text : '---\ntype: випуск\nstatus: ідея\n---\n## Питання і межі теми\n\n## Структура розповіді\n\n## Текст озвучення\n\n## Пов\'язане\n', path).replace(/^Дослідження: \[\[\]\]$/m, from ? `Дослідження: [[${title(from.path)}]]` : 'Дослідження:');
    if (from) {
      const src = this.files.get(from.path).text, q = plain(this.part(src, 'Головне питання', 'Питання')), think = plain(this.part(src, 'Головна думка')), bones = this.part(src, 'Кістяк');
      t = setFront(t, { status: 'сценарій' });
      if (q) t = addTo(t, 'Питання і межі теми', [`**Питання:** ${q}`]);
      if (think) t = addTo(t, 'Одне речення', [think]);
      if (bones) t = addTo(t, 'Структура розповіді', bones.split(/\r?\n/));
      if (!t.includes(`[[${title(from.path)}]]`)) t = addTo(t, 'Пов\'язане', [`Дослідження: [[${title(from.path)}]]`]);
    } else t = addTo(t, 'Питання і межі теми', [`**Питання:** ${idea}`]);
    await this.save(path, t);
    return path;
  }
  linkIdea(path, line, was, to) { return this.change(path, 'ідея з', t => { const l = (t ?? '').split('\n'), i = l[line]?.includes(was) ? line : l.findIndex(x => x.includes(was)); if (i < 0) return t; l[i] = `- [[${title(to)}]]${l[i].endsWith('\r') ? '\r' : ''}`; return l.join('\n'); }); }
  addIdea(path, text) { return this.change(path, 'ідея в', t => addTo(t ?? '', 'Теми', [`- [ ] ${text.replace(/\s+/g, ' ').trim()}`])); }
  setStatus(path, status) { return this.change(path, 'статус', t => t === null ? t : setFront(t, { status })); }
  // Головне з конспектів: виноски, кроки, підказка, таблиця фаз
  knowledge(dir) {
    return this.within(dir).filter(f => !['розділ', 'тренування'].includes(f.fm.type)).map(f => {
      const text = f.text.replace(/\r/g, ''), calls = [...text.matchAll(/^> \[!(\w+)\][+-]? *(.*)\n((?:>.*(?:\n|$))*)/gm)].map(m => ({ kind: m[1].toLowerCase(), name: plain(m[2]), text: plain(m[3]) })).filter(c => c.text && c.kind !== 'question');
      const lines = text.split('\n'), at = lines.findIndex(l => /^\s*\|\s*Фаза\s*\|/i.test(l)), phases = [];
      for (let i = at + 2; at >= 0 && /^\s*\|/.test(lines[i] || ''); i++) phases.push(lines[i].trim().replace(/^\||\|$/g, '').split('|').map(plain));
      return { path: f.path, title: title(f.path), calls, phases, steps: this.part(text, 'Як застосувати').split('\n').map(l => /^\d+[.)]\s+(.+)/.exec(l)?.[1]).filter(Boolean), cue: /\*\*Підказка[^*]*\*\*:?\s*(.+)/.exec(text)?.[1].split('→').map(plain) || [] };
    });
  }
  training(dir) { return this.within(dir).filter(f => f.fm.type === 'тренування').map(f => ({ path: f.path, date: /^\d{4}-\d\d-\d\d/.exec(f.fm.date)?.[0] || '', focus: f.fm.focus || '', minutes: parseFloat(f.fm.duration) || 0, rating: +f.fm.rating || 0, todo: tasks(f.text).filter(t => !t.done).map(t => ({ ...t, path: f.path })) })).filter(t => t.date).sort((a, b) => b.date.localeCompare(a.date)); }
  async saveTraining(dir, v) {
    const key = dayKey(new Date()), path = `${dir}/Тренування/Тренування_${key}.md`, tpl = this.templates().map(p => this.files.get(p)).find(f => frontmatter(f.text).type === 'тренування');
    await this.change(path, 'тренування', t => {
      t = setFront(t ?? this.fill(tpl?.text || '## Що робили\n\n## Що виправити\n', path), { type: 'тренування', date: key, focus: /[:#"[\]{}]/.test(v.focus) ? JSON.stringify(v.focus) : v.focus, duration: v.minutes || '', rating: v.rating || '' });
      if (v.good) t = addTo(t, 'Що вийшло', [`- ${v.good}`]);
      if (v.fix) t = addTo(t, 'Що виправити', [`- [ ] ${v.fix}`]);
      return t;
    });
  }
  // Поки немає нотатки «Профіль», розділами стають самі папки
  guess() {
    const diary = folder(this.dailyPath(dayKey(new Date()))), dirs = new Set(), icons = [[/канал|youtube|відео/i, '🎬'], [/волейбол/i, '🏐'], [/спорт|зал/i, '🏋'], [/дизайн|ux|робота/i, '🎨'], [/навчан|універ/i, '💻'], [/про[єе]кт/i, '🚀'], [/glovo/i, '🛵'], [/ресурс|книг/i, '📚']];
    for (const f of this.notes()) { const p = f.path.split('/'); if (p.length < 2 || f.path.startsWith(diary + '/') || /inbox|вхідні|життя/i.test(p[0])) continue; dirs.add(/хобі/i.test(p[0]) && p.length > 2 ? p.slice(0, 2).join('/') : p[0]); }
    const g = folder(folder(this.shiftNote().path));
    if (g && this.notes().some(f => f.path.startsWith(g + '/'))) dirs.add(g);
    return [...dirs].sort((a, b) => (/хобі/i.test(b) - /хобі/i.test(a)) || a.localeCompare(b, 'uk')).map(dir => { const name = title(dir).replace(/^\d+[\s._-]+/, ''); return { dir, name, icon: icons.find(([re]) => re.test(name))?.[1] || '📁' }; });
  }
  // Скільки днів поспіль та сама справа переноситься незробленою
  carried(text, today) {
    let n = 1;
    for (let i = 1; i < 60; i++) { const f = this.files.get(this.dailyPath(shift(today, -i))); if (!f || !tasks(f.text).some(t => !t.done && t.text === text)) break; n++; }
    return n;
  }

  // Як у плагіні Tasks: закрита задача отримує дату
  toggle(path, line, was) {
    return this.change(path, 'задача в', t => {
      const lines = (t ?? '').split('\n'), re = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)(.)(\]\s+)(.*?)(\r?)$/;
      const old = this.files.get(path)?.text.split('\n')[line];
      if (old === undefined || lines[line] !== old || was !== old.replace(/\r$/, '')) throw new ApiError(410, 'Нотатка щойно змінилася. Онови сторінку й спробуй ще раз.');
      const m = re.exec(old);
      if (!m) throw new ApiError(400, 'Тут немає задачі');
      if (m[4].includes('🔁')) throw new ApiError(400, 'Повторювану задачу краще закрити в Obsidian, щоб створилася наступна');
      const close = /[ /]/.test(m[2]), rest = m[4].replace(/\s*[✅❌]\uFE0F?\s*\d{4}-\d{2}-\d{2}/u, '');
      lines[line] = `${m[1]}${close ? 'x' : ' '}${m[3]}${rest}${close ? ` ✅ ${dayKey(new Date())}` : ''}${m[5]}`;
      return lines.join('\n');
    });
  }

  // ---------- Огляди ----------
  get service() { return (this.daily?.template || '').split('/').slice(0, -1)[0] || null; }
  notes() { const s = this.service; return [...this.files.values()].filter(f => !s || !f.path.startsWith(s + '/')); }
  // ---------- Вечір ----------
  evening(key) {
    const path = this.dailyPath(key), f = this.files.get(path), list = f ? tasks(f.text) : [], eve = f ? this.part(f.text, EVENING) : '', row = n => (new RegExp(`(?:^|\\n)- \\*\\*${n}:\\*\\*\\s*([^]*?)(?=\\n\\S|\\n\\n|$)`).exec(eve.replace(/\r/g, ''))?.[1] || '').replace(/\n {2}/g, '\n').trim();
    return { key, path, exists: !!f, closed: !!eve, thanks: row('За що дякую'), letter: row('Лист собі завтрашньому'), done: list.filter(t => t.done && !t.dropped).length, next: list.find(t => !t.done && t.due === shift(key, 1))?.text || '',
      open: list.filter(t => !t.done && !t.repeat && !(t.due > key)).map(t => ({ ...t, path, days: this.carried(t.text, key) })) };
  }
  // Головне на завтра лягає в сьогоднішні справи з датою, тож переноситься саме
  saveEvening(key, { mood, thanks, main, letter }) {
    const d = new Date(), rows = [];
    if (mood) rows.push(item('**Настрій увечері:** ', mood + ' ' + ['😞', '😕', '😐', '🙂', '😄'][mood - 1]));
    if (thanks?.trim()) rows.push(item('**За що дякую:** ', thanks));
    if (letter?.trim()) rows.push(item('**Лист собі завтрашньому:** ', letter));
    if (!rows.length) rows.push(`- День закрито о ${pad(d.getHours())}:${pad(d.getMinutes())}`);
    return this.change(this.dailyPath(key), 'вечір у', t => {
      t ??= this.freshDaily(key);
      if (this.part(t, EVENING)) throw new ApiError(410, 'Цей день уже закрито');
      if (main?.trim()) t = addTo(t, TODO, [`- [ ] ${main.trim().replace(/\s+/g, ' ')} 📅 ${shift(key, 1)}`]);
      return addTo(t, EVENING, rows);
    });
  }

  // ---------- Звички, вдячність, Лабораторія ----------
  habitsOn(key) { const f = this.files.get(this.dailyPath(key)), v = f && frontmatter(f.text)['звички']; return v ? v.replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean) : []; }
  toggleHabit(key, name) {
    return this.change(this.dailyPath(key), 'звичка у', t => {
      if (t === null && key !== dayKey(new Date())) throw new ApiError(400, 'За цей день немає нотатки');
      t ??= this.freshDaily(key);
      const was = (frontmatter(t)['звички'] || '').replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean), on = this.habitsOn(key).includes(name);
      return setFront(t, { 'звички': `[${(on ? was.filter(x => x !== name) : [...new Set([...was, name])]).join(', ')}]` });
    });
  }
  thanks() {
    if (this.jar?.rev === this.rev) return this.jar.list;
    const today = dayKey(new Date()), list = [];
    for (let i = 730; i >= 0; i--) { const key = shift(today, -i), f = this.files.get(this.dailyPath(key)); if (f?.text.includes('За що дякую')) { const e = this.evening(key); if (e.thanks) list.push({ key, path: e.path, text: e.thanks }); } }
    this.jar = { rev: this.rev, list }; return list;
  }
  ofType(type, name) { const f = this.notes().find(f => frontmatter(f.text).type === type), dir = [...new Set([...this.files.keys()].map(p => p.split('/')[0]))].find(d => /ресурси/i.test(d)); return { f, path: f?.path || `${dir ? dir + '/' : ''}${name}.md`, blank: `---\ntype: ${type}\n---\n` }; }
  questions() {
    const { f } = this.ofType('відкриті-питання', 'Відкриті питання'), out = [];
    for (const l of (f?.text || '').split(/\r?\n/)) {
      const h = /^## (.+?)\s*$/.exec(l), b = /^- (?:\*\*Висновок:\*\*\s*)?(.+)/.exec(l), at = out[out.length - 1];
      if (h) out.push({ text: h[1], thoughts: [], answer: '' }); else if (b && at) { if (l.startsWith('- **Висновок:**')) at.answer = b[1]; else at.thoughts.push(b[1]); }
    }
    // Питання з банку ідей теж чекають на думку
    for (const n of this.notes()) if (frontmatter(n.text).type === 'банк-ідей') for (const t of tasks(n.text)) { const q = plain(t.text); if (!t.done && q.endsWith('?') && !out.some(x => x.text === q)) out.push({ text: q, thoughts: [], answer: '' }); }
    return out;
  }
  addQuestion(text, thought = '', end = false) {
    const n = this.ofType('відкриті-питання', 'Відкриті питання'), d = new Date();
    return this.change(n.path, 'питання в', t => {
      t ??= n.blank;
      if (!section(t.split(/\r?\n/), text)) t = `${t.trimEnd()}\n\n## ${text}\n`;
      return thought ? addTo(t, text, [item(end ? '**Висновок:** ' : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}: `, thought.replace(/\s*\n\s*/g, ' '))]) : t;
    });
  }
  // Нотатки, у яких є що порівнювати: не щоденник, не звіти й не заготовки
  ideas() { return this.notes().filter(f => { const fm = frontmatter(f.text); return !this.diary(f.path) && f.path.includes('/') && !['розділ', 'glovo-зміна', 'профіль', 'тренування', 'тижневий-огляд', 'зіткнення', 'відкриті-питання', 'банк-ідей'].includes(fm.type) && plain(f.text.replace(/^#{1,6} .*$/gm, '')).length > 120; }).map(f => f.path); }
  addClash(pair, text) {
    const n = this.ofType('зіткнення', 'Зіткнення ідей'), d = new Date(), all = [...this.files.keys()], link = p => { const t = title(p), same = all.filter(x => title(x).toLowerCase() === t.toLowerCase()).length > 1; return same ? `[[${p.replace(/\.md$/, '')}|${t}]]` : `[[${t}]]`; };
    return this.change(n.path, 'зв\'язок у', t => addTo(t ?? n.blank, `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, [item(`${link(pair[0])} × ${link(pair[1])}: `, text)]));
  }
  measure(key, metric) { const f = this.files.get(this.dailyPath(key)); return !f ? null : metric === 'mood' ? moodOf(f.text) : tasks(f.text).filter(t => t.done && !t.dropped).length; }
  happened(key, when) {
    if (when.startsWith('habit:')) return this.habitsOn(key).includes(when.slice(6));
    if (when === 'closed') return !!this.info(key).closed;
    return this.notes().some(f => { const fm = frontmatter(f.text); return fm.type === (when === 'glovo' ? 'glovo-зміна' : 'тренування') && String(fm.date).slice(0, 10) === key; });
  }

  // ---------- Цілі року: розділ на кожну ціль у нотатці «Цілі 2027» ----------
  workouts() { return this.notes().map(f => frontmatter(f.text)).filter(fm => fm.type === 'тренування' && /^\d{4}-\d\d-\d\d/.test(fm.date)).map(fm => fm.date.slice(0, 10)); }
  yearGoals(y) {
    const f = this.notes().find(f => { const fm = frontmatter(f.text); return fm.type === 'цілі-року' && +fm.year === y; }), dir = [...new Set([...this.files.keys()].map(p => p.split('/')[0]))].find(d => /про[єе]кти/i.test(d)), goals = [];
    for (const l of (f?.text || '').split(/\r?\n/)) {
      const h = /^## (.+?)\s*$/.exec(l), g = goals[goals.length - 1], p = /^- \*\*([^*]+):\*\*\s*(.*)$/.exec(l), e = /^- (\d{4}-\d\d-\d\d): \+(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(l);
      if (h) goals.push({ name: h[1], why: '', obstacle: '', plan: '', target: 0, unit: '', source: '', made: '', log: [] });
      else if (g && e) g.log.push({ date: e[1], n: +e[2].replace(',', '.'), note: e[3] });
      else if (g && p) { const k = { 'Навіщо': 'why', 'Якщо': 'obstacle', 'То': 'plan', 'Рахую': 'source', 'Поставлено': 'made' }[p[1]], m = p[1] === 'Мета' && /^(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(p[2]); if (k) g[k] = p[2]; else if (m) { g.target = +m[1].replace(',', '.'); g.unit = m[2]; } }
    }
    return { path: f?.path || `${dir ? dir + '/' : ''}Цілі ${y}.md`, goals };
  }
  saveGoal(y, old, g) {
    const { path } = this.yearGoals(y), one = s => (s || '').replace(/\s+/g, ' ').trim(), KEYS = /^- \*\*(Навіщо|Якщо|То|Мета|Рахую|Поставлено):\*\*/;
    const rows = [['Навіщо', g.why], ['Якщо', g.obstacle], ['То', g.plan], ['Мета', g.target ? `${g.target} ${one(g.unit)}` : ''], ['Рахую', g.source], ['Поставлено', g.made || dayKey(new Date())]].filter(r => one(r[1])).map(r => `- **${r[0]}:** ${one(r[1])}`);
    return this.change(path, 'ціль у', t => {
      t ??= `---\ntype: цілі-року\nyear: ${y}\n---\n`;
      const l = t.split(/\r?\n/), s = old && section(l, old);
      if (!s) return `${t.trimEnd()}\n\n## ${g.name}\n${rows.join('\n')}\n`;
      return [...l.slice(0, s[0]), `## ${g.name}`, ...rows, ...l.slice(s[0] + 1, s[1]).filter(x => !KEYS.test(x)), ...l.slice(s[1])].join('\n');
    });
  }
  logGoal(y, name, n, note) { return this.change(this.yearGoals(y).path, 'рух у', t => { if (!t || !section(t.split(/\r?\n/), name)) throw new ApiError(410, 'Цілі вже немає. Онови сторінку.'); return addTo(t, name, [`- ${dayKey(new Date())}: +${n} ${(note || '').replace(/\s+/g, ' ').trim()}`.trimEnd()]); }); }
  dropGoal(y, name) { return this.change(this.yearGoals(y).path, 'ціль у', t => { const l = (t || '').split(/\r?\n/), s = section(l, name); return s ? [...l.slice(0, s[0]), ...l.slice(s[1])].join('\n') : t; }); }

  // ---------- Полиця й маршрути ----------
  watchlist() {
    const { f } = this.ofType('полиця', 'Полиця'), out = []; let at = '';
    (f?.text || '').split(/\r?\n/).forEach(l => { const h = /^## (Хочу|Зараз|Готово)\s*$/.exec(l), m = /^- ([^:|]+): ([^|]+?)(?: \| ([1-5])\/5)?(?: \| (.*))?$/.exec(l); if (h) at = h[1]; else if (/^## /.test(l)) at = ''; else if (m && at) out.push({ id: `${m[1]}: ${m[2]}`, at, kind: m[1], name: m[2], rate: +m[3] || 0, note: m[4] || '' }); });
    return out;
  }
  addShelf(kind, name, at) { const n = this.ofType('полиця', 'Полиця'); return this.change(n.path, 'полиця в', t => addTo(t ?? `${n.blank}\n## Хочу\n\n## Зараз\n\n## Готово\n`, at, [`- ${kind}: ${name}`])); }
  moveShelf(id, at, rate = 0, note = '') {
    return this.change(this.ofType('полиця', 'Полиця').path, 'полиця в', t => {
      const l = (t || '').split('\n'), i = l.findIndex(x => x.replace(/\r$/, '') === `- ${id}` || x.startsWith(`- ${id} |`)); if (i < 0) throw new ApiError(410, 'Полиця щойно змінилася. Онови сторінку.');
      const [row] = l.splice(i, 1), text = note.replace(/[|\s]+/g, ' ').trim();
      return at ? addTo(l.join('\n'), at, [rate ? `- ${id} | ${rate}/5${text ? ` | ${text}` : ''}` : row.replace(/\r$/, '')]) : l.join('\n');
    });
  }
  saveTrail(l) { const n = this.ofType('кролячі-нори', 'Кролячі нори'); return this.change(n.path, 'маршрут у', t => addTo(t ?? n.blank, dayKey(new Date()), [`- ${l.map(x => `[${x.title.replace(/[[\]]/g, '')}](${x.url.replace(/[()\s]/g, encodeURIComponent).replace(/\(/g, '%28').replace(/\)/g, '%29')})`).join(' → ')}`])); }

  saveMoney(m, { spent, limit, rows }) {
    const had = this.notes().find(f => { const fm = frontmatter(f.text); return fm.type === 'витрати' && fm.month === m; }), dirs = [...this.files.keys()].flatMap(p => { const l = p.split('/'); return l.slice(0, -1).map((_, i) => l.slice(0, i + 1).join('/')); }), dir = dirs.find(d => /фінанси$/i.test(d)) || dirs.find(d => /ресурси$/i.test(d)) || '', name = 'За категоріями';
    return this.change(had?.path || `${dir ? dir + '/' : ''}Витрати/Витрати_${m}.md`, 'витрати у', t => {
      t = setFront(t ?? '', { type: 'витрати', month: m, spent, ...(limit ? { limit } : {}) });
      const l = t.split(/\r?\n/), s = section(l, name); if (s) t = [...l.slice(0, s[0]), ...l.slice(s[1])].join('\n');
      return addTo(t, name, ['| Категорія | Сума, ₴ |', '|---|---:|', ...rows.map(r => `| ${r[0]} | ${r[1]} |`), `| **Разом** | **${spent}** |`]);
    });
  }

  // ---------- Тиждень ----------
  week(from) {
    const days = Array.from({ length: 7 }, (_, i) => shift(from, i)), to = days[6], today = dayKey(new Date()), inWeek = d => d >= from && d <= to;
    const notes = days.map(k => ({ key: k, f: this.files.get(this.dailyPath(k)) })), done = new Map(), all = this.notes(), dailies = new Set(notes.filter(n => n.f).map(n => n.f.path));
    for (const { key, f } of notes) if (f) for (const t of tasks(f.text)) if (t.done && !t.dropped) done.set(t.text, { text: t.text, path: f.path, key });
    for (const f of all) if (!dailies.has(f.path)) f.text.split(/\r?\n/).forEach(l => { const d = /^\s*(?:>\s*)*[-*+]\s+\[x\].*✅\uFE0F?\s*(\d{4}-\d\d-\d\d)/iu.exec(l)?.[1]; if (d && inWeek(d)) { const t = tasks(l)[0]; if (t && !done.has(t.text)) done.set(t.text, { text: t.text, path: f.path, key: d }); } });
    const sum = (a, b) => { const l = this.shifts().filter(s => s.date >= a && s.date <= b), n = k => l.reduce((x, s) => x + s[k], 0); return { count: l.length, net: n('net'), hours: n('hours') }; };
    const last = [...notes].reverse().find(n => n.f), stuck = last ? tasks(last.f.text).filter(t => !t.done).map(t => ({ ...t, days: this.carried(t.text, last.key) })).filter(t => t.days > 2) : [];
    const goals = [], add = t => { if (t && goals.length < 3 && !goals.includes(t)) goals.push(t); };
    stuck.slice(0, 1).forEach(t => add(t.text.replaceAll('**', '')));
    for (const f of all) { const fm = frontmatter(f.text); if (goals.length < 3 && /^(про[єе]кт|випуск)$/i.test(fm.type) && fm.status && !DONE_STATUS.test(fm.status)) { const t = tasks(f.text).find(t => !t.done); if (t) add(`${t.text.replaceAll('**', '').replace(/\.$/, '')} ([[${title(f.path)}]])`); } }
    const saved = all.find(f => { const fm = frontmatter(f.text); return fm.type === 'тижневий-огляд' && fm.week === weekId(from); });
    const told = notes.flatMap(({ key, f }) => { const t = f && plain(this.part(f.text, DONE)); return t ? [{ key, text: t.slice(0, 220), path: f.path }] : []; });
    return { from, to, id: weekId(from), days: days.map(k => this.info(k)), done: [...done.values()], glovo: sum(from, to), stuckPath: last?.f.path || '', before: sum(shift(from, -7), shift(from, -1)), stuck, goals, saved: saved?.path || '', told, over: to < today, now: inWeek(today), sport: all.filter(f => { const fm = frontmatter(f.text); return fm.type === 'тренування' && inWeek(String(fm.date).slice(0, 10)); }).length };
  }
  shifts() {
    return this.notes().map(f => ({ f, fm: f.text.startsWith('---') ? frontmatter(f.text) : {} })).filter(x => x.fm.type === 'glovo-зміна' && /^\d{4}-\d\d-\d\d/.test(x.fm.date)).map(({ fm }) => { const n = k => parseFloat(fm[k]) || 0; return { date: fm.date.slice(0, 10), hours: n('hours'), net: n('income') + n('tips') + n('bonus') - n('expenses') }; });
  }
  async saveWeek(from, { good, bad, goals, facts }) {
    const id = weekId(from), to = shift(from, 6), dir = folder(this.dailyPath(from)), path = `${dir ? dir + '/' : ''}Тижні/Тижневий огляд_${id}.md`, tpl = this.templates().map(p => this.files.get(p)).find(f => frontmatter(f.text).type === 'тижневий-огляд');
    let t = setFront(this.fill(tpl?.text.replace(/\r/g, '') || '---\ntype: тижневий-огляд\n---\n## Тиждень у цифрах\n## Що вдалося\n## Що не вийшло і чому\n', path), { type: 'тижневий-огляд', week: id, date: to });
    const plan = '3 цілі на наступний тиждень', s = section(t.split('\n'), plan);
    if (s && goals.length) { const l = t.split('\n'); t = [...l.slice(0, s[0] + 1), ...l.slice(s[0] + 1, s[1]).filter(x => !/^\s*- \[ \]\s*$/.test(x)), ...l.slice(s[1])].join('\n'); }
    t = addTo(t, 'Тиждень у цифрах', facts.map(x => `- ${x}`));
    if (good.trim()) t = addTo(t, 'Що вдалося', [item('', good)]);
    if (bad.trim()) t = addTo(t, 'Що не вийшло і чому', [item('', bad)]);
    if (goals.length) t = addTo(t, plan, goals.map(g => `- [ ] ${g.replace(/\s+/g, ' ')} 📅 ${shift(to, 7)}`));
    return this.save(path, t);
  }

  // ---------- Справа, що застрягла ----------
  // Стару справу закриваємо позначкою [-], тож плагін більше не переносить її на завтра
  dropTask(path, line, was, step) {
    return this.change(path, step ? 'крок у' : 'задача в', t => {
      const lines = (t ?? '').split('\n'), at = lines[line]?.replace(/\r$/, '') === was ? line : -1;
      if (at < 0) throw new ApiError(410, 'Нотатка щойно змінилася. Онови сторінку й спробуй ще раз.');
      const cr = lines[at].endsWith('\r') ? '\r' : '';
      lines[at] = `${was.replace(/\[[ /]\]/, '[-]')} ❌ ${dayKey(new Date())}${cr}`;
      if (step) lines.splice(at + 1, 0, `${/^\s*/.exec(was)[0]}- [ ] ${step.replace(/\s+/g, ' ').trim()}${cr}`);
      return lines.join('\n');
    });
  }

  // ---------- З чим зв'язати нотатку ----------
  words() {
    if (this.bag?.rev === this.rev) return this.bag;
    const all = this.notes().filter(f => !this.diary(f.path) && !['розділ', 'glovo-зміна', 'профіль', 'тренування', 'тижневий-огляд'].includes(frontmatter(f.text).type) && !/^\s*$/.test(folder(f.path))), df = new Map(), docs = new Map();
    for (const f of all) {
      const tf = new Map();
      for (const w of (title(f.path) + ' ' + title(f.path) + ' ' + plain(f.text.replace(/https?:\S+/g, ' '))).toLowerCase().match(/[\p{L}’']{4,}/gu) || []) { const k = w.slice(0, 5), x = tf.get(k) || { n: 0, w }; x.n++; if (w.length < x.w.length) x.w = w; tf.set(k, x); }
      docs.set(f.path, tf);
      for (const k of tf.keys()) df.set(k, (df.get(k) || 0) + 1);
    }
    const N = docs.size;
    for (const tf of docs.values()) { let len = 0; for (const [k, x] of tf) { x.v = df.get(k) < 2 ? 0 : (1 + Math.log(x.n)) * Math.log(N / df.get(k)); len += ((1 + Math.log(x.n)) * Math.log(N / df.get(k))) ** 2; } len = Math.sqrt(len) || 1; for (const x of tf.values()) x.v /= len; }
    return this.bag = { rev: this.rev, docs, df };
  }
  diary(path) { const dir = folder(this.dailyPath('2000-01-01')); return !!dir && path.startsWith(dir + '/'); }
  // Згадку назви можна зробити посиланням прямо в тексті
  mention(text, name) {
    if (name.length < 4) return null;
    const re = new RegExp(`(?<![\\p{L}\\p{N}_])(${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(${/\p{L}{5}$/u.test(name) ? '\\p{Ll}{0,3}' : ''})(?![\\p{L}\\p{N}_])`, 'iu'), lines = text.split('\n');
    let fence = false, front = /^\uFEFF?---\r?$/.test(lines[0]);
    for (let i = 0; i < lines.length; i++) {
      if (front) { if (i && /^---\r?$/.test(lines[i])) front = false; continue; }
      if (/^\s*(>\s*)*(```|~~~)/.test(lines[i])) { fence = !fence; continue; }
      if (fence || /^\s*(#|\||>\s*\[!)/.test(lines[i])) continue;
      const free = lines[i].replace(/`[^`]*`|!?\[\[[^\]]*\]\]|!?\[[^\]]*\]\([^)]*\)|https?:\S+/g, x => '\u0000'.repeat(x.length)), m = re.exec(free);
      if (m) return { line: i, at: m.index, len: m[0].length, text: m[0] };
    }
    return null;
  }
  related(path, find) {
    const f = this.files.get(path), near = new Set(this.backlinks(path)), { docs, df } = this.words(), rare = k => df.get(k) <= Math.max(3, docs.size * .12), mine = docs.get(path), out = [];
    for (const m of f.text.matchAll(/\[\[([^\]|#^]+)/g)) near.add(find(m[1].replace(/\\$/, ''), path));
    for (const [p, tf] of docs) {
      if (p === path || near.has(p)) continue;
      const hit = this.mention(f.text, title(p));
      if (hit) { out.push({ path: p, score: 2, said: hit.text }); continue; }
      if (!mine) continue;
      const both = []; let score = 0;
      for (const [k, x] of mine) { const y = tf.get(k); if (y) { score += x.v * y.v; if (rare(k)) both.push([x.v * y.v, x.w]); } }
      if (score > .2 && both.length) out.push({ path: p, score, shared: both.sort((a, b) => b[0] - a[0]).slice(0, 3).map(b => b[1]) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 3);
  }
  linkTo(path, to) {
    const name = title(to), same = [...this.files.keys()].filter(p => title(p).toLowerCase() === name.toLowerCase()).length > 1, target = same ? to.replace(/\.md$/, '') : name;
    return this.change(path, "зв'язок у", t => {
      const hit = this.mention(t ?? '', name);
      if (!hit) return addTo(t ?? '', "Пов'язане", [`- [[${target}${same ? '|' + name : ''}]]`]);
      const lines = t.split('\n'), l = lines[hit.line];
      lines[hit.line] = `${l.slice(0, hit.at)}[[${target}${hit.text === target ? '' : '|' + hit.text}]]${l.slice(hit.at + hit.len)}`;
      return lines.join('\n');
    });
  }
  info(key) {
    const path = this.dailyPath(key), f = this.files.get(path);
    if (!f) return { key, path, exists: false, mood: null, text: '' };
    const main = tasks(f.text).filter(t => section(f.text.split(/\r?\n/), TODO)?.[0] < t.line), first = /^\s*- \*\*Головне на сьогодні:\*\*\s*(.+)$/m.exec(f.text)?.[1] || main[0]?.text;
    const own = plain(f.text.replace(/^#{1,6} .*$/gm, ''));
    return { key, path, exists: true, filled: own.length > 0, closed: !!this.part(f.text, EVENING), mood: moodOf(f.text), text: plain(first || own).slice(0, 90) };
  }
  dashboard() {
    const today = dayKey(new Date()), all = this.notes(), open = [], projects = [], shifts = [], inboxDir = [...new Set(all.map(f => f.path.split('/')[0]))].find(d => /inbox|вхідні/i.test(d));
    const dailies = new Set(Array.from({ length: 60 }, (_, i) => this.dailyPath(shift(today, -i))));
    for (const f of all) {
      const list = tasks(f.text);
      for (const t of list) if (!t.done && t.due) open.push({ ...t, path: f.path });
      const fm = f.text.startsWith('---') ? frontmatter(f.text) : {};
      if (/^(про[єе]кт|project-hub)$/i.test(fm.type) && fm.status && !DONE_STATUS.test(fm.status)) projects.push({ path: f.path, deadline: /^\d{4}-\d{2}-\d{2}/.exec(fm.deadline)?.[0] || null, done: list.filter(t => t.done).length, total: list.length });
      if (fm.type === 'glovo-зміна' && /^\d{4}-\d{2}/.test(fm.date)) { const n = k => parseFloat(fm[k]) || 0; shifts.push({ path: f.path, date: fm.date.slice(0, 10), hours: n('hours'), orders: n('orders'), km: n('km'), tips: n('tips'), spent: n('expenses'), net: n('income') + n('tips') + n('bonus') - n('expenses') }); }
    }
    const byDue = (a, b) => a.due.localeCompare(b.due) || b.hot - a.hot, week = shift(today, 7);
    let streak = 0;
    for (let k = this.info(today).filled ? today : shift(today, -1); this.info(k).filled; k = shift(k, -1)) streak++;
    const recent = all.filter(f => this.dates.has(f.path) && !dailies.has(f.path)).sort((a, b) => this.dates.get(b.path) - this.dates.get(a.path));
    const old = all.filter(f => !this.dates.has(f.path) && !dailies.has(f.path) && plain(f.text).length > 60).sort((a, b) => a.path < b.path ? -1 : 1);
    const brief = f => ({ path: f.path, at: this.dates.get(f.path), text: plain(f.text).slice(0, 160) }), seed = Math.floor(fromKey(today) / 864e5);
    shifts.sort((a, b) => b.date.localeCompare(a.date));
    const note = this.files.get(this.dailyPath(today)) || null;
    return {
      today, note, path: this.dailyPath(today), morning: this.morning(), streak, plan: note ? tasks(note.text).filter(t => !t.dropped).map(t => ({ ...t, days: t.done ? 0 : this.carried(t.text, today) })) : [], shift: this.shiftNote(today), glovo: shifts.length > 0 || [...this.files.values()].some(f => /^type:\s*glovo-зміна\s*$/m.test(f.text.slice(0, 400))), profile: this.profile(),
      hot: open.filter(t => t.due <= today).sort(byDue), soon: open.filter(t => t.due > today && t.due <= week).sort(byDue),
      projects: projects.sort((a, b) => (a.deadline || '9').localeCompare(b.deadline || '9')), inboxDir, inbox: inboxDir ? all.filter(f => f.path.startsWith(inboxDir + '/')).map(brief) : [],
      recent: recent.slice(0, 6).map(brief), remember: old.length ? brief(old[seed * 7 % old.length]) : null, days: Array.from({ length: 30 }, (_, i) => this.info(shift(today, i - 29))), shifts,
    };
  }
  month(m) { const [y, mo] = m.split('-').map(Number); return Array.from({ length: new Date(y, mo, 0).getDate() }, (_, i) => this.info(`${m}-${pad(i + 1)}`)); }
  backlinks(path) {
    const base = path.replace(/\.md$/, '').toLowerCase(), name = base.split('/').pop();
    return this.notes().filter(f => f.path !== path && [...f.text.matchAll(/\[\[([^\]|#^]+)/g)].some(m => { const t = m[1].trim().replace(/\\$/, '').replace(/\.md$/i, '').toLowerCase(); return t === base || t === name; })).map(f => f.path);
  }
  search(q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8), out = [];
    for (const f of words.length ? this.files.values() : []) {
      const name = f.path.replace(/\.md$/, '').toLowerCase(), t = title(name), text = f.text.toLowerCase();
      if (!words.every(w => name.includes(w) || text.includes(w))) continue;
      const score = words.reduce((n, w) => n + (t === w ? 8 : t.startsWith(w) ? 5 : t.includes(w) ? 4 : name.includes(w) ? 1 : 0), 0) - (this.service && f.path.startsWith(this.service + '/') ? 3 : 0);
      const body = plain(f.text), hit = words.map(w => body.toLowerCase().indexOf(w)).find(i => i >= 0) ?? -1, a = Math.max(0, hit - 50);
      out.push({ path: f.path, score, snippet: hit < 0 ? '' : (a ? '…' : '') + body.slice(a, hit + 110) });
    }
    return out.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path, 'uk')).slice(0, 40);
  }
  folderOf(p) { return folder(p); }
}
