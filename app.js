import { PH } from './icons.js';
import { esc, noteHref, render, renderLine, resolver } from './md.js';
import { Session } from './gh.js';
import { ROTATE, Vault } from './vault.js';
import { Atlas } from './map.js';
import { VIEWS, kindOf, pages } from './pages.js';
import { LABELS, buildText, goodKey, parseProps, setProp, widget } from './props.js';
import { dayKey, folder, frontmatter, plain, title } from './util.js';

// Сторінку не можна вбудувати в чужий сайт
if (top !== self) { document.body.textContent = ''; throw new Error('framed'); }

const $ = (s, r = document) => r.querySelector(s);
const icon = (n, size = 20) => { const f = n.endsWith('!'); return `<svg width="${size}" height="${size}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${PH[f ? n.slice(0, -1) : n][f ? 1 : 0]}</svg>`; };
const act = (a, id) => `data-act="${a}"${id === undefined ? '' : ` data-id="${esc(id)}"`}`;
const btn = (text, i, kind, a, id, extra = '') => `<button type="button" class="btn ${kind}" ${act(a, id)} ${extra}>${i ? icon(i) : ''}${esc(text)}</button>`;
const FACES = ['smiley-sad', 'smiley-nervous', 'smiley-meh', 'smiley', 'smiley-wink'];
const MOODS = ['Погано', 'Так собі', 'Нормально', 'Добре', 'Чудово'];
const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
// Світлі тони однакової сили: на кожному читається чорний текст кнопки, а сам колір видно на темному тлі
const ACCENTS = [['lime', 'Лайм', '#b7ff5a'], ['mint', 'М\'ята', '#6ff2c0'], ['aqua', 'Аква', '#6fe6ec'], ['sky', 'Небо', '#8cc8ff'], ['lavender', 'Лаванда', '#bdb2ff'],
  ['orchid', 'Орхідея', '#eda6ff'], ['pink', 'Рожевий', '#ffa6cf'], ['apricot', 'Абрикос', '#ffb58a'], ['lemon', 'Лимон', '#ffe76b'], ['white', 'Білий', '#ededed']];
const HOBBY = { '🎨': 'pen-nib', '🎬': 'video-camera', '🏐': 'volleyball', '💻': 'code', '📚': 'book-open', '🎮': 'game-controller', '🎧': 'headphones', '🎵': 'music-notes', '📷': 'camera', '🎓': 'graduation-cap', '🏋': 'barbell', '✈': 'airplane-tilt', '🛵': 'moped', '🚀': 'rocket-launch', '📁': 'folder' };
const plural = (n, a, b, c) => { const x = n % 10, y = n % 100; return `${n} ${x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c}`; };
const longDate = k => new Date(k + 'T12:00').toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = k => new Date(k + 'T12:00').toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
const cap = s => s[0].toUpperCase() + s.slice(1);
const money = n => Math.round(n).toLocaleString('uk-UA') + ' ₴';
function ago(t) {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 6e4);
  if (m < 1) return 'щойно';
  if (m < 60) return `${m} хв тому`;
  if (m < 1440) return `${Math.round(m / 60)} год тому`;
  const d = Math.round(m / 1440);
  return d < 31 ? `${plural(d, 'день', 'дні', 'днів')} тому` : new Date(t).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
}
const when = due => { const d = Math.round((new Date(due + 'T12:00') - new Date(dayKey(new Date()) + 'T12:00')) / 864e5); return d === 0 ? 'сьогодні' : d === 1 ? 'завтра' : d === -1 ? 'вчора' : d < 0 ? `${plural(-d, 'день', 'дні', 'днів')} тому` : shortDate(due); };

let toastTimer;
function toast(text, bad) {
  $('#toast').innerHTML = `<div class="toast${bad ? ' bad' : ''}">${icon(bad ? 'warning-circle!' : 'check-circle!')}<span class="f">${esc(text)}</span></div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').innerHTML = ''; }, bad ? 7000 : 3000);
}

// ---------- Стан ----------
let V = null; // відкрите сховище; null, поки не введено пароль
const fresh = () => ({ find: () => null, rev: -1, tree: { files: [], images: [] }, edit: null, m: {}, thought: '', kind: 'thought', shift: null, open: new Set(), month: null, imgs: new Map() });
let S = fresh();
const route = () => { const [, page = '', ...rest] = location.hash.split('/'); let arg = ''; try { arg = decodeURIComponent(rest.join('/')); } catch {} return { page: page || 'home', arg }; };
function paint(id) { const a = ACCENTS.find(x => x[0] === id) || ACCENTS[0]; document.documentElement.style.setProperty('--wink', a[2]); try { localStorage['arta:accent'] = a[0]; } catch {} }
paint(localStorage['arta:accent']);

// ---------- Вхід ----------
const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new?name=ArtaObsidian&description=' + encodeURIComponent('Нотатки для ArtaObsidian') + '&expires_in=365&contents=write';
const field = (id, label, extra, hint = '') => `<div class="q"><label class="label t2" for="${id}">${label}</label><input class="input" id="${id}" ${extra}>${hint ? `<span class="small t2">${hint}</span>` : ''}</div>`;
const remember = '<label class="remember small"><input type="checkbox" id="keep"> Не питати пароль тут 30 днів. Вмикай лише на своєму пристрої</label>';
async function door(mode, err = '') {
  document.body.className = 'out';
  $('#side').innerHTML = ''; $('#layer').innerHTML = '';
  document.title = 'ArtaObsidian';
  mode ||= await Session.hasDevice() ? 'unlock' : 'connect';
  const head = `<div class="row"><img src="logo.svg" width="40" height="40" alt=""><span class="h3">ArtaObsidian</span></div>`;
  $('#main').innerHTML = mode === 'unlock'
    ? `<div class="door">${head}<div class="col"><h1 class="display">Вхід</h1><p class="t2">Нотатки на цьому пристрої зашифровано</p></div><form data-form="unlock"><input type="text" name="username" value="ArtaObsidian" autocomplete="username" hidden>${field('pass', 'Пароль', 'type="password" autocomplete="current-password" required')}${remember}<span class="small err" id="err" role="alert">${esc(err)}</span><button class="btn accent">Увійти</button></form><button type="button" class="linkbtn small" ${act('reset')}>Не пам'ятаю пароль або змінився токен</button></div>`
    : `<div class="door">${head}<div class="col"><h1 class="display">Підключення</h1><p class="t2">Один раз на кожному пристрої. Потім вистачить пароля.</p></div>
      <ol class="small"><li><a href="${TOKEN_URL}" target="_blank" rel="noopener noreferrer">Відкрий створення токена на GitHub</a></li><li>У Repository access вибери Only select repositories, а там лише репозиторій із нотатками</li><li>Перевір, що в Permissions стоїть Contents: Read and write, і створи токен</li></ol>
      <form data-form="connect">${field('repo', 'Приватний репозиторій', 'type="text" placeholder="ім\'я/назва" autocapitalize="none" spellcheck="false" autocomplete="username" required')}${field('token', 'Токен', 'type="password" placeholder="github_pat_…" autocomplete="off" required')}${field('pass', 'Придумай пароль для входу', 'type="password" autocomplete="new-password" minlength="10" required', 'Щонайменше 10 символів. Його ніде не можна відновити, лише підключити пристрій заново.')}${remember}<span class="small err" id="err" role="alert">${esc(err)}</span><button class="btn accent">Підключити</button></form></div>`;
  $('#main input:not([hidden])')?.focus();
}
async function enter(session) {
  const v = new Vault(session);
  document.body.className = 'out';
  $('#main').innerHTML = `<div class="door"><div class="row"><img src="logo.svg" width="40" height="40" alt=""><span class="h3" id="ptext">Відкриваю нотатки</span></div><div class="progress"><i></i></div></div>`;
  await v.sync((n, all) => { const p = $('.progress i'); if (p) { p.style.width = `${n / all * 100}%`; $('#ptext').textContent = `Відкриваю нотатки: ${n} із ${all}`; } });
  V = v; S = fresh();
  if (v.settings.accent) paint(v.settings.accent);
  document.body.className = '';
  touch();
  await show();
  if (v.offline) toast('Без інтернету: показую останню збережену копію', true);
}
async function submit(form) {
  const b = $('button.btn', form), val = id => $('#' + id, form).value;
  b.disabled = true; $('#err').textContent = '';
  try {
    const s = form.dataset.form === 'unlock' ? await Session.unlock(val('pass')) : await Session.connect({ repo: val('repo'), token: val('token'), password: val('pass') });
    if ($('#keep').checked) await s.remember(30);
    await enter(s);
  } catch (e) { if ($('#err')) { $('#err').textContent = e.message; b.disabled = false; $('#pass')?.focus(); } else await door('', e.message); }
}
async function lock() { V = null; S = fresh(); await Session.lock(); await door('unlock'); }
// Без "не питати пароль" сайт закривається після 30 хвилин простою
let idle;
function touch() { clearTimeout(idle); idle = setTimeout(async () => { if (V && !await Session.resume()) { await keepDraft(); await lock(); } }, 30 * 6e4); }

// Чернетки теж зашифровані
let draftTimer;
const keepDraft = async () => { clearTimeout(draftTimer); if (V && S.edit) await V.s.draftPut(S.edit.path, { text: S.edit.text, sha: S.edit.sha }); };

// ---------- Меню ----------
function treeHtml() {
  const root = { dirs: new Map(), files: [] };
  for (const f of S.tree.files) {
    let at = root, acc = '';
    for (const d of f.path.split('/').slice(0, -1)) { acc += (acc ? '/' : '') + d; if (!at.dirs.has(d)) at.dirs.set(d, { dirs: new Map(), files: [], path: acc }); at = at.dirs.get(d); }
    at.files.push(f.path);
  }
  const cur = route().page === 'n' ? route().arg : '', cmp = (a, b) => a.localeCompare(b, 'uk', { numeric: true });
  const draw = n => [...n.dirs].sort((a, b) => cmp(a[0], b[0])).map(([name, d]) =>
    `<details data-dir="${esc(d.path)}"${S.open.has(d.path) || cur.startsWith(d.path + '/') ? ' open' : ''}><summary class="leaf"><span class="tw">${icon('caret-right', 12)}</span>${icon('folder', 16)}<span class="cut">${esc(name)}</span></summary><div>${draw(d)}</div></details>`).join('')
    + n.files.sort(cmp).map(p => `<a class="leaf${p === cur ? ' on' : ''}" href="${noteHref(p)}"${p === cur ? ' aria-current="page"' : ''}>${icon('note', 16)}<span class="cut">${esc(title(p))}</span></a>`).join('');
  return draw(root);
}
// Розділи — папки, на нотатки з яких вказує «Профіль». Адреса розділу: #/s/шлях до папки
const secHref = (dir, view = '') => '#/s/' + encodeURIComponent(dir + (view ? '//' + view : ''));
const split = arg => { const [dir, view = ''] = arg.split('//'); return [dir, view]; };
const sections = () => (S.home.profile.hobbies.length ? S.home.profile.hobbies : V.guess()).map(x => V.hobby(x, S.find)).filter((x, i, all) => x.dir && all.findIndex(y => y.dir === x.dir) === i);
const secOf = path => sections().filter(x => path === x.dir || path.startsWith(x.dir + '/')).sort((a, b) => b.dir.length - a.dir.length)[0];
function side() {
  const p = route().page, scroll = $('.menu')?.scrollTop || 0, h = S.home, secs = sections(), at = p === 's' || p === 'n' ? secOf(split(route().arg)[0])?.dir : '', here = secs.find(x => x.dir === at);
  const nav = (href, i, t, on, dot) => `<a class="nav-item${on ? ' on' : ''}" href="${href}" aria-label="${t}"${on ? ' aria-current="page"' : ''}>${icon(i + (on ? '!' : ''))}<span>${t}</span>${dot ? '<span class="dot" title="Ранок ще не записано"></span>' : ''}</a>`;
  $('#side').innerHTML = `<div class="brand"><img src="logo.svg" width="32" height="32" alt=""><span class="h3 f">ArtaObsidian</span><button type="button" class="iconbtn" aria-label="Заблокувати" title="Заблокувати" ${act('lock')}>${icon('lock-simple')}</button></div>
    <button type="button" class="search" ${act('find')}>${icon('magnifying-glass', 16)}<span class="f">Пошук</span><span class="key small">Ctrl K</span></button>
    <nav class="nav" aria-label="Головне меню">${nav('#/', 'squares-four', 'Дашборд', p === 'home', !h.morning.done)}${nav('#/calendar', 'calendar-blank', 'Календар', p === 'calendar')}${nav('#/s', 'folders', 'Мої сторінки', p === 's').replace('class="nav-item', 'class="phone nav-item')}${nav('#/notes', 'compass', 'Сховище', p === 'notes')}${nav('#/settings', 'gear-six', 'Налаштування', p === 'settings')}</nav>
    <div class="menu"><div class="tree-head"><span class="label">Мої сторінки</span>${h.profile.path ? `<a class="iconbtn" href="${noteHref(h.profile.path)}" aria-label="Змінити сторінки" title="Змінити сторінки">${icon('pencil-simple', 16)}</a>` : ''}</div>
    <div class="nav pagesnav">${secs.map(x => { const on = here === x, kind = on && p === 's' ? VIEWS[kindOf(x.icon)] : null, now = kind && split(route().arg)[1]; return `<a class="nav-item${on ? ' on' : ''}" href="${secHref(x.dir)}"${on && !now ? ' aria-current="page"' : ''}>${badge(x)}<span class="cut f">${esc(x.name)}</span></a>${kind ? `<div class="subnav">${kind.slice(1).map(([v, n]) => `<a class="nav-item proj${now === v ? ' in' : ''}" href="${secHref(x.dir, v)}">${n}</a>`).join('')}</div>` : ''}`; }).join('')}</div>
    <div class="tree-head"><span class="label">Папки</span><button type="button" class="iconbtn" aria-label="Нова нотатка" title="Нова нотатка" ${act('new')}>${icon('file-plus')}</button></div>
    <div class="tree">${treeHtml()}</div></div>
    <a class="side-foot" href="#/settings" title="Налаштування"><div class="col f" style="gap:0"><span class="strong cut">${esc(h.profile.name || 'Мій профіль')}</span><span class="small t2 cut">${h.streak ? `${plural(h.streak, 'день', 'дні', 'днів')} поспіль у щоденнику` : 'Почни серію сьогодні'}</span></div><span class="${h.streak ? 'lime' : 't2'}">${icon('fire!')}</span></a>`;
  $('.menu').scrollTop = scroll;
}

// ---------- Дашборд ----------
const badge = (h, cls = '') => `<span class="${cls}">${HOBBY[h.icon] ? icon(HOBBY[h.icon] + '!', 18) : esc(h.icon)}</span>`;
const card = (i, name, body, right = '') => `<section class="card"><div class="row">${icon(i)}<h2 class="h3 f cut">${name}</h2>${right}</div>${body}</section>`;
const quiet = t => `<p class="quiet">${t}</p>`;
const count = n => n ? `<span class="n">${n}</span>` : '';
const noteRow = (f, i = 'note') => `<a class="item" href="${noteHref(f.path)}">${icon(i)}<span class="col f"><span class="row between"><span class="strong cut">${esc(title(f.path))}</span><span class="small t2" style="flex:none">${ago(f.at)}</span></span>${f.text ? `<span class="small t2 cut2">${esc(f.text)}</span>` : ''}</span></a>`;
const todo = (t, path, from) => `<div class="todo${t.done ? ' done' : ''}"><button type="button" class="check" role="checkbox" aria-checked="${t.done}" aria-label="${esc(t.text)}" ${act('toggle', JSON.stringify([path, t.line]))}>${t.done ? icon('check', 12) : ''}</button><span class="col f" style="gap:0"><span class="tx">${renderLine(t.text, S.find)}</span>${from ? `<a class="small t2 cut" href="${noteHref(path)}">${esc(title(path))}</a>` : ''}${t.days > 2 ? `<span class="small warn">${plural(t.days, 'день', 'дні', 'днів')} переноситься. Спробуй розбити на крок до 15 хвилин</span>` : ''}</span>${t.due ? `<span class="small due ${t.due < S.home.today && !t.done ? 'late' : 't2'}">${when(t.due)}</span>` : ''}</div>`;
const todos = (l, from) => `<div class="todos">${l.map(t => todo(t, t.path, from)).join('')}</div>`;
function homePage() {
  const h = S.home, hour = new Date().getHours(), plan = h.plan.map(t => ({ ...t, path: h.path })), left = plan.filter(t => !t.done).length;
  const hello = hour < 5 ? 'Доброї ночі' : hour < 12 ? 'Доброго ранку' : hour < 18 ? 'Доброго дня' : 'Доброго вечора';
  const head = h.hot.length ? `Горить ${plural(h.hot.length, 'задача', 'задачі', 'задач')}` : left ? `На сьогодні ще ${plural(left, 'справа', 'справи', 'справ')}` : plan.length ? 'На сьогодні все зроблено' : hello;
  const load = (n, name, c, i) => `<div class="load${n ? '' : ' zero'}" style="--c:${c}"><div class="bars">${'<i></i>'.repeat(Math.max(1, Math.min(n, 8)))}</div><div class="row"><span style="color:${n ? c : 'var(--t2)'}">${icon(i + '!', 16)}</span><b>${n}</b><span class="t2 cut">${name}</span></div></div>`;
  const hero = `<section class="card hero"><div class="f"><div class="top"><div class="col"><span class="small t2">${hello}${h.profile.name ? `, ${esc(h.profile.name)}` : ''}. ${cap(longDate(h.today))}</span><h1>${head}</h1></div><div class="row g8 acts">${h.glovo ? btn('Сьогоднішня зміна в Glovo', 'moped', 'secondary', 'shift') : ''}${h.morning.done ? btn('Нова нотатка', 'note-pencil', 'accent', 'new') : btn('Записати ранок', 'sun-horizon', 'accent', 'tomorning')}</div></div>
    <div class="loads">${load(h.hot.length, 'Горить', 'var(--err)', 'fire')}${load(left, 'На сьогодні', 'var(--wink)', 'calendar-check')}${load(h.soon.length, 'За 7 днів', 'var(--warn)', 'clock')}${load(h.inbox.length, 'В Inbox', 'var(--info)', 'tray')}</div></div></section>`;
  const q = (id, label, body) => `<div class="q"><span class="h3" id="${id}">${esc(label)}</span>${body}</div>`;
  const line = (k, id) => `<textarea class="input" rows="1" data-m="${k}" aria-labelledby="${id}" placeholder="Вистачить кількох слів">${esc(S.m[k] || '')}</textarea>`;
  const morning = h.morning.done ? '' : `<section class="card morning" id="morning" aria-label="Ранкові питання">${q('q0', 'Як настрій?', `<div class="moods" role="radiogroup" aria-labelledby="q0">${FACES.map((f, k) => `<button type="button" class="mood m${k + 1}" role="radio" aria-checked="${S.m.mood === k + 1}" aria-label="${MOODS[k]}" title="${MOODS[k]}" ${act('mood', k + 1)}>${icon(f + (S.m.mood === k + 1 ? '!' : ''), 28)}</button>`).join('')}</div>`)}${q('q1', 'Яка одна справа сьогодні найважливіша?', line('main', 'q1'))}${q('q2', h.morning.question, line('answer', 'q2'))}<div class="row between"><span class="small t2">Порожні питання просто пропустимо</span>${btn('Записати', 'check', 'accent', 'morning')}</div></section>`;
  const add = `<form class="addrow" data-form="task"><input class="input f" id="newtask" placeholder="Нова справа" aria-label="Нова справа" autocomplete="off" value="${esc(S.newtask || '')}"><input class="input${S.due ? ' set' : ''}" type="date" id="newdue" aria-label="Дедлайн" title="Дедлайн" value="${esc(S.due || '')}"><button class="btn secondary" aria-label="Додати справу">${icon('plus')}</button></form>`;
  const project = p => { const on = p.total ? Math.round(p.done / p.total * 20) : 0; return `<a class="item" href="${noteHref(p.path)}">${icon('folder-star')}<span class="col f" style="gap:0"><span class="row between"><span class="strong cut">${esc(title(p.path))}</span><span class="small ${p.deadline && p.deadline < h.today ? 'late' : 't2'}" style="flex:none">${p.deadline ? when(p.deadline) : 'без дедлайну'}</span></span><span class="meter">${Array.from({ length: 20 }, (_, i) => `<i class="${i < on ? 'on' : ''}"></i>`).join('')}</span><span class="small t2" style="margin-top:6px">${p.total ? `Зроблено ${p.done} із ${p.total}` : 'Ще без задач'}</span></span></a>`; };
  const month = h.today.slice(0, 7), mine = h.shifts.filter(s => s.date.startsWith(month)), sum = k => mine.reduce((n, s) => n + s[k], 0), last = h.shifts.slice(0, 10).reverse(), top = Math.max(1, ...last.map(s => s.net));
  const glovo = h.shifts.length ? card('moped', `Glovo, ${MONTHS[+month.slice(5) - 1].toLowerCase()}`, `<div class="row between"><div class="col" style="gap:0"><span class="big">${money(sum('net'))}</span><span class="small t2">${mine.length ? `${plural(mine.length, 'зміна', 'зміни', 'змін')}${sum('hours') ? `, ${money(sum('net') / sum('hours'))} за годину` : ''}` : 'Цього місяця змін ще не було'}</span></div><div class="chart" style="width:45%;justify-content:flex-end">${last.map(s => `<a href="${noteHref(s.path)}" style="height:${Math.max(6, s.net / top * 100)}%" title="${shortDate(s.date)}: ${money(s.net)}" aria-label="${shortDate(s.date)}: ${money(s.net)}"></a>`).join('')}</div></div>`, `<button type="button" class="small t2" ${act('shift')}>${h.shift.exists ? 'Змінити сьогоднішню' : 'Додати зміну'}</button>`) : '';
  const filled = h.days.filter(d => d.mood).length;
  const write = `<div class="seg" role="radiogroup" aria-label="Куди записати">${[['thought', 'Думка'], ['done', 'Зроблено']].map(([k, n]) => `<button type="button" role="radio" aria-checked="${S.kind === k}" ${act('kind', k)}>${n}</button>`).join('')}</div>`;
  return `${hero}<div class="split"><div class="stack">${morning}
    ${card('calendar-check', 'Сьогодні', `${plan.length ? todos(plan) : quiet(h.note ? 'У нотатці дня ще немає справ' : 'Нотатка дня з\'явиться з першим записом')}${add}`, h.note ? `<a class="small t2" href="${noteHref(h.path)}">Щоденна нотатка</a>` : `<button type="button" class="small t2" ${act('daily')}>Створити нотатку дня</button>`)}
    <div class="cards">${card('fire', 'Горить', h.hot.length ? todos(h.hot, true) : quiet('Нічого не горить'), count(h.hot.length))}${card('clock', 'Найближчі 7 днів', h.soon.length ? todos(h.soon, true) : quiet('Дедлайнів немає. Додай дату до справи, і вона з\'явиться тут'), count(h.soon.length))}
    ${card('folder-star', 'Активні проєкти', h.projects.length ? `<div class="rows">${h.projects.map(project).join('')}</div>` : quiet('Сюди потрапляють нотатки з type: проєкт, поки їхній status не «готово» і не «пауза»'))}${card('tray', 'Inbox: розібрати', h.inbox.length ? `<div class="rows">${h.inbox.slice(0, 8).map(f => noteRow({ ...f, text: '' })).join('')}</div>` : quiet('Порожньо, усе розібрано'), count(h.inbox.length))}</div></div>
  <div class="stack">${card('lightning', 'Швидкий запис', `<textarea class="input" id="thought" rows="3" aria-label="Швидкий запис" placeholder="${S.kind === 'done' ? 'Що сьогодні вдалося зробити' : 'Запиши, поки не забулося'}">${esc(S.thought)}</textarea><div class="row between"><span class="small t2">Потрапить у нотатку дня</span>${btn('Додати', 'plus', 'secondary', 'thought')}</div>`, write)}
    ${card('smiley', 'Настрій за 30 днів', `<div class="strip">${h.days.map(d => `<a href="${d.exists ? noteHref(d.path) : '#/calendar'}" class="${d.mood ? 'm' + d.mood : d.filled ? 'has' : ''}${d.key === h.today ? ' now' : ''}" title="${esc(longDate(d.key))}${d.mood ? ': ' + MOODS[d.mood - 1].toLowerCase() : ''}" aria-label="${esc(longDate(d.key))}"></a>`).join('')}</div><span class="small t2">${filled ? `Настрій записано ${plural(filled, 'день', 'дні', 'днів')} із 30` : 'Сірі клітинки: дні із записом, кольорові: з настроєм'}</span>`)}
    ${glovo}${h.recent.length ? card('clock-counter-clockwise', 'Нещодавно змінені', `<div class="rows">${h.recent.map(f => noteRow({ ...f, text: '' })).join('')}</div>`) : ''}${h.remember ? card('eye', 'Згадати', `<div class="rows">${noteRow(h.remember)}</div>`) : ''}</div></div>`;
}
function calendarPage() {
  const today = S.home.today, m = S.month || today.slice(0, 7), [y, mo] = m.split('-').map(Number), days = V.month(m), lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
  const cell = d => {
    const inner = `<span class="row between" style="width:100%"><span class="strong">${+d.key.slice(8)}</span>${d.mood ? `<span class="face m${d.mood}" title="${MOODS[d.mood - 1]}">${icon(FACES[d.mood - 1] + '!')}</span>` : ''}</span>${d.text ? `<span class="small cut2">${esc(d.text)}</span>` : ''}`;
    const cls = `day${d.exists ? ' has' : ' none'}${d.key === today ? ' today' : ''}`;
    return d.exists ? `<a class="${cls}" href="${noteHref(d.path)}" aria-label="${esc(longDate(d.key))}">${inner}</a>` : d.key === today ? `<a class="${cls}" href="#/">${inner}</a>` : `<div class="${cls}">${inner}</div>`;
  };
  return `<header class="row between g24 head"><div class="col f"><h1 class="display">${MONTHS[mo - 1]} ${y}</h1><span class="t2">${plural(days.filter(d => d.exists).length, 'щоденна нотатка', 'щоденні нотатки', 'щоденних нотаток')}</span></div>
    <div class="row g8">${m !== today.slice(0, 7) ? btn('Сьогодні', '', 'secondary', 'month', '0') : ''}<button type="button" class="btn secondary" aria-label="Попередній місяць" ${act('month', -1)}>${icon('caret-left')}</button><button type="button" class="btn secondary" aria-label="Наступний місяць" ${act('month', 1)}>${icon('caret-right')}</button></div></header>
    <div class="month">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => `<span class="label">${d}</span>`).join('')}${'<span></span>'.repeat(lead)}${days.map(cell).join('')}</div>`;
}
const hob = x => `<a class="card hob" href="${secHref(x.dir)}">${badge(x, 'hi')}<span class="col f" style="gap:0"><span class="strong cut">${esc(x.name)}</span><span class="small t2 cut">${plural(x.notes, 'нотатка', 'нотатки', 'нотаток')}${x.at ? `, ${ago(x.at)}` : ''}</span></span>${icon('caret-right', 16)}</a>`;
const clean = n => n.replace(/^\d+[\s._·-]+/, '');
const P = () => pages({ V, icon, btn, act, card, count, quiet, plural, ago, money, when, todos, shortDate, cap, find: S.find, today: S.home.today, shifts: S.home.shifts });
function sectionPage(full) {
  const secs = sections(), [arg, view] = split(full);
  if (!arg) return `<header class="row between g24 head"><div class="col f"><h1 class="display">Мої сторінки</h1><span class="t2">Усе зібране за темами</span></div></header><div class="hobbies">${secs.map(hob).join('')}</div>${S.home.profile.path ? `<span class="small t2">Порядок і назви змінюй у нотатці <a class="linkbtn" href="${noteHref(S.home.profile.path)}">${esc(title(S.home.profile.path))}</a></span>` : ''}`;
  const sec = secOf(arg), root = sec?.dir || arg.split('/')[0], top = V.shelf(root), now = arg === root ? top : V.shelf(arg);
  if (!top.total) return `<div class="card empty">${icon('folder', 28)}<span>Такої папки немає. Можливо, її перейменовано.</span></div>`;
  const parts = arg.slice(root.length + 1).split('/').filter(Boolean), glovo = V.shiftNote().path.startsWith(root + '/'), kind = sec ? kindOf(sec.icon) : '', views = VIEWS[kind], files = !views || view === 'notes' || arg !== root;
  const tab = (href, name, n, on) => `<a class="tab" href="${href}"${on ? ' aria-current="page"' : ''}>${esc(name)}<span class="n">${n}</span></a>`;
  const crumbs = parts.length > 1 ? `<nav class="crumbs small" aria-label="Шлях">${parts.map((p, i) => i === parts.length - 1 ? `<span>${esc(clean(p))}</span>` : `<a class="t2" href="${secHref([root, ...parts.slice(0, i + 1)].join('/'))}">${esc(clean(p))}</a>${icon('caret-right', 12)}`).join('')}</nav>` : '';
  const dirs = (arg === root ? [] : now.dirs).concat(arg === root ? top.dirs : []);
  return `<header class="row between g24 head"><div class="row f" style="gap:16px">${sec ? badge(sec, 'hi big') : ''}<div class="col f" style="gap:0"><h1 class="display">${esc(sec?.name || clean(root))}</h1><span class="t2">${plural(top.total, 'нотатка', 'нотатки', 'нотаток')}${top.todo.length ? `, ${plural(top.todo.length, 'відкрита задача', 'відкриті задачі', 'відкритих задач')}` : ''}</span></div></div><div class="row g8 acts">${glovo ? btn('Сьогоднішня зміна в Glovo', 'moped', 'secondary', 'shift') : ''}${kind === 'sport' ? btn('Записати тренування', 'timer', 'secondary', 'training', root) : ''}${btn('Нова нотатка', 'note-pencil', 'accent', 'new')}</div></header>
    ${views ? `<nav class="tabs" aria-label="Сторінки розділу">${views.map(([v, n]) => `<a class="tab" href="${secHref(root, v)}"${(files ? v === 'notes' : v === view) ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>` : ''}
    ${!files ? P()[kind](root, views.some(([v]) => v === view) ? view : '') : `${top.dirs.length ? `<nav class="tabs" aria-label="Підпапки">${tab(secHref(root), 'Усе', top.total, arg === root)}${top.dirs.map(d => tab(secHref(d.path), clean(d.name), d.n, parts[0] === d.name)).join('')}</nav>` : ''}${crumbs}
    ${dirs.length ? `<div class="hobbies">${dirs.map(d => `<a class="card hob" href="${secHref(d.path)}"><span class="hi">${icon('folder!', 18)}</span><span class="col f" style="gap:0"><span class="strong cut">${esc(clean(d.name))}</span><span class="small t2 cut">${plural(d.n, 'нотатка', 'нотатки', 'нотаток')}${d.at ? `, ${ago(d.at)}` : ''}</span></span>${icon('caret-right', 16)}</a>`).join('')}</div>` : ''}
    ${now.notes.length ? `<div class="shelf">${now.notes.map(note).join('')}</div>` : dirs.length ? '' : `<section class="card empty">${icon('note-pencil', 28)}<span>Тут ще порожньо. Створи першу нотатку, наприклад із шаблону.</span></section>`}
    ${now.todo.length ? card('calendar-check', 'Що далі', todos(now.todo.slice(0, 12), true) + (now.todo.length > 12 ? `<span class="small t2">і ще ${now.todo.length - 12}</span>` : ''), count(now.todo.length)) : ''}`}`;
}
// Перша картинка нотатки стає її обкладинкою
const picture = p => { for (const m of V.files.get(p).text.matchAll(/!\[\[([^\]|#]+)/g)) { const f = S.find(m[1], p); if (f && V.images.has(f)) return f; } return ''; };
const cover = p => { const f = picture(p); return f ? `<img class="thumb" data-img="${esc(f)}" alt="">` : ''; };
const note = n => `<a class="card know" href="${noteHref(n.path)}">${cover(n.path)}<span class="row between"><span class="h3 cut2">${esc(title(n.path))}</span>${n.status ? `<span class="n">${esc(n.status)}</span>` : ''}</span>${n.text ? `<span class="small t2 cut3">${esc(n.text)}</span>` : ''}${n.heads.length ? `<span class="heads">${n.heads.slice(0, 4).map(h => `<span class="cut">${esc(h)}</span>`).join('')}${n.heads.length > 4 ? `<span>ще ${n.heads.length - 4}</span>` : ''}</span>` : ''}<span class="small t2 foot">${n.at ? `Змінено ${ago(n.at)}` : ''}</span></a>`;
const vaultHref = dir => '#/notes' + (dir ? '/' + encodeURIComponent(dir) : '');
const dirIcon = path => { const x = sections().find(x => x.dir === path); return x && HOBBY[x.icon] ? HOBBY[x.icon] + '!' : 'folder!'; };
const line = (p, right) => `<a class="item" href="${noteHref(p)}">${icon('note')}<span class="col f" style="gap:0"><span class="strong cut">${esc(title(p))}</span><span class="small t2 cut">${esc(folder(p).split('/').map(clean).join(' / ') || 'Корінь сховища')}</span></span>${right ? `<span class="small t2" style="flex:none">${right}</span>` : ''}</a>`;
const atlas = () => { if (S.atlasRev !== V.rev) { S.atlas = new Atlas(V.notes(), S.find); S.atlasRev = V.rev; } return S.atlas; };
const links = n => plural(n, "зв'язок", "зв'язки", "зв'язків");
function vaultPanel(dir) {
  const d = atlas().dirs.get(dir);
  return `<div class="col" style="gap:0"><h2 class="h3">${dir ? esc(clean(d.name)) : 'Папки'}</h2><span class="small t2">${plural(d.total, 'нотатка', 'нотатки', 'нотаток')}</span></div>
    ${d.dirs.length ? `<div class="rows">${d.dirs.map(x => `<a class="item" href="${vaultHref(x.path)}">${icon(dirIcon(x.path))}<span class="f cut strong">${esc(clean(x.name))}</span><span class="small t2">${x.total}</span></a>`).join('')}</div>` : `<span class="t2">Підпапок тут немає, самі нотатки. Наведи на крапку, щоб зазирнути в неї.</span>`}`;
}
function peek(p) {
  const near = [...atlas().links.get(p)], text = plain(V.files.get(p).text).slice(0, 260), at = V.dates.get(p);
  return `${cover(p)}<div class="col"><a class="h3" href="${noteHref(p)}">${esc(title(p))}</a><span class="small t2">${esc(folder(p).split('/').map(clean).join(' / ') || 'Корінь сховища')}${at ? `, змінено ${ago(at)}` : ''}</span></div>${text ? `<span class="t2 cut6">${esc(text)}</span>` : ''}
    ${near.length ? `<div class="col g8"><span class="small t2">${links(near.length)}</span><div class="heads">${near.slice(0, 6).map(x => `<a href="${noteHref(x)}" class="cut">${esc(title(x))}</a>`).join('')}${near.length > 6 ? `<span>ще ${near.length - 6}</span>` : ''}</div></div>` : ''}<a class="btn secondary" href="${noteHref(p)}">Відкрити нотатку</a>`;
}
function notesPage(dir) {
  const a = atlas(), d = a.dirs.get(dir);
  if (!d) return `<div class="card empty">${icon('folder', 28)}<span>Такої папки немає. Можливо, її перейменовано.</span><a class="linkbtn" href="#/notes">До всього сховища</a></div>`;
  const parts = dir.split('/').filter(Boolean), diary = new Set([...a.notes.keys()].filter(p => /\d{4}-\d\d-\d\d/.test(title(p))));
  const free = [...a.notes.keys()].filter(p => !diary.has(p) && !/^(профіль|дашборд|розділ)$/.test(frontmatter(V.files.get(p).text).type || '')), rank = free.filter(p => a.links.get(p).size).sort((x, y) => a.links.get(y).size - a.links.get(x).size), alone = free.filter(p => !a.links.get(p).size && plain(V.files.get(p).text).length > 60);
  const day = Math.floor(Date.now() / 864e5), some = (l, n) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[(day * n + i) % l.length]);
  const inside = dir ? V.shelf(dir).notes : [];
  return `<header class="row between g24 head"><div class="col f"><h1 class="display">${dir ? esc(clean(d.name)) : 'Сховище'}</h1><nav class="crumbs t2" aria-label="Шлях">${dir ? `<a href="#/notes">Сховище</a>${parts.map((p, i) => `${icon('caret-right', 12)}${i === parts.length - 1 ? `<span>${esc(clean(p))}</span>` : `<a href="${vaultHref(parts.slice(0, i + 1).join('/'))}">${esc(clean(p))}</a>`}`).join('')}` : `<span>${plural(d.total, 'нотатка', 'нотатки', 'нотаток')}, ${links([...a.links.values()].reduce((n, x) => n + x.size, 0) / 2)} між ними</span>`}</nav></div><div class="row g8 acts">${btn('Навмання', 'dice-five', 'secondary', 'dice', dir)}${btn('Нова нотатка', 'note-pencil', 'accent', 'new')}</div></header>
    <button type="button" class="search phone" ${act('find')}>${icon('magnifying-glass', 16)}<span class="f">Пошук</span></button>
    <section class="atlas"><div class="sea" id="map" data-at="${esc(dir)}"></div><aside class="peek" id="peek">${vaultPanel(dir)}</aside></section>
    <div class="key-map small t2"><span><i class="hot"></i>Змінено за тиждень</span><span><i class="big"></i>Більша крапка має більше зв'язків</span></div>
    ${dir ? (inside.length ? `<div class="shelf">${inside.map(note).join('')}</div>` : '') : `<div class="three">
      ${rank.length ? card('graph', 'На цьому все тримається', `<span class="small t2">Нотатки, з якими пов'язано найбільше інших</span><div class="rows">${rank.slice(0, 4).map(p => line(p, a.links.get(p).size)).join('')}</div>`) : ''}
      ${alone.length ? card('link', 'Ще ні з чим не пов\'язані', `<span class="small t2">Додай у них посилання [[…]], і на мапі з'являться лінії</span><div class="rows">${some(alone, 4).map(p => line(p)).join('')}</div>`, count(alone.length)) : ''}
      ${S.home.recent.length ? card('clock', 'Нещодавно змінені', `<span class="small t2">Те, над чим була робота останнім часом</span><div class="rows">${S.home.recent.slice(0, 4).map(n => line(n.path, ago(n.at))).join('')}</div>`) : ''}</div>`}`;
}
function drawMap() {
  const el = $('#map');
  if (!el) { S.mapAt = undefined; return; }
  const at = el.dataset.at, week = Date.now() - 7 * 864e5;
  atlas().mount(el, { at, from: S.mapAt, name: clean, title, href: vaultHref, hot: p => V.dates.get(p) > week, pick: p => { $('#peek').innerHTML = peek(p); pictures($('#peek')); } });
  S.mapAt = at;
}
async function notePage(p) {
  const n = V.files.get(p);
  if (!n) return `<div class="card empty">${icon('note', 28)}<span>Нотатки «${esc(title(p))}» немає. Можливо, її перейменовано або видалено.</span></div>`;
  if (S.edit?.path !== p) { const d = await V.s.draftGet(p); if (d) S.edit = { path: p, ...d }; }
  const editing = S.edit?.path === p, links = V.backlinks(p);
  const head = `<header class="row between g24 head bar"><div class="col f"><a class="small t2 cut" href="${folder(p) ? secHref(folder(p)) : '#/notes'}">${esc(folder(p).replaceAll('/', ' / ') || 'Корінь сховища')}</a><h1 class="h2">${esc(title(p))}</h1></div><div class="row g8">${editing ? btn('Скасувати', '', 'secondary', 'cancel') + btn('Зберегти', 'check', 'accent', 'save') : btn('Редагувати', 'pencil-simple', 'secondary', 'edit')}</div></header>`;
  if (editing) return head.replace(' bar"', '"') + editorHtml();
  return `${head}<article class="card paper" style="padding:28px">${n.text.trim() ? `<div class="md" data-note="${esc(p)}">${render(n.text, { find: S.find, path: p })}</div>` : `<div class="empty">${icon('note-pencil', 28)}<span>Тут поки порожньо</span></div>`}</article>
    ${links.length ? `<section class="card paper"><h2 class="h3">Сюди посилаються</h2><div class="rows">${links.map(b => `<a class="item" href="${noteHref(b)}">${icon('link')}<span class="strong cut">${esc(title(b))}</span></a>`).join('')}</div></section>` : ''}${V.dates.get(p) ? `<span class="small t2 bar">Змінено ${ago(V.dates.get(p))}</span>` : ''}`;
}
async function settingsPage() {
  const pr = V.profile();
  const on = localStorage['arta:accent'], { owner, repo } = V.s.conf, kept = !!await Session.resume();
  return `<header class="col bar"><h1 class="display">Налаштування</h1></header>
    <section class="card paper"><div class="col"><h2 class="h3">Профіль</h2><span class="small t2">Ім'я видно лише тобі, воно зберігається в приватному репозиторії.</span></div><div class="q"><label class="label t2" for="myname">Ім'я</label><input class="input" id="myname" maxlength="40" autocomplete="off" value="${esc(S.name ?? pr.name)}"></div>
      <div class="row between" style="flex-wrap:wrap"><span class="small t2">${pr.path ? `Розділи змінюй у нотатці <a class="linkbtn" href="${noteHref(pr.path)}">${esc(title(pr.path))}</a>` : 'Розділи з\'являться, коли у сховищі буде нотатка з type: профіль'}</span>${btn('Зберегти', 'check', 'accent', 'saveme')}</div></section>
    <section class="card paper"><div class="col"><h2 class="h3">Акцентний колір</h2><span class="small t2">Для головних кнопок, посилань і позначок. Збережеться на всіх пристроях.</span></div><div class="accents" role="radiogroup" aria-label="Акцентний колір">${ACCENTS.map(([id, name, c]) => `<button type="button" class="tone" style="--c:${c}" role="radio" aria-checked="${id === on}" ${act('accent', id)}><i>${id === on ? icon('check', 16) : ''}</i>${name}</button>`).join('')}</div></section>
    <section class="card paper"><div class="col"><h2 class="h3">Ранкові питання, що чергуються</h2><span class="small t2">Одне на рядок, щодня інше. Настрій і головна справа питаються завжди.</span></div><textarea class="input" id="questions" rows="7" aria-label="Питання">${esc(V.rotate.join('\n'))}</textarea><div class="row g8" style="justify-content:flex-end">${btn('Повернути початкові', '', 'secondary', 'defaults')}${btn('Зберегти', 'check', 'secondary', 'questions')}</div></section>
    <section class="card paper"><div class="col"><h2 class="h3">Захист</h2><span class="small t2" style="overflow-wrap:anywhere">Нотатки лежать у приватному репозиторії ${esc(owner)}/${esc(repo)}. ${kept ? 'Цей пристрій пам\'ятає вхід до 30 днів.' : 'Після 30 хвилин без дій сайт знову попросить пароль.'}</span></div><div class="row g8" style="flex-wrap:wrap">${btn('Заблокувати', 'lock-simple', 'secondary', 'lock')}${btn('Від\'єднати пристрій', 'sign-out', 'secondary', 'reset')}</div></section>`;
}

// ---------- Малювання ----------
let turn = 0;
function index() {
  if (S.rev === V.rev && S.home?.today === dayKey(new Date())) return;
  S.tree = { files: [...V.files.values()].map(f => ({ path: f.path })), images: [...V.images.keys()] };
  S.find = resolver(S.tree); S.home = V.dashboard(); S.rev = V.rev;
}
async function show() {
  if (!V) return;
  const my = ++turn, { page, arg } = route();
  index();
  const html = page === 'calendar' ? calendarPage() : page === 'notes' ? notesPage(arg) : page === 's' ? sectionPage(arg) : page === 'n' ? await notePage(arg) : page === 'settings' ? await settingsPage() : homePage();
  if (my !== turn || !V) return;
  $('#main').innerHTML = html;
  document.title = page === 'n' ? `${title(arg)} · ArtaObsidian` : 'ArtaObsidian';
  side();
  document.querySelectorAll('textarea.input:not(.editor)').forEach(grow);
  drawMap(); pictures(document);
}
function pictures(root) {
  root.querySelectorAll('img[data-img]').forEach(async el => {
    const p = el.dataset.img;
    if (!S.imgs.has(p)) S.imgs.set(p, V.image(p).catch(() => null));
    const u = await S.imgs.get(p);
    if (u) el.src = u; else S.imgs.delete(p);
  });
}
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
const go = h => { if (location.hash === h) show(); else location.hash = h; };

// ---------- Вікна ----------
let back;
function modal(html, cls = '') {
  if (!$('#layer').innerHTML) back = document.activeElement;
  $('#layer').innerHTML = `<div class="scrim"><div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div></div>`;
  $('#layer input')?.focus();
}
function closeModal() { $('#layer').innerHTML = ''; back?.isConnected && back.focus(); }
let findTimer;
function openFind(q = '') {
  modal(`<label class="search" style="cursor:text">${icon('magnifying-glass', 16)}<input class="f" id="q" value="${esc(q)}" placeholder="Назва або слово з нотатки" aria-label="Пошук" autocomplete="off" style="outline:none;color:var(--t1)"><span class="key small">Esc</span></label><div class="rows" id="found"></div>`, 'find');
  runFind();
}
function runFind() {
  const q = $('#q')?.value.trim() ?? '';
  if (!$('#found')) return;
  const list = q ? V.search(q) : S.home.recent.map(f => ({ path: f.path })), words = q.split(/\s+/).filter(Boolean).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const mark = t => words.length ? t.split(new RegExp(`(${words.join('|')})`, 'gi')).map((x, i) => i % 2 ? `<mark>${esc(x)}</mark>` : esc(x)).join('') : esc(t);
  $('#found').innerHTML = list.length ? list.map((r, i) => `<a class="item${i ? '' : ' on'}" href="${noteHref(r.path)}">${icon('note')}<span class="col f"><span class="row between"><span class="strong cut">${mark(title(r.path))}</span><span class="small t2 cut">${esc(folder(r.path).split('/').pop())}</span></span>${r.snippet ? `<span class="small t2 cut2">${mark(r.snippet)}</span>` : ''}</span></a>`).join('') : `<div class="empty">${q ? 'Нічого не знайдено' : 'Почни вводити назву або слово'}</div>`;
}
function openNew(name = '') {
  const dirs = [...new Set(S.tree.files.map(f => folder(f.path)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'uk'));
  const at = route().page === 'n' ? folder(route().arg) : route().page === 's' && route().arg ? split(route().arg)[0] : S.home.inboxDir || dirs.find(d => /inbox/i.test(d)) || '';
  modal(`<h2 class="h2">Нова нотатка</h2><div class="q"><label class="label t2" for="nn">Назва</label><input class="input" id="nn" value="${esc(name.split('/').pop())}" autocomplete="off" maxlength="200"></div>
    <div class="q"><label class="label t2" for="nd">Папка</label><input class="input" id="nd" list="dirs" value="${esc(name.includes('/') ? folder(name) : at)}" placeholder="Корінь сховища" autocomplete="off"><datalist id="dirs">${dirs.map(d => `<option value="${esc(d)}">`).join('')}</datalist></div>
    <div class="q"><label class="label t2" for="nt">Шаблон</label><select class="input" id="nt"><option value="">Без шаблону</option>${V.templates().map(p => `<option value="${esc(p)}">${esc(title(p).replace(/^Шаблон\s+/, '').replace(/^./, c => c.toUpperCase()))}</option>`).join('')}</select></div>
    <span class="small err" id="nerr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}${btn('Створити', 'plus', 'accent', 'create-ok')}</div>`);
}

const SHIFT = [['hours', 'Години'], ['orders', 'Замовлення'], ['km', 'Кілометри'], ['income', 'Дохід, ₴'], ['tips', 'Чайові, ₴'], ['bonus', 'Бонуси, ₴'], ['expenses', 'Витрати, ₴']];
const num = s => { const t = String(s ?? '').trim().replace(/\s/g, '').replace(',', '.'); return t === '' ? 0 : /^\d+(\.\d+)?$/.test(t) ? +t : NaN; };
function openShift() {
  const n = V.shiftNote();
  modal(`<div class="row">${icon('moped!', 24)}<h2 class="h2 f">Сьогоднішня зміна в Glovo</h2></div><form data-form="shift" class="stack" novalidate><div class="nums">${SHIFT.map(([k, l]) => `<div class="q"><label class="label t2" for="s-${k}">${l}</label><input class="input" id="s-${k}" data-s="${k}" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(+n.values[k] ? n.values[k] : '')}"></div>`).join('')}</div>
    <div class="q"><label class="label t2" for="s-spent">На що витрати</label><input class="input" id="s-spent" autocomplete="off" placeholder="Перекус, пальне"></div><div class="q"><label class="label t2" for="s-note">Нотатка</label><input class="input" id="s-note" autocomplete="off" placeholder="Зона, погода, коефіцієнт"></div>
    <div class="panel totals" id="totals" aria-live="polite"></div><span class="small err" id="serr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon('check')}${n.exists ? 'Оновити зміну' : 'Записати зміну'}</button></div></form>`);
  totals();
}
const shiftValues = () => Object.fromEntries(SHIFT.map(([k]) => [k, num($('#s-' + k).value)]));
function totals() {
  const v = shiftValues(), net = v.income + v.tips + v.bonus - v.expenses, cell = (l, x) => `<span class="col" style="gap:0"><b>${Number.isFinite(x) ? money(x) : '—'}</b><span class="small t2">${l}</span></span>`;
  $('#totals').innerHTML = cell('чистими', net) + cell('за годину', net / v.hours) + cell('за замовлення', net / v.orders);
}
async function saveShift() {
  const v = shiftValues(), bad = SHIFT.find(([k]) => Number.isNaN(v[k]));
  $('#serr').textContent = bad ? `«${bad[1].replace(', ₴', '')}» має бути числом, наприклад 2,5` : !v.hours && !v.income ? 'Впиши хоча б години або дохід' : '';
  if ($('#serr').textContent) return;
  try { await V.saveShift(v, { spent: $('#s-spent').value, note: $('#s-note').value }); } catch (e) { $('#serr').textContent = e.message; return; }
  closeModal(); toast('Зміну записано'); await show();
}

// ---------- Редактор ----------
// S.edit.items — властивості, S.edit.body — текст під ними. Разом вони дають S.edit.text, який і зберігається
function open(e) { if (!e.items) Object.assign(e, parseProps(e.text)); return e; }
function changed() { const e = S.edit; e.text = buildText(e.items, e.body); e.sure = false; clearTimeout(draftTimer); draftTimer = setTimeout(keepDraft, 400); }
const propOf = k => S.edit.items.find(i => i.key === k);
const typeOf = () => String(propOf('type')?.value || '');
// Варіанти беремо з шаблонів і з інших нотаток того самого типу
function choices(key) {
  const type = typeOf(), notes = V.notes().map(f => frontmatter(f.text)), same = notes.filter(fm => fm.type === type), used = [...new Set((key === 'type' ? notes : same).map(fm => fm[key]).filter(v => v && !/^\[/.test(v)))];
  if (key === 'type') return [...new Set([...V.templates().map(p => frontmatter(V.files.get(p).text).type).filter(Boolean), ...used])].sort((a, b) => a.localeCompare(b, 'uk'));
  if (key === 'status') return [...new Set([...V.statuses(type), ...used])];
  if (key === 'theme') { const look = V.notes().map(f => ({ ...f, fm: frontmatter(f.text) })).find(f => f.fm.type === 'візуальна-система'); return [...new Set([...(look ? V.identity(look).colors.filter(x => x.dark).map(x => x.role) : []), ...used])]; }
  return used.slice(0, 40);
}
const tplOf = type => V.templates().map(p => V.files.get(p)).find(f => frontmatter(f.text).type === type);
const missing = () => { const t = tplOf(typeOf()), have = new Set(S.edit.items.map(i => i.key)); return (t ? parseProps(t.text.replace(/\r/g, '')).items.map(i => i.key) : ['type', 'status', 'topics', 'deadline']).filter(k => k && !have.has(k)); };
function propRow(it, n) {
  const opts = choices(it.key), w = widget(it, opts), id = `p-${n}`, at = `data-prop="${n}"`, v = it.value, name = LABELS[it.key] || it.key;
  const all = [...new Set([...opts, ...(v ? [v] : [])])], pill = (x, on, label = x) => `<button type="button" class="pill" role="radio" aria-checked="${on}" ${act('pset', JSON.stringify([n, x]))}>${esc(label)}</button>`;
  const box = w === 'raw' ? `<code class="small t2">${esc(it.raw.join(' ').slice(0, 120))}</code><span class="small t2">Складне значення, зміни його в Obsidian</span>`
    : w === 'bool' ? `<button type="button" class="check" role="checkbox" id="${id}" aria-checked="${v}" aria-label="${esc(name)}" ${act('pset', JSON.stringify([n, !v]))}>${v ? icon('check', 12) : ''}</button>`
    : w === 'list' ? `<div class="chips">${v.map((x, i) => `<span class="tagc">${esc(x)}<button type="button" aria-label="Прибрати ${esc(x)}" ${act('pcut', JSON.stringify([n, i]))}>${icon('x', 12)}</button></span>`).join('')}<input id="${id}" data-chip="${n}" autocomplete="off" placeholder="Додати й Enter" aria-label="Додати: ${esc(name)}"></div>`
    : w === 'pills' ? `<div class="picks" role="radiogroup" aria-label="${esc(name)}">${all.map(x => pill(x, x === v)).join('')}</div>`
    : w === 'rating' ? `<div class="picks" role="radiogroup" aria-label="${esc(name)}">${[1, 2, 3, 4, 5].map(x => pill(String(x), String(x) === v)).join('')}</div>`
    : w === 'select' ? `<select class="input" id="${id}" ${at}>${['', ...all].map(x => `<option value="${esc(x)}"${x === v ? ' selected' : ''}>${esc(x || 'Не вказано')}</option>`).join('')}</select>`
    : `<input class="input" id="${id}" ${at} type="${w === 'date' ? 'date' : 'text'}"${w === 'number' ? ' inputmode="decimal"' : ''} autocomplete="off" value="${esc(v)}"${w === 'text' && opts.length ? ` list="l-${n}"` : ''}>${w === 'text' && opts.length ? `<datalist id="l-${n}">${opts.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
  return `<div class="prop"><div class="row between"><label class="small t2" ${/raw|pills|rating/.test(w) ? '' : `for="${id}"`} title="${esc(it.key)}">${esc(name)}</label><button type="button" class="iconbtn tiny" aria-label="Прибрати властивість ${esc(name)}" title="Прибрати" ${act('pdel', n)}>${icon('x', 12)}</button></div>${box}</div>`;
}
function propsHtml() {
  const e = open(S.edit), miss = missing(), known = [...new Set(V.notes().flatMap(f => Object.keys(frontmatter(f.text))))].filter(k => !propOf(k));
  const start = !e.items.length ? `<p class="small t2">Вибери тип, і з'являться поля з твого шаблону.</p><div class="picks">${choices('type').slice(0, 14).map(t => `<button type="button" class="pill" ${act('ptype', t)}>${esc(t)}</button>`).join('')}</div>` : '';
  return `<div class="row">${icon('sliders-horizontal')}<h2 class="h3 f">Властивості</h2></div>${start}${e.items.map(propRow).join('')}
    ${e.items.length && miss.length ? `<div class="col g8"><span class="small t2">Ще з шаблону</span><div class="picks">${miss.map(k => `<button type="button" class="pill add" ${act('padd', k)}>${icon('plus', 12)}${esc(LABELS[k] || k)}</button>`).join('')}</div></div>` : ''}
    <form class="addrow" data-form="prop"><input class="input f" id="newkey" list="keys" autocomplete="off" maxlength="40" placeholder="Додати властивість" aria-label="Назва нової властивості"><datalist id="keys">${known.map(k => `<option value="${esc(k)}">${esc(LABELS[k] || '')}</option>`).join('')}</datalist><button class="btn secondary" aria-label="Додати властивість">${icon('plus')}</button></form><span class="small err" id="perr" role="alert"></span>`;
}
const TOOLS = [['h', 'text-h-two', 'Заголовок'], ['b', 'text-b', 'Жирний, Ctrl B'], ['i', 'text-italic', 'Курсив, Ctrl I'], ['task', 'check-square', 'Задача'], ['ul', 'list-bullets', 'Список'], ['link', 'link', 'Посилання на нотатку'], ['quote', 'quotes', 'Цитата'], ['call', 'lightbulb', 'Виноска'], ['table', 'table', 'Таблиця'], ['date', 'calendar-plus', 'Сьогоднішня дата']];
function editorHtml() {
  const e = open(S.edit), words = e.body.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  return `<div class="writer"><section class="card desk"><div class="tools" role="toolbar" aria-label="Форматування">${TOOLS.map(([k, i, t]) => `<button type="button" class="iconbtn" ${act('fmt', k)} aria-label="${t}" title="${t}"${S.look ? ' disabled' : ''}>${icon(i)}</button>`).join('')}<span class="f"></span><div class="seg" role="radiogroup" aria-label="Режим">${[['', 'Писати'], ['1', 'Перегляд']].map(([k, n]) => `<button type="button" role="radio" aria-checked="${(S.look || '') === k}" ${act('look', k)}>${n}</button>`).join('')}</div></div>
    ${S.look ? `<div class="md preview">${render(e.text, { find: S.find, path: e.path, tasks: false })}</div>` : `<div id="hints" hidden></div><textarea class="editor" id="editor" spellcheck="true" lang="uk" aria-label="Текст нотатки" placeholder="Пиши тут. [[ додає посилання на нотатку">${esc(e.body)}</textarea>`}
    <div class="row between small t2"><span id="words">${plural(words, 'слово', 'слова', 'слів')}</span><span>Ctrl S зберігає, чернетка не зникне</span></div></section><aside class="card" id="props">${propsHtml()}</aside></div>`;
}
const redraw = focus => { $('#props').innerHTML = propsHtml(); if (focus) $(focus)?.focus(); };
function addKey(k) {
  k = k.trim(); k = Object.keys(LABELS).find(x => LABELS[x].toLowerCase() === k.toLowerCase()) || k;
  if (!goodKey(k)) { $('#perr').textContent = 'Назва може містити літери, цифри, пробіл, дефіс і _'; return false; }
  if (propOf(k)) { $('#perr').textContent = 'Така властивість уже є'; return false; }
  const from = tplOf(typeOf()), t = from && parseProps(V.fill(from.text.replace(/\r/g, ''), S.edit.path)).items.find(i => i.key === k), it = t || { key: k, raw: [`${k}:`], kind: /^(topics|tags|aliases|tools)$/.test(k) ? 'list' : 'text', value: /^(topics|tags|aliases|tools)$/.test(k) ? [] : '' };
  if (!t) setProp(it, it.value);
  S.edit.items.push(it); changed(); $('#newkey').value = ''; return true;
}
// Вставка через execCommand, щоб Ctrl Z скасовував її як звичайний набір
function put(t, a, b, text, from, to) { t.focus(); t.setSelectionRange(a, b); if (!(text ? document.execCommand('insertText', false, text) : a === b || document.execCommand('delete'))) { t.setRangeText(text, a, b, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); } if (from !== undefined) t.setSelectionRange(from, to ?? from); }
function format(k) {
  const t = $('#editor'); if (!t) return;
  const v = t.value, a = t.selectionStart, b = t.selectionEnd, sel = v.slice(a, b), ls = v.lastIndexOf('\n', a - 1) + 1, le = v.indexOf('\n', b) < 0 ? v.length : v.indexOf('\n', b), rows = v.slice(ls, le).split('\n');
  const wrap = m => sel.startsWith(m) && sel.endsWith(m) && sel.length >= 2 * m.length ? put(t, a, b, sel.slice(m.length, -m.length)) : put(t, a, b, m + sel + m, a + m.length, a + m.length + sel.length);
  const lines = (re, pre) => { const off = rows.every(r => re.test(r)), out = rows.map(r => off ? r.replace(re, '') : pre + r.replace(/^(#{1,6} |> |- \[.\] |- )/, '')).join('\n'); put(t, ls, le, out, ls + out.length); };
  const block = text => { const pre = ls === le || !v ? '' : '\n\n', at = pre ? le : ls; put(t, at, at, pre + text); };
  ({ h: () => lines(/^## /, '## '), b: () => wrap('**'), i: () => wrap('*'), task: () => lines(/^- \[.\] /, '- [ ] '), ul: () => lines(/^- (?!\[.\])/, '- '), quote: () => lines(/^> /, '> '),
    link: () => { put(t, a, b, sel ? `[[${sel}]]` : '[['); hints(); }, call: () => block('> [!tip] Головне\n> '), table: () => block('| Що | Нотатка |\n|---|---|\n|  |  |\n'), date: () => put(t, a, b, dayKey(new Date())) })[k]();
}
// Підказки нотаток після [[
let hint = null;
function hints() {
  const t = $('#editor'), box = $('#hints'); if (!t || !box) return;
  const m = /\[\[([^[\]\n|]{0,60})$/.exec(t.value.slice(0, t.selectionStart)), q = m?.[1].toLowerCase();
  const l = m ? V.notes().map(f => ({ path: f.path, name: title(f.path) })).filter(f => f.name.toLowerCase().includes(q)).sort((x, y) => (y.name.toLowerCase().startsWith(q) - x.name.toLowerCase().startsWith(q)) || (V.dates.get(y.path) || 0) - (V.dates.get(x.path) || 0)).slice(0, 6) : [];
  hint = l.length ? { list: l, i: 0, from: t.selectionStart - m[1].length } : null;
  box.hidden = !hint; box.innerHTML = l.map((f, i) => `<button type="button" class="item${i ? '' : ' on'}" ${act('hint', i)}>${icon('note', 16)}<span class="strong cut">${esc(f.name)}</span><span class="small t2 cut">${esc(folder(f.path))}</span></button>`).join('');
}
function takeHint(i) { const t = $('#editor'), h = hint, end = t.selectionStart, skip = t.value.slice(end, end + 2) === ']]' ? 2 : 0; hint = null; $('#hints').hidden = true; put(t, h.from, end + skip, h.list[i].name + ']]'); }
// Enter продовжує список, а на порожньому пункті завершує його
function nextItem(t) {
  const a = t.selectionStart, ls = t.value.lastIndexOf('\n', a - 1) + 1, m = /^(\s*)(- \[.\] |[-*+] |(\d+)([.)]) |> )(.*)$/.exec(t.value.slice(ls, a));
  if (!m || a !== t.selectionEnd) return false;
  if (!m[5].trim()) put(t, ls, a, ''); else put(t, a, a, '\n' + m[1] + (m[3] ? `${+m[3] + 1}${m[4]} ` : m[2].replace(/\[.\]/, '[ ]')));
  return true;
}
function openTraining(dir) {
  modal(`<div class="row">${icon('timer!', 24)}<h2 class="h2 f">Тренування сьогодні</h2></div><form data-form="training" data-dir="${esc(dir)}" class="stack"><div class="q"><label class="label t2" for="t-focus">Над чим працюєш</label><input class="input" id="t-focus" autocomplete="off" maxlength="120" placeholder="Одне, наприклад замах до зустрічі з м'ячем"></div>
    <div class="nums two"><div class="q"><label class="label t2" for="t-min">Хвилин</label><input class="input" id="t-min" inputmode="numeric" autocomplete="off" maxlength="3" placeholder="90"></div><div class="q"><label class="label t2" for="t-rate">Як пройшло, від 1 до 5</label><input class="input" id="t-rate" inputmode="numeric" autocomplete="off" maxlength="1" placeholder="4"></div></div>
    <div class="q"><label class="label t2" for="t-good">Що вийшло</label><input class="input" id="t-good" autocomplete="off"></div><div class="q"><label class="label t2" for="t-fix">Одна річ, яку виправити</label><input class="input" id="t-fix" autocomplete="off"></div><span class="small err" id="terr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon('check')}Записати</button></div></form>`);
}
async function saveTraining(f) {
  const v = Object.fromEntries(['focus', 'min', 'rate', 'good', 'fix'].map(k => [k, $('#t-' + k).value.trim()]));
  if (!v.focus) { $('#terr').textContent = 'Напиши, над чим працюєш'; return $('#t-focus').focus(); }
  if (!/^\d*$/.test(v.min) || !/^[1-5]?$/.test(v.rate)) { $('#terr').textContent = 'Хвилини мають бути числом, а оцінка від 1 до 5'; return; }
  try { await V.saveTraining(f.dataset.dir, { ...v, minutes: v.min, rating: v.rate }); } catch (e) { $('#terr').textContent = e.message; return; }
  closeModal(); toast('Тренування записано'); await show();
}

// ---------- Дії ----------
async function saveNote() {
  const e = S.edit;
  if (!e) return;
  if ($('#newkey')?.value.trim()) addKey($('#newkey').value);
  try { await V.save(e.path, e.text, e.sha); clearTimeout(draftTimer); S.edit = null; await V.s.draftDel(e.path); toast('Збережено'); await show(); }
  catch (err) {
    if (err.code !== 409) return toast(err.message, true);
    modal(`<h2 class="h2">Нотатка змінилася в іншому місці</h2><p class="t2">Поки ти редагуєш, її змінено в Obsidian або на іншому пристрої. Щоб нічого не загубити, збережи свій варіант окремою нотаткою поруч.</p><div class="row g8" style="justify-content:flex-end">${btn('Назад до тексту', '', 'secondary', 'close')}${btn('Зберегти копію', 'file-plus', 'accent', 'copy')}</div>`);
  }
}
const A = {
  dice: dir => { const all = [...atlas().notes.keys()].filter(p => (!dir || p.startsWith(dir + '/')) && plain(V.files.get(p).text).length > 40), l = all.filter(p => p !== S.diced); if (!all.length) return toast('Тут ще немає нотаток'); const p = (l.length ? l : all)[Math.floor(Math.random() * (l.length || all.length))]; S.diced = p; go(noteHref(p)); },
  find: id => openFind(id || ''), new: () => openNew(), create: id => openNew(id), close: closeModal, lock: async () => { await keepDraft(); await lock(); },
  reset: () => modal(`<h2 class="h2">Від'єднати цей пристрій?</h2><p class="t2">Токен, чернетки й копія нотаток зникнуть із цього браузера. Нотатки на GitHub залишаться. Щоб увійти знову, знадобиться токен.</p><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}${btn('Від\'єднати', 'sign-out', 'accent', 'reset-ok')}</div>`),
  'reset-ok': async () => { await Session.forget(); V = null; S = fresh(); await door('connect'); },
  tomorning: () => { $('#morning').scrollIntoView({ block: 'center' }); $('#morning button').focus({ preventScroll: true }); },
  mood: async id => { S.m.mood = S.m.mood === +id ? 0 : +id; await show(); $(`[data-act=mood][data-id="${id}"]`)?.focus(); },
  morning: async () => {
    if (!S.m.mood && !S.m.main?.trim() && !S.m.answer?.trim()) return toast('Дай відповідь хоча б на одне питання', true);
    await V.saveMorning(S.m); S.m = {}; toast('Ранок записано'); await show();
  },
  shift: openShift, kind: async id => { S.kind = id; await show(); $(`[data-act=kind][data-id=${id}]`)?.focus(); },
  saveme: async () => { await V.saveSettings({ name: (S.name ?? V.profile().name).trim() }); S.name = null; S.rev = -1; toast('Профіль збережено'); await show(); },
  look: async k => { S.look = k; await show(); if (!k) $('#editor')?.focus(); },
  fmt: k => format(k), hint: i => takeHint(+i),
  pset: id => { const [n, v] = JSON.parse(id), it = S.edit.items[n]; setProp(it, typeof v === 'string' && v === it.value ? '' : v); changed(); redraw(`#props [data-id="${CSS.escape(id)}"]`); },
  pcut: id => { const [n, i] = JSON.parse(id), it = S.edit.items[n]; setProp(it, it.value.filter((_, x) => x !== i)); changed(); redraw(`#p-${n}`); },
  pdel: n => { S.edit.items.splice(+n, 1); changed(); redraw('#newkey'); },
  padd: k => { if (addKey(k)) redraw(`#p-${S.edit.items.length - 1}`); },
  ptype: t => { const f = tplOf(t); S.edit.items = f ? parseProps(V.fill(f.text.replace(/\r/g, ''), S.edit.path)).items : [setProp({ key: 'type' }, t)]; if (!f) S.edit.items[0].kind = 'text'; if (f && !S.edit.body.trim()) { S.edit.body = parseProps(V.fill(f.text.replace(/\r/g, ''), S.edit.path)).body; if ($('#editor')) $('#editor').value = S.edit.body; } changed(); redraw('#newkey'); },
  open: p => go(noteHref(p)), training: openTraining,
  hex: async h => { try { await navigator.clipboard.writeText(h); toast(`${h.toUpperCase()} скопійовано`); } catch { toast(h.toUpperCase()); } },
  script: async id => { const [dir, path] = JSON.parse(id), p = await V.startEpisode(dir, '', { path }); toast('Сценарій створено: питання й кістяк уже там'); go(noteHref(p)); },
  episode: dir => { modal(`<h2 class="h2">Новий випуск</h2><form data-form="episode" data-dir="${esc(dir)}" class="stack"><div class="q"><label class="label t2" for="ename">Питання або робоча назва</label><input class="input" id="ename" autocomplete="off" maxlength="120"></div><span class="small err" id="eerr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon('plus')}Створити</button></div></form>`); $('#ename').focus(); },
  'episode-from': async id => { const [dir, path, line, text] = JSON.parse(id), p = await V.startEpisode(dir, text); await V.linkIdea(path, line, text, p); toast('Випуск створено, у банку лишилося посилання'); go(noteHref(p)); },
  thought: async () => { if (!S.thought.trim()) return toast('Напиши хоч слово', true); await (S.kind === 'done' ? V.addDone(S.thought) : V.addThought(S.thought)); S.thought = ''; toast('Додано в нотатку дня'); await show(); },
  daily: async () => { await V.createDaily(); await show(); },
  toggle: async id => { const [path, line] = JSON.parse(id); await V.toggle(path, line, V.files.get(path).text.split(/\r?\n/)[line]); await show(); },
  task: async (id, el) => A.toggle(JSON.stringify([el.closest('[data-note]').dataset.note, +id])),
  month: async id => { const [y, m] = (S.month || S.home.today.slice(0, 7)).split('-').map(Number), d = new Date(y, m - 1 + +id, 1); S.month = +id ? dayKey(d).slice(0, 7) : null; await show(); },
  edit: async () => { const n = V.files.get(route().arg); S.look = ''; S.edit = { path: n.path, text: n.text.replace(/\r\n/g, '\n'), sha: n.sha }; await show(); $('#editor')?.focus(); },
  cancel: async () => {
    if (S.edit.text !== V.files.get(S.edit.path)?.text.replace(/\r\n/g, '\n') && !S.edit.sure) { S.edit.sure = true; return toast('Є незбережені зміни. Натисни «Скасувати» ще раз, щоб їх відкинути.', true); }
    clearTimeout(draftTimer); await V.s.draftDel(S.edit.path); S.edit = null; await show();
  },
  save: saveNote,
  copy: async () => {
    const e = S.edit, name = `${e.path.replace(/\.md$/, '')} (копія ${new Date().toTimeString().slice(0, 8).replaceAll(':', '-')}).md`;
    const n = await V.save(name, e.text);
    clearTimeout(draftTimer); S.edit = null; await V.s.draftDel(e.path); closeModal(); toast('Копію збережено'); go(noteHref(n.path));
  },
  'create-ok': async () => {
    const name = $('#nn').value.trim().replace(/\.md$/i, ''), dir = $('#nd').value.trim().replace(/^\/+|\/+$/g, '');
    if (!name) { $('#nerr').textContent = 'Напиши назву'; return $('#nn').focus(); }
    const path = `${dir ? dir + '/' : ''}${name}.md`, tpl = V.files.get($('#nt').value), text = tpl ? V.fill(tpl.text, path) : '';
    try { const n = await V.save(path, text || '\n'); S.look = ''; S.edit = { path: n.path, text, sha: n.sha }; closeModal(); go(noteHref(n.path)); setTimeout(() => $('#editor')?.focus(), 300); } catch (e) { $('#nerr').textContent = e.message; }
  },
  accent: async id => { paint(id); await show(); $(`[data-act=accent][data-id=${id}]`)?.focus(); await V.saveSettings({ accent: id }); },
  questions: async () => { const l = $('#questions').value.split('\n').map(x => x.trim()).filter(Boolean); await V.saveSettings({ questions: l }); toast('Питання збережено'); S.rev = -1; await show(); },
  defaults: () => { $('#questions').value = ROTATE.join('\n'); grow($('#questions')); },
};
async function run(fn, el) {
  if (el?.dataset.busy) return;
  if (el) el.dataset.busy = 1;
  const t = setTimeout(() => { $('#busy').hidden = false; }, 250);
  try { await fn(); } catch (e) { toast(e.message, true); } finally { clearTimeout(t); $('#busy').hidden = true; if (el) delete el.dataset.busy; }
}
document.addEventListener('click', e => {
  if (e.target.classList.contains('scrim')) return closeModal();
  const el = e.target.closest('[data-act]');
  if (!el) { if (e.target.closest('#layer a.item')) closeModal(); return; }
  if (el.tagName === 'A') e.preventDefault();
  run(() => A[el.dataset.act](el.dataset.id, el), el);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.form === 'shift') return run(saveShift, f);
  if (f.dataset.form === 'training') return run(() => saveTraining(f), f);
  if (f.dataset.form === 'prop') { if (addKey($('#newkey').value)) redraw(`#p-${S.edit.items.length - 1}`); return; }
  if (f.dataset.form === 'idea') return run(async () => { const t = $('#newidea').value; if (t.trim()) { await V.addIdea(f.dataset.path, t); await show(); toast('Ідею додано'); } $('#newidea')?.focus(); }, f);
  if (f.dataset.form === 'episode') return run(async () => { const t = $('#ename').value.trim(); if (!t) { $('#eerr').textContent = 'Напиши питання або назву'; return; } try { const p = await V.startEpisode(f.dataset.dir, t); closeModal(); go(noteHref(p)); } catch (e) { $('#eerr').textContent = e.message; } }, f);
  if (f.dataset.form !== 'task') return submit(f);
  run(async () => { const t = $('#newtask').value; if (!t.trim()) return $('#newtask').focus(); await V.addTask(t, $('#newdue').value); S.newtask = S.due = ''; await show(); $('#newtask')?.focus(); }, f);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.m) S.m[t.dataset.m] = t.value;
  if (t.id === 'thought') S.thought = t.value;
  if (t.id === 'myname') S.name = t.value;
  if (t.dataset.s) { $('#serr').textContent = ''; totals(); }
  if (t.id === 'newtask') S.newtask = t.value;
  if (t.id === 'newdue') { S.due = t.value; t.classList.toggle('set', !!t.value); }
  if (t.id === 'editor' && S.edit) { S.edit.body = t.value; changed(); hints(); $('#words').textContent = plural(t.value.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length, 'слово', 'слова', 'слів'); }
  if (t.dataset.prop && S.edit) { setProp(S.edit.items[t.dataset.prop], t.value); changed(); if (t.tagName === 'SELECT') redraw(`#${t.id}`); }
  if (t.id === 'newkey') $('#perr').textContent = '';
  if (t.id === 'covertext') document.querySelectorAll('[data-cover]').forEach(e => { e.dataset.was ??= e.textContent; e.textContent = t.value || e.dataset.was; });
  if (t.id === 'q') { clearTimeout(findTimer); findTimer = setTimeout(runFind, 100); }
  if (t.matches('textarea.input:not(.editor)')) grow(t);
});
document.addEventListener('change', e => { const p = e.target.dataset?.stage; if (p) run(async () => { await V.setStatus(p, e.target.value); toast('Етап змінено'); await show(); }, e.target); });
document.addEventListener('toggle', e => { const d = e.target.dataset?.dir; if (d !== undefined) S.open[e.target.open ? 'add' : 'delete'](d); }, true);
document.addEventListener('keydown', e => {
  if (!V && !$('#layer').innerHTML) return;
  const mod = e.ctrlKey || e.metaKey;
  if (e.target.id === 'editor') {
    if (mod && (e.code === 'KeyB' || e.code === 'KeyI')) { e.preventDefault(); return format(e.code === 'KeyB' ? 'b' : 'i'); }
    if (hint && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) {
      e.preventDefault();
      if (e.key === 'Escape') { hint = null; $('#hints').hidden = true; return; }
      if (e.key[0] !== 'A') return takeHint(hint.i);
      hint.i = (hint.i + (e.key === 'ArrowDown' ? 1 : -1) + hint.list.length) % hint.list.length;
      return document.querySelectorAll('#hints .item').forEach((x, i) => x.classList.toggle('on', i === hint.i));
    }
    if (e.key === 'Enter' && !mod && !e.shiftKey && !e.isComposing && nextItem(e.target)) return e.preventDefault();
  }
  if (e.target.dataset?.chip && e.key === 'Enter') { e.preventDefault(); const n = +e.target.dataset.chip, it = S.edit.items[n], x = e.target.value.trim(); if (x && !it.value.includes(x)) { setProp(it, [...it.value, x]); changed(); } return redraw(`#p-${n}`); }
  if (V && mod && e.code === 'KeyK') { e.preventDefault(); openFind(); }
  else if (V && mod && e.code === 'KeyS') { e.preventDefault(); if (S.edit && $('#editor')) run(saveNote, $('#editor')); }
  else if (mod && e.key === 'Enter') { if (e.target.id === 'thought') $('[data-act=thought]').click(); else if (e.target.dataset?.m) $('[data-act=morning]').click(); }
  else if (e.key === 'Escape' && $('#layer').innerHTML) closeModal();
  else if (e.target.id === 'q' && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
    e.preventDefault();
    if (e.key === 'Enter') { clearTimeout(findTimer); if (!$('#found .on')) return; return $('#found .on').click(); }
    const all = [...document.querySelectorAll('#found .item')], i = all.findIndex(x => x.classList.contains('on')), n = all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    all[i]?.classList.remove('on'); n?.classList.add('on'); n?.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && ['nn', 'nd'].includes(e.target.id)) { e.preventDefault(); $('[data-act=create-ok]').click(); }
  else if (e.key === 'Tab' && $('#layer .modal')) {
    const f = [...document.querySelectorAll('#layer button, #layer input, #layer a')], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); f[0].focus(); }
  }
});
addEventListener('hashchange', async () => { if (!V) return; if (S.edit && S.edit.path !== route().arg) { await keepDraft(); S.edit = null; } S.month = null; await show(); scrollTo(0, 0); });
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => V && touch(), { passive: true });

let sizing; addEventListener('resize', () => { clearTimeout(sizing); sizing = setTimeout(() => { const m = $('#map'); if (m && V && m.clientWidth !== +m.firstElementChild?.getAttribute('width')) drawMap(); }, 150); });

// Підхоплюємо зміни з Obsidian, але не перемальовуємо сторінку під час набору
let checking = false;
async function refresh() {
  if (!V || checking || document.hidden) return;
  checking = true;
  try {
    const v = V, day = S.home?.today, changed = await v.sync(), typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
    if (V === v && (changed || S.rev !== v.rev || day !== dayKey(new Date())) && !typing && !S.edit && !$('#layer').innerHTML) await show();
  } catch (e) { if (e.code === 401) toast(e.message, true); } finally { checking = false; }
}
setInterval(refresh, 60000);
addEventListener('focus', refresh);

(async () => { try { const s = await Session.resume(); if (s) await enter(s); else await door(); } catch (e) { await door('', e.message).catch(() => { $('#main').textContent = e.message; }); } })();
