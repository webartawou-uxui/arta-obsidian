// Сховище Obsidian у приватному репозиторії: читання, запис і все, що показує дашборд
import { ApiError, b64, unb64 } from './gh.js';
import { addTo, dayKey, folder, formatDate, fromKey, frontmatter, item, moodOf, pad, plain, section, shift, tasks, title } from './util.js';

const IMG = /\.(png|jpe?g|gif|webp|svg|avif)$/i, SETTINGS = '.arta/settings.json';
export const ROTATE = ['Що вчора вийшло добре?', 'Що сьогодні може завадити і як це обійти?', 'Що нового стало відомо за вчора?', 'За що сьогодні хочеться подякувати?', 'Яка думка зараз крутиться в голові?', 'Що приємного можна зробити сьогодні для себе?', 'Яку ідею шкода було б забути?'];
const LABELS = ['Добре вчора', 'Може завадити', 'Нове', 'Вдячність', 'Думка', 'Для себе', 'Ідея'];
const enc = p => p.split('/').map(encodeURIComponent).join('/');
const TODO = 'Головне сьогодні', MORNING = 'Ранок', THOUGHTS = ['Ідеї / думки', 'Думки дня'];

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
    const path = this.dailyPath(key), d = new Date(), tpl = (this.daily?.template || '').replace(/\.md$/, '') + '.md';
    let text = (this.files.get(tpl)?.text || '').replace(/{{\s*title\s*}}/gi, () => title(path))
      .replace(/{{\s*(date|time)\s*(?::([^}]*))?}}/gi, (all, k, f) => formatDate(d, (f || (k.toLowerCase() === 'date' ? 'YYYY-MM-DD' : 'HH:mm')).trim()) ?? all);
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
  // Як у плагіні Tasks: закрита задача отримує дату
  toggle(path, line, was) {
    return this.change(path, 'задача в', t => {
      const lines = (t ?? '').split('\n'), re = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)(.)(\]\s+)(.*?)(\r?)$/;
      const old = this.files.get(path)?.text.split('\n')[line];
      if (old === undefined || lines[line] !== old || was !== old.replace(/\r$/, '')) throw new ApiError(410, 'Нотатка щойно змінилася. Онови сторінку й спробуй ще раз.');
      const m = re.exec(old);
      if (!m) throw new ApiError(400, 'Тут немає задачі');
      if (m[4].includes('🔁')) throw new ApiError(400, 'Повторювану задачу краще закрити в Obsidian, щоб створилася наступна');
      const close = /[ /]/.test(m[2]), rest = m[4].replace(/\s*✅\uFE0F?\s*\d{4}-\d{2}-\d{2}/u, '');
      lines[line] = `${m[1]}${close ? 'x' : ' '}${m[3]}${rest}${close ? ` ✅ ${dayKey(new Date())}` : ''}${m[5]}`;
      return lines.join('\n');
    });
  }

  // ---------- Огляди ----------
  get service() { return (this.daily?.template || '').split('/').slice(0, -1)[0] || null; }
  notes() { const s = this.service; return [...this.files.values()].filter(f => !s || !f.path.startsWith(s + '/')); }
  info(key) {
    const path = this.dailyPath(key), f = this.files.get(path);
    if (!f) return { key, path, exists: false, mood: null, text: '' };
    const main = tasks(f.text).filter(t => section(f.text.split(/\r?\n/), TODO)?.[0] < t.line), first = /^\s*- \*\*Головне на сьогодні:\*\*\s*(.+)$/m.exec(f.text)?.[1] || main[0]?.text;
    const own = plain(f.text.replace(/^#{1,6} .*$/gm, ''));
    return { key, path, exists: true, filled: own.length > 0, mood: moodOf(f.text), text: plain(first || own).slice(0, 90) };
  }
  dashboard() {
    const today = dayKey(new Date()), all = this.notes(), open = [], projects = [], shifts = [], inboxDir = [...new Set(all.map(f => f.path.split('/')[0]))].find(d => /inbox|вхідні/i.test(d));
    const dailies = new Set(Array.from({ length: 60 }, (_, i) => this.dailyPath(shift(today, -i))));
    for (const f of all) {
      const list = tasks(f.text);
      for (const t of list) if (!t.done && t.due) open.push({ ...t, path: f.path });
      const fm = f.text.startsWith('---') ? frontmatter(f.text) : {};
      if (/^про[єе]кт$/i.test(fm.type) && fm.status === 'в-процесі') projects.push({ path: f.path, deadline: /^\d{4}-\d{2}-\d{2}/.exec(fm.deadline)?.[0] || null, done: list.filter(t => t.done).length, total: list.length });
      if (fm.type === 'glovo-зміна' && /^\d{4}-\d{2}/.test(fm.date)) { const n = k => parseFloat(fm[k]) || 0; shifts.push({ path: f.path, date: fm.date.slice(0, 10), hours: n('hours'), orders: n('orders'), net: n('income') + n('tips') + n('bonus') - n('expenses') }); }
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
      today, note, path: this.dailyPath(today), morning: this.morning(), streak, plan: note ? tasks(note.text) : [],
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
