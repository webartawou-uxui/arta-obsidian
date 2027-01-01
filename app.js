import { PH } from './icons.js';
import { esc, noteHref, render, renderLine, resolver } from './md.js';
import { Session } from './gh.js';
import { ROTATE, Vault } from './vault.js';
import { Atlas } from './map.js';
import { VIEWS, kindOf, pages } from './pages.js';
import { lab } from './lab.js';
import { money as wallet } from './money.js';
import { year as goals } from './year.js';
import { life } from './life.js';
import { deck } from './deck.js';
import { games } from './games.js';
import { kit } from './kit.js';
import { LABELS, buildText, goodKey, parseProps, setProp, widget } from './props.js';
import { dayKey, folder, frontmatter, monday, plain, shift, tasks, title } from './util.js';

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
// Лого: літера «a» з кристалом, тінь бере колір акценту
const logo = n => `<svg width="${n}" height="${n}" viewBox="0 0 64 64" aria-hidden="true"><path fill="var(--wink)" d="M31.5 13.5 51.5 34.5 31.5 55.5 11.5 34.5zM46.5 13.500h11v42h-11z"/><path fill="var(--black)" d="M26.5 22 34 29.5 26.5 37 19 29.5z"/><g fill="var(--t1)"><path fill-rule="evenodd" d="M26.5 8.5 46.5 29.5 26.5 50.5 6.5 29.5zM26.5 22 19 29.5 26.5 37 34 29.5z"/><path d="M41.5 8.5h11v42h-11z"/></g></svg>`;
const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new?name=ArtaObsidian&description=' + encodeURIComponent('Нотатки для ArtaObsidian') + '&expires_in=365&contents=write';
const field = (id, label, extra, hint = '') => `<div class="q"><label class="label t2" for="${id}">${label}</label><input class="input" id="${id}" ${extra}>${hint ? `<span class="small t2">${hint}</span>` : ''}</div>`;
const remember = '<label class="remember small"><input type="checkbox" id="keep"> Не питати пароль тут 30 днів. Вмикай лише на своєму пристрої</label>';
async function door(mode, err = '') {
  document.body.className = 'out';
  $('#side').innerHTML = ''; $('#layer').innerHTML = '';
  document.title = 'ArtaObsidian';
  mode ||= await Session.hasDevice() ? 'unlock' : 'connect';
  const head = `<div class="row">${logo(40)}<span class="h3">ArtaObsidian</span></div>`;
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
  $('#main').innerHTML = `<div class="door"><div class="row">${logo(40)}<span class="h3" id="ptext">Відкриваю нотатки</span></div><div class="progress"><i></i></div></div>`;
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
async function lock() { V = null; W.drop(); clearInterval(ticking); S = fresh(); await Session.lock(); await door('unlock'); }
// Без "не питати пароль" сайт закривається після 30 хвилин простою
let idle;
function touch() { clearTimeout(idle); idle = setTimeout(async () => { if (V && !await Session.resume()) { await keepDraft(); await lock(); } }, 30 * 6e4); }

// Чернетки теж зашифровані
let draftTimer;
const keepDraft = async () => { clearTimeout(draftTimer); if (V && S.edit) await V.s.draftPut(S.edit.path, { text: S.edit.text, sha: S.edit.sha }); };

// ---------- Меню ----------
function treeHtml(top = '') {
  const root = { dirs: new Map(), files: [] };
  for (const f of S.tree.files) {
    if (top && !f.path.startsWith(top + '/')) continue;
    let at = root, acc = '';
    for (const d of f.path.split('/').slice(0, -1)) { acc += (acc ? '/' : '') + d; if (!at.dirs.has(d)) at.dirs.set(d, { dirs: new Map(), files: [], path: acc }); at = at.dirs.get(d); }
    at.files.push(f.path);
  }
  const cur = route().page === 'n' ? route().arg : '', cmp = (a, b) => a.localeCompare(b, 'uk', { numeric: true });
  const draw = n => [...n.dirs].sort((a, b) => cmp(a[0], b[0])).map(([name, d]) =>
    `<details data-dir="${esc(d.path)}"${S.open.has(d.path) || cur.startsWith(d.path + '/') ? ' open' : ''}><summary class="leaf"><span class="tw">${icon('caret-right', 12)}</span>${icon('folder', 16)}<span class="cut">${esc(name)}</span></summary><div>${draw(d)}</div></details>`).join('')
    + n.files.sort(cmp).map(p => `<a class="leaf${p === cur ? ' on' : ''}" href="${noteHref(p)}"${p === cur ? ' aria-current="page"' : ''}>${icon('note', 16)}<span class="cut">${esc(title(p))}</span></a>`).join('');
  return draw(top.split('/').filter(Boolean).reduce((n, d) => n.dirs.get(d) || { dirs: new Map(), files: [] }, root));
}
// Розділи — папки, на нотатки з яких вказує «Профіль». Адреса розділу: #/s/шлях до папки
const secHref = (dir, view = '') => '#/s/' + encodeURIComponent(dir + (view ? '//' + view : ''));
const split = arg => { const [dir, view = ''] = arg.split('//'); return [dir, view]; };
const sections = () => (S.home.profile.hobbies.length ? S.home.profile.hobbies : V.guess()).map(x => V.hobby(x, S.find)).filter((x, i, all) => x.dir && all.findIndex(y => y.dir === x.dir) === i);
const secOf = path => sections().filter(x => path === x.dir || path.startsWith(x.dir + '/')).sort((a, b) => b.dir.length - a.dir.length)[0];
// Швидкі дії: у списку біля «Нова нотатка» і в пошуку
function quick() {
  const secs = sections(), sport = secs.find(x => kindOf(x.icon) === 'sport'), film = secs.find(x => kindOf(x.icon) === 'channel'), bank = film && V.studio(film.dir).bank;
  return [
    S.home.glovo && ['moped', S.home.shift.exists ? 'Доповнити зміну в Glovo' : 'Записати зміну в Glovo', 'shift'],
    sport && ['timer', 'Записати тренування', 'training', sport.dir],
    ['calendar-plus', 'Справа на сьогодні', 'quick', 'task'],
    ['chart-bar', 'Підсумок тижня', 'week'],
    bank && ['lightbulb', 'Ідея для відео', 'quick', 'idea'],
    film && ['film-slate', 'Новий випуск', 'episode', film.dir],
  ].filter(Boolean);
}
const newBtn = (kind, cls = '') => `<div class="duobtn ${cls}">${btn('Нова нотатка', kind === 'accent' ? 'note-pencil' : 'plus', kind, 'new')}<button type="button" class="btn ${kind}" ${act('more')} aria-label="Інші записи" title="Інші записи" aria-haspopup="menu" aria-expanded="false">${icon('caret-down', 16)}</button></div>`;
function closeDrop(focus) { const d = $('.drop'); if (!d) return false; const b = d.parentElement.querySelector('[data-act=more]'); d.remove(); b.setAttribute('aria-expanded', 'false'); if (focus) b.focus(); return true; }
function openQuick(kind) {
  const idea = kind === 'idea';
  modal(`<h2 class="h2">${idea ? 'Ідея для відео' : 'Справа на сьогодні'}</h2><form data-form="quick" data-kind="${esc(kind)}" class="stack"><input class="input" id="qtext" autocomplete="off" maxlength="300" aria-label="${idea ? 'Ідея' : 'Справа'}" placeholder="${idea ? 'Питання чи спостереження, що зачепило' : 'Що зробити'}"><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon('check')}Додати</button></div></form>`);
}

// Меню з двох частин: вузька смуга з іконками і панель того, що зараз відкрито
const VIEW_ICONS = { '': ['squares-four', 'var(--orange)'], scripts: ['film-slate', 'var(--ok)'], ideas: ['lightbulb', 'var(--warn)'], look: ['palette', 'var(--info)'], notes: ['notebook', 'var(--violetL)'] };
const kept = k => { try { return JSON.parse(localStorage['arta:' + k]); } catch { return null; } };
const keep = (k, v) => { try { localStorage['arta:' + k] = JSON.stringify(v); } catch {} };
const slim = on => document.body.classList.toggle('slim', on);
slim(kept('slim') ?? innerWidth < 1080);
const group = (id, name, body, right = '') => body ? `<details class="group" data-group="${id}"${(kept('closed') || []).includes(id) ? '' : ' open'}><summary class="tree-head"><span class="f">${name}</span>${right}${icon('caret-down', 14)}</summary>${body}</details>` : '';
const pins = () => (Array.isArray(V.settings.pins) ? V.settings.pins : []).map(p => V.files.has(p) ? p : S.find(title(p), '')).filter((p, i, l) => p && V.files.has(p) && l.indexOf(p) === i);
const pinned = () => { const l = pins(), now = route(); return group('pins', 'Закріплені', l.length ? `<div class="nav">${l.map(p => row(noteHref(p), 'push-pin', title(p), '', now.page === 'n' && now.arg === p)).join('')}</div>` : ''); };
const row = (href, i, name, n = '', on = false, extra = '') => `<a class="nav-item${on ? ' on' : ''}" href="${href}"${on ? ' aria-current="page"' : ''} ${extra}>${icon(i, 18)}<span class="cut f">${esc(name)}</span>${n ? `<span class="num">${n}</span>` : ''}</a>`;
function panel(p, here, view) {
  const h = S.home, secs = sections();
  if (here) {
    const views = VIEWS[kindOf(here.icon)], st = kindOf(here.icon) === 'channel' ? V.studio(here.dir) : null, n = { scripts: st?.works.length, ideas: st?.bank?.ideas.length, notes: here.notes };
    return `${views ? `<div class="branch">${views.map(([v, name]) => { const [i, c] = VIEW_ICONS[v], on = p === 's' && view === v; return `<a class="nav-item${on ? ' on' : ''}" href="${secHref(here.dir, v)}"${on ? ' aria-current="page"' : ''}><span class="tint" style="--c:${c}">${icon(i + '!', 18)}</span><span class="cut f">${name}</span>${n[v] ? `<span class="num">${n[v]}</span>` : ''}</a>`; }).join('')}</div>` : `<div class="nav">${row(secHref(here.dir), 'squares-four', 'Огляд', here.notes, p === 's')}</div>`}
      ${group('files', 'Папки', `<div class="tree">${treeHtml(here.dir)}</div>`)}`;
  }
  if (p === 'notes' || p === 'n') return group('all', 'Папки', `<div class="tree">${treeHtml()}</div>`);
  const day = h.note ? row(noteHref(h.path), 'note', 'Нотатка дня') : row('#/', 'note', 'Створити нотатку дня', '', false, act('daily'));
  return `<div class="nav">${day}${h.inboxDir ? row(vaultHref(h.inboxDir), 'tray', 'Вхідні', h.inbox.length) : ''}${row('#/week', 'chart-bar', 'Підсумок тижня', '', p === 'week')}${row('#/year', 'flag-pennant', 'Цілі на рік', '', p === 'year')}${row('#/lab', 'flask', 'Лабораторія', '', p === 'lab')}${row('#/kit', 'swatches', 'UI-лабораторія', '', p === 'kit')}${row('#/money', 'wallet', 'Гроші', '', p === 'money')}${row('#/shelf', 'books', 'Полиця', '', p === 'shelf')}${row('#/games', 'game-controller', 'Ігри', '', p === 'games')}${row('#/notes', 'dice-five', 'Випадкова нотатка', '', false, act('dice', ''))}</div>
    ${group('pages', 'Мої сторінки', `<div class="nav pagesnav">${secs.map(x => `<a class="nav-item" href="${secHref(x.dir)}">${badge(x)}<span class="cut f">${esc(x.name)}</span>${x.open ? `<span class="num" title="Відкриті задачі">${x.open}</span>` : ''}</a>`).join('')}</div>`)}
    ${group('recent', 'Нещодавні', h.recent.length ? `<div class="nav">${h.recent.slice(0, 5).map(f => row(noteHref(f.path), 'note', title(f.path))).join('')}</div>` : '')}`;
}
function side() {
  const p = route().page, scroll = $('.menu')?.scrollTop || 0, h = S.home, secs = sections(), [at, view] = split(p === 's' || p === 'n' ? route().arg : ''), here = at ? secs.find(x => x.dir === secOf(at)?.dir) : null;
  const nav = (href, i, t, on, dot, cls = '') => `<a class="nav-item${on ? ' on' : ''} ${cls}" href="${href}" aria-label="${esc(t)}" data-tip="${esc(t)}"${on ? ' aria-current="page"' : ''}>${icon(i + (on ? '!' : ''))}<span>${esc(t)}</span>${dot ? '<span class="dot" title="Ранок ще не записано"></span>' : ''}</a>`;
  const name = here?.name || { home: 'Дашборд', calendar: 'Календар', week: 'Підсумок тижня', lab: 'Лабораторія', money: 'Гроші', year: 'Цілі на рік', shelf: 'Полиця', deck: 'Колода викликів', games: 'Ігри', kit: 'UI-лабораторія', settings: 'Налаштування', s: 'Мої сторінки' }[p] || 'Сховище', week = h.days.slice(-7);
  $('#side').innerHTML = `<div class="rail"><a class="logo" href="#/" aria-label="ArtaObsidian, на дашборд">${logo(32)}</a>
      <button type="button" class="iconbtn unfold" aria-label="Показати панель" data-tip="Показати панель" ${act('panel')}>${icon('sidebar-simple')}</button>
      <nav class="nav" aria-label="Головне меню">${nav('#/', 'squares-four', 'Дашборд', p === 'home', !h.morning.done && !evening())}${nav('#/calendar', 'calendar-blank', 'Календар', p === 'calendar' || p === 'week')}${nav('#/s', 'folders', 'Мої сторінки', p === 's', false, 'phone')}${nav('#/notes', 'compass', 'Сховище', p === 'notes' || p === 'n' && !here)}${nav('#/year', 'flag-pennant', 'Цілі на рік', p === 'year', false, 'desk-only')}${nav('#/lab', 'flask', 'Лабораторія', p === 'lab', false, 'desk-only')}${nav('#/money', 'wallet', 'Гроші', p === 'money', false, 'desk-only')}${nav('#/settings', 'gear-six', 'Налаштування', p === 'settings', false, 'phone')}</nav>
      <nav class="nav railpages" aria-label="Мої сторінки">${secs.map(x => `<a class="nav-item${x === here ? ' on' : ''}" href="${secHref(x.dir)}" aria-label="${esc(x.name)}" data-tip="${esc(x.name)}"${x === here ? ' aria-current="page"' : ''}>${HOBBY[x.icon] ? icon(HOBBY[x.icon] + (x === here ? '!' : '')) : esc(x.icon)}</a>`).join('')}</nav>
      <div class="nav railend">${nav('#/settings', 'gear-six', 'Налаштування', p === 'settings')}<button type="button" class="nav-item" aria-label="Заблокувати" data-tip="Заблокувати" ${act('lock')}>${icon('lock-simple')}</button></div></div>
    <div class="pane"><div class="pane-head"><span class="h3 f cut">${esc(name)}</span>${here && h.profile.path && p === 's' ? `<a class="iconbtn" href="${noteHref(h.profile.path)}" aria-label="Змінити сторінки" title="Змінити сторінки">${icon('pencil-simple', 16)}</a>` : ''}<button type="button" class="iconbtn" aria-label="Сховати панель" title="Сховати панель (Ctrl+\\)" ${act('panel')}>${icon('caret-double-left', 16)}</button></div>
      ${newBtn('secondary', 'wide')}<button type="button" class="search" ${act('find')}>${icon('magnifying-glass', 16)}<span class="f">Пошук</span><span class="key small">Ctrl K</span></button>
      <div class="menu">${pinned()}${panel(p, here, view)}</div>
      <a class="side-foot" href="#/calendar"><span class="row between"><span class="strong">${h.streak ? `${plural(h.streak, 'день', 'дні', 'днів')} поспіль` : 'Почни серію сьогодні'}</span><span class="${h.streak ? 'lime' : 't2'}">${icon('fire!', 18)}</span></span><span class="week" aria-hidden="true">${week.map(d => `<i class="${d.mood || d.filled ? 'on' : ''}"></i>`).join('')}</span><span class="small t2">Щоденник за останні 7 днів</span></a></div>`;
  $('.menu').scrollTop = scroll;
}

// ---------- Дашборд ----------
const badge = (h, cls = '') => `<span class="${cls}">${HOBBY[h.icon] ? icon(HOBBY[h.icon] + '!', 18) : esc(h.icon)}</span>`;
const card = (i, name, body, right = '') => `<section class="card"><div class="row">${icon(i)}<h2 class="h3 f cut">${name}</h2>${right}</div>${body}</section>`;
const quiet = t => `<p class="quiet">${t}</p>`;
const count = n => n ? `<span class="n">${n}</span>` : '';
const noteRow = (f, i = 'note') => `<a class="item" href="${noteHref(f.path)}">${icon(i)}<span class="col f"><span class="row between"><span class="strong cut">${esc(title(f.path))}</span><span class="small t2" style="flex:none">${ago(f.at)}</span></span>${f.text ? `<span class="small t2 cut2">${esc(f.text)}</span>` : ''}</span></a>`;
const stuckBtns = (t, path) => `<span class="row g8 stuck"><button type="button" class="pill" ${act('step', JSON.stringify([path, t.line]))}>${icon('scissors', 16)}Розбити</button><button type="button" class="pill" ${act('letgo', JSON.stringify([path, t.line]))}>${icon('feather', 16)}Відпустити</button></span>`;
const todo = (t, path, from) => `<div class="todo${t.done ? ' done' : ''}"><button type="button" class="check" role="checkbox" aria-checked="${t.done}" aria-label="${esc(t.text)}" ${act('toggle', JSON.stringify([path, t.line]))}>${t.done ? icon('check', 12) : ''}</button><span class="col f" style="gap:0"><span class="tx">${renderLine(t.text, S.find)}</span>${from ? `<a class="small t2 cut" href="${noteHref(path)}">${esc(title(path))}</a>` : ''}${t.days > 2 ? `<span class="small warn">${plural(t.days, 'день', 'дні', 'днів')} переноситься</span>${t.repeat ? '' : stuckBtns(t, path)}` : ''}</span>${t.due ? `<span class="small due ${t.due < S.home.today && !t.done ? 'late' : 't2'}">${when(t.due)}</span>` : ''}</div>`;
const todos = (l, from) => `<div class="todos">${l.map(t => todo(t, t.path, from)).join('')}</div>`;
// ---------- Живий блок угорі: вдень одна справа, увечері закриття дня ----------
const evening = () => { const n = new Date().getHours(), t = dayKey(new Date()), late = n < 4; if (n >= 18 || late || S.eve?.early) { const e = V.evening(late ? shift(t, -1) : t); if (!late || e.exists) return e; } return null; };
// Кожен закритий день запалює зірку кольору настрою
function sky(days) {
  const at = days.map((d, i) => { const r = Math.sin(+d.key.replaceAll('-', '') * 12.9898) * 43758.5453; return [10 + i * 10.3, 14 + (r - Math.floor(r)) * 68]; }), lit = days.map((d, i) => d.closed ? i : -1).filter(i => i >= 0);
  return `<svg class="nightsky" viewBox="0 0 320 96" role="img" aria-label="Закрито ${plural(lit.length, 'день', 'дні', 'днів')} із 30"><polyline points="${lit.map(i => at[i].map(n => n.toFixed(1)).join()).join(' ')}"/>${days.map((d, i) => { const c = `<circle cx="${at[i][0].toFixed(1)}" cy="${at[i][1].toFixed(1)}" r="${d.closed ? 4 : 1.5}"${d.closed ? ` class="lit m${d.mood || 3}${i === days.length - 1 ? ' new' : ''}"` : ''}/>`; return d.closed ? `<a href="${noteHref(d.path)}"><title>${esc(longDate(d.key))}</title>${c}</a>` : c; }).join('')}</svg>`;
}
function liveCard(e, plan) {
  if (!e) {
    const l = plan.filter(t => !t.done && !t.repeat && !(t.due > S.home.today)), t = l[(S.pick || 0) % (l.length || 1)], mail = V.evening(shift(S.home.today, -1)).letter, opened = kept('letter') === S.home.today, moon = `<button type="button" class="iconbtn" aria-label="Закрити день раніше" title="Закрити день раніше" ${act('early')}>${icon('moon-stars', 18)}</button>`;
    if (mail && !(opened && !S.letter)) return S.letter ? `<section class="card live"><div class="row">${icon('envelope-open')}<h2 class="h3 f">Лист від тебе вчорашнього</h2></div><p class="letter">${esc(mail)}</p><div class="row">${btn('Прочитано', 'check', 'secondary', 'readmail')}</div></section>`
      : `<section class="card live"><div class="row">${icon('envelope-simple')}<h2 class="h3 f">Тобі лист</h2></div><p class="lead">Він від тебе вчорашнього. Відкриєш?</p><div class="row">${btn('Відкрити', 'envelope-open', 'accent', 'openmail')}</div></section>`;
    return `<section class="card live"><div class="row">${icon('target')}<h2 class="h3 f">Зараз лише одна справа</h2>${moon}</div>${t ? `<p class="lead">${renderLine(t.text, S.find)}</p><div class="row g8">${btn('Зроблено', 'check', 'secondary', 'toggle', JSON.stringify([t.path, t.line]))}${l.length > 1 ? btn('Інша', 'shuffle', 'secondary', 'other') : ''}</div>`
      : `<p class="lead">${plan.length ? 'Усе зроблено. Можна погортати старе' : 'Список на сьогодні порожній'}</p><div class="row g8">${plan.length ? '' : btn('Додати справу', 'plus', 'secondary', 'quick', 'task')}${btn('Випадкова нотатка', 'dice-five', 'secondary', 'dice', '')}</div>`}</section>`;
  }
  const s = S.eve ||= {}; if (s.key !== e.key) Object.assign(s, { key: e.key, step: 0, mood: 0, thanks: '', main: '', letter: '', later: [] });
  if (e.closed) return `<section class="card live night"><div class="row">${icon('moon-stars!')}<h2 class="h3 f">День закрито</h2></div>${sky(Array.from({ length: 30 }, (_, i) => V.info(shift(e.key, i - 29))))}<div class="col" style="gap:4px">${e.next ? `<span>Завтра головне: ${esc(plain(e.next))}</span>` : ''}<span class="small t2">${e.letter ? 'Лист чекатиме на тебе завтра' : 'Кожен закритий день запалює тут зірку'}</span></div></section>`;
  const left = e.open.filter(t => !s.later.includes(t.text)), t = left[0], step = Math.max(s.step, t ? 0 : 1), id = t && JSON.stringify([t.path, t.line]);
  const field = (k, ph, rows) => rows ? `<textarea class="input" rows="${rows}" id="eve-${k}" data-eve="${k}" aria-labelledby="eveq" maxlength="1000" placeholder="${ph}">${esc(s[k])}</textarea>` : `<input class="input" id="eve-${k}" data-eve="${k}" aria-labelledby="eveq" autocomplete="off" maxlength="200" placeholder="${ph}" value="${esc(s[k])}">`, skip = k => `<button type="button" class="btn secondary" ${act('evenext', k)}>Пропустити</button>`;
  const [q, body] = step === 0 ? [renderLine(t.text, S.find), `<div class="row g8 triage">${btn('Зроблено', 'check', 'secondary', 'toggle', id)}${btn('На завтра', 'arrow-right', 'secondary', 'later', t.text)}${btn('Відпустити', 'feather', 'secondary', 'letgo', id)}</div>`]
    : step === 1 ? ['Як минув день?', `<div class="moods" role="radiogroup" aria-labelledby="eveq">${FACES.map((f, k) => `<button type="button" class="mood m${k + 1}" role="radio" aria-checked="${s.mood === k + 1}" aria-label="${MOODS[k]}" title="${MOODS[k]}" ${act('evemood', k + 1)}>${icon(f + (s.mood === k + 1 ? '!' : ''), 28)}</button>`).join('')}</div>`]
    : step === 2 ? ['За що ти сьогодні вдячний?', `<form class="stack g8" data-form="eve">${field('thanks', 'Навіть якщо це була кава', 2)}<div class="row g8">${skip(3)}<button class="btn secondary">Далі</button></div></form>`]
    : step === 3 ? ['Що завтра найголовніше?', `<form class="stack g8" data-form="eve">${field('main', 'Одна справа, не більше')}<div class="row g8">${skip(4)}<button class="btn secondary">Далі</button></div></form>`]
    : ['Що скажеш собі завтрашньому?', `<form class="stack g8" data-form="eve">${field('letter', 'Лист відкриється вранці', 3)}<div class="row g8"><button class="btn accent">${icon('moon-stars')}Закрити день</button></div></form>`];
  return `<section class="card live night"><div class="row">${icon('moon-stars')}<h2 class="h3 f">Закриймо день</h2><span class="dots" role="img" aria-label="Крок ${step + 1} із 5">${[0, 1, 2, 3, 4].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</span></div><div class="ask" data-step="${step}">${step ? '' : `<span class="small t2">${left.length > 1 ? `Що робимо з цим? Ще ${left.length - 1} далі` : 'Що робимо з цим?'}</span>`}<p class="lead" id="eveq">${q}</p></div>${body}</section>`;
}
// Порядок блоків зберігається в налаштуваннях; нові блоки самі стають на своє місце
function layout(blocks) {
  const own = V.settings.home || {}, seen = new Set(), pick = k => (Array.isArray(own[k]) ? own[k] : []).filter(id => blocks[id] && !seen.has(id) && seen.add(id)), l = { m: pick('m'), s: pick('s'), off: pick('off') };
  for (const [id, [, at]] of Object.entries(blocks)) if (!seen.has(id)) (at === '-' ? l.off : l[at]).push(id);
  return l;
}
function arrangePage(blocks, lay) {
  const b = (i, label, how, id, off) => `<button type="button" class="iconbtn" aria-label="${label}: ${esc(blocks[id][0])}" title="${label}"${off ? ' disabled' : ''} ${act('blockmove', JSON.stringify([id, how]))}>${icon(i, 18)}</button>`;
  const item = k => (id, i, l) => `<div class="blk" draggable="true" data-blk="${id}">${icon('dots-six', 20)}<span class="strong f cut">${blocks[id][0]}</span>${b('arrow-up', 'Вище', 'up', id, !i)}${b('arrow-down', 'Нижче', 'down', id, i === l.length - 1)}${b('arrows-left-right', 'В іншу колонку', 'side', id)}${b('eye-slash', 'Сховати', 'off', id)}</div>`;
  return `<header class="row between g24 head arr"><div class="col f"><h1 class="display">Мій дашборд</h1><span class="t2">Перетягни блоки або пересунь стрілками</span></div><div class="row g8">${btn('Як було спочатку', '', 'secondary', 'blockreset')}${btn('Готово', 'check', 'accent', 'arranged')}</div></header>
    <div class="split"><section class="card" data-col="m"><h2 class="h3">Ліворуч, широкі</h2>${lay.m.map(item('m')).join('')}</section><section class="card" data-col="s"><h2 class="h3">Праворуч</h2>${lay.s.map(item('s')).join('')}</section></div>
    ${card('eye-slash', 'Сховані', lay.off.length ? `<div class="picks">${lay.off.map(id => `<button type="button" class="pill add" ${act('blockmove', JSON.stringify([id, 'on']))}>${icon('plus', 16)}${blocks[id][0]}</button>`).join('')}</div>` : quiet('Усе на видноті'))}`;
}
const keepLay = async l => { S.lay = l; await V.saveSettings({ home: { m: l.m, s: l.s, off: l.off } }); await show(); };
function homePage() {
  const h = S.home, hour = new Date().getHours(), plan = h.plan.map(t => ({ ...t, path: h.path })), left = plan.filter(t => !t.done && !(t.due > h.today)).length, eve = evening(), early = h.morning.done || !!eve;
  const hello = hour < 5 ? 'Доброї ночі' : hour < 12 ? 'Доброго ранку' : hour < 18 ? 'Доброго дня' : 'Доброго вечора';
  const head = eve?.closed ? 'Відпочивай' : h.hot.length ? `Горить ${plural(h.hot.length, 'задача', 'задачі', 'задач')}` : left ? `На сьогодні ще ${plural(left, 'справа', 'справи', 'справ')}` : plan.length ? 'На сьогодні все зроблено' : hello;
  const load = (n, name, c, i) => `<div class="load${n ? '' : ' zero'}" style="--c:${c}"><div class="bars">${'<i></i>'.repeat(Math.max(1, Math.min(n, 8)))}</div><div class="row"><span style="color:${n ? c : 'var(--t2)'}">${icon(i + '!', 16)}</span><b>${n}</b><span class="t2 cut">${name}</span></div></div>`;
  const hero = `<div class="topline"><section class="card hero"><div class="f"><div class="top"><div class="col"><span class="small t2">${hello}${h.profile.name ? `, ${esc(h.profile.name)}` : ''}. ${cap(longDate(h.today))}</span><h1>${head}</h1></div><div class="row g8 acts">${early ? newBtn('accent', 'away') : btn('Записати ранок', 'sun-horizon', 'accent', 'tomorning')}</div></div>
    <div class="loads">${load(h.hot.length, 'Горить', 'var(--err)', 'fire')}${load(left, 'На сьогодні', 'var(--wink)', 'calendar-check')}${load(h.soon.length, 'За 7 днів', 'var(--warn)', 'clock')}${load(h.inbox.length, 'В Inbox', 'var(--info)', 'tray')}</div></div></section>${liveCard(eve, plan)}</div>`;
  const q = (id, label, body) => `<div class="q"><span class="h3" id="${id}">${esc(label)}</span>${body}</div>`;
  const line = (k, id) => `<textarea class="input" rows="1" data-m="${k}" aria-labelledby="${id}" placeholder="Вистачить кількох слів">${esc(S.m[k] || '')}</textarea>`;
  const morning = early ? '' : `<section class="card morning" id="morning" aria-label="Ранкові питання">${q('q0', 'Як настрій?', `<div class="moods" role="radiogroup" aria-labelledby="q0">${FACES.map((f, k) => `<button type="button" class="mood m${k + 1}" role="radio" aria-checked="${S.m.mood === k + 1}" aria-label="${MOODS[k]}" title="${MOODS[k]}" ${act('mood', k + 1)}>${icon(f + (S.m.mood === k + 1 ? '!' : ''), 28)}</button>`).join('')}</div>`)}${q('q1', 'Яка одна справа сьогодні найважливіша?', line('main', 'q1'))}${q('q2', h.morning.question, line('answer', 'q2'))}<div class="row between"><span class="small t2">Порожні питання просто пропустимо</span>${btn('Записати', 'check', 'accent', 'morning')}</div></section>`;
  const add = `<form class="addrow" data-form="task"><input class="input f" id="newtask" placeholder="Нова справа" aria-label="Нова справа" autocomplete="off" value="${esc(S.newtask || '')}"><input class="input${S.due ? ' set' : ''}" type="date" id="newdue" aria-label="Дедлайн" title="Дедлайн" value="${esc(S.due || '')}"><button class="btn secondary" aria-label="Додати справу">${icon('plus')}</button></form>`;
  const project = p => { const on = p.total ? Math.round(p.done / p.total * 20) : 0; return `<a class="item" href="${noteHref(p.path)}">${icon('folder-star')}<span class="col f" style="gap:0"><span class="row between"><span class="strong cut">${esc(title(p.path))}</span><span class="small ${p.deadline && p.deadline < h.today ? 'late' : 't2'}" style="flex:none">${p.deadline ? when(p.deadline) : 'без дедлайну'}</span></span><span class="meter">${Array.from({ length: 20 }, (_, i) => `<i class="${i < on ? 'on' : ''}"></i>`).join('')}</span><span class="small t2" style="margin-top:6px">${p.total ? `Зроблено ${p.done} із ${p.total}` : 'Ще без задач'}</span></span></a>`; };
  const month = h.today.slice(0, 7), mine = h.shifts.filter(s => s.date.startsWith(month)), sum = k => mine.reduce((n, s) => n + s[k], 0), last = h.shifts.slice(0, 10).reverse(), top = Math.max(1, ...last.map(s => s.net));
  const glovo = h.shifts.length ? card('moped', `Glovo, ${MONTHS[+month.slice(5) - 1].toLowerCase()}`, `<div class="row between"><div class="col" style="gap:0"><span class="big">${money(sum('net'))}</span><span class="small t2">${mine.length ? `${plural(mine.length, 'зміна', 'зміни', 'змін')}${sum('hours') ? `, ${money(sum('net') / sum('hours'))} за годину` : ''}` : 'Цього місяця змін ще не було'}</span></div><div class="chart" style="width:45%;justify-content:flex-end">${last.map(s => `<a href="${noteHref(s.path)}" style="height:${Math.max(6, s.net / top * 100)}%" title="${shortDate(s.date)}: ${money(s.net)}" aria-label="${shortDate(s.date)}: ${money(s.net)}"></a>`).join('')}</div></div>`, `<button type="button" class="small t2" ${act('shift')}>${h.shift.exists ? 'Змінити сьогоднішню' : 'Додати зміну'}</button>`).replace(/<\/section>$/, () => L.goalPart() + '</section>') : '';
  const filled = h.days.filter(d => d.mood).length;
  const write = `<div class="seg" role="radiogroup" aria-label="Куди записати">${[['thought', 'Думка'], ['done', 'Зроблено']].map(([k, n]) => `<button type="button" role="radio" aria-checked="${S.kind === k}" ${act('kind', k)}>${n}</button>`).join('')}</div>`;
  const dow = new Date().getDay(), wk = dow < 2 ? V.week(weekStart()) : null;
  const review = wk && !wk.saved ? card('chart-bar', dow ? 'Минулий тиждень' : 'Тиждень добіг кінця', `<p class="t2">${[wk.done.length && plural(wk.done.length, 'справу зроблено', 'справи зроблено', 'справ зроблено'), wk.glovo.count && `${money(wk.glovo.net)} у Glovo`].filter(Boolean).join(', ') || 'Глянь, як він минув'}. Лишилося вибрати 3 цілі на наступний.</p><div class="row"><a class="btn secondary" href="#/week">Підбити підсумок</a></div>`) : '';
  // Блоки дашборда: назва, де стоїть спочатку (m ліворуч, s праворуч, - сховано), чи займає пів ширини
  const blocks = {
    today: ['Сьогодні', 'm', () => card('calendar-check', 'Сьогодні', `${plan.length ? todos(plan) : quiet(h.note ? 'У нотатці дня ще немає справ' : 'Нотатка дня з\'явиться з першим записом')}${add}`, h.note ? `<a class="small t2" href="${noteHref(h.path)}">Щоденна нотатка</a>` : `<button type="button" class="small t2" ${act('daily')}>Створити нотатку дня</button>`)], deck: ['Колода викликів', 'm', K.homeCard], habits: ['Звички', 'm', L.habitsCard], year: ['Цілі на рік', 'm', Y.homeCard],
    hot: ['Горить', 'm', () => card('fire', 'Горить', h.hot.length ? todos(h.hot, true) : quiet('Нічого не горить'), count(h.hot.length)), 1], soon: ['Найближчі 7 днів', 'm', () => card('clock', 'Найближчі 7 днів', h.soon.length ? todos(h.soon, true) : quiet('Дедлайнів немає. Додай дату до справи, і вона з\'явиться тут'), count(h.soon.length)), 1],
    projects: ['Активні проєкти', 'm', () => card('folder-star', 'Активні проєкти', h.projects.length ? `<div class="rows">${h.projects.map(project).join('')}</div>` : quiet('Сюди потрапляють нотатки з type: проєкт, поки їхній status не «готово» і не «пауза»')), 1], inbox: ['Inbox', 'm', () => card('tray', 'Inbox: розібрати', h.inbox.length ? `<div class="rows">${h.inbox.slice(0, 8).map(f => noteRow({ ...f, text: '' })).join('')}</div>` : quiet('Порожньо, усе розібрано'), count(h.inbox.length)), 1],
    shelf: ['Полиця', 'm', O.shelfCard], hole: ['Кроляча нора', 'm', O.holeCard],
    timer: ['Таймер', 's', L.timerCard], games: ['Міні-ігри', 's', G.homeCard], weather: ['Погода', 's', O.weatherCard], links: ['Швидкі посилання', 's', O.linksCard], quick: ['Швидкий запис', 's', () => card('lightning', 'Швидкий запис', `<textarea class="input" id="thought" rows="3" aria-label="Швидкий запис" placeholder="${S.kind === 'done' ? 'Що сьогодні вдалося зробити' : 'Запиши, поки не забулося'}">${esc(S.thought)}</textarea><div class="row between"><span class="small t2">Потрапить у нотатку дня</span>${btn('Додати', 'plus', 'secondary', 'thought')}</div>`, write)],
    money: ['Витрати', 's', W.homeCard], mood: ['Настрій за 30 днів', 's', () => card('smiley', 'Настрій за 30 днів', `<div class="strip">${h.days.map(d => `<a href="${d.exists ? noteHref(d.path) : '#/calendar'}" class="${d.mood ? 'm' + d.mood : d.filled ? 'has' : ''}${d.key === h.today ? ' now' : ''}" title="${esc(longDate(d.key))}${d.mood ? ': ' + MOODS[d.mood - 1].toLowerCase() : ''}" aria-label="${esc(longDate(d.key))}"></a>`).join('')}</div><span class="small t2">${filled ? `Настрій записано ${plural(filled, 'день', 'дні', 'днів')} із 30` : 'Сірі клітинки: дні із записом, кольорові: з настроєм'}</span>`)], glovo: ['Glovo', 's', () => glovo], jar: ['Банка вдячності', 's', L.jarCard], question: ['Питання дня', 's', L.teaser],
    recent: ['Нещодавно змінені', '-', () => h.recent.length ? card('clock-counter-clockwise', 'Нещодавно змінені', `<div class="rows">${h.recent.map(f => noteRow({ ...f, text: '' })).join('')}</div>`) : ''], remember: ['Згадати', '-', () => h.remember ? card('eye', 'Згадати', `<div class="rows">${noteRow(h.remember)}</div>`) : ''],
  };
  const lay = S.lay = layout(blocks);
  if (S.arrange) return arrangePage(blocks, lay);
  const col = l => { let out = '', half = ''; const flush = () => { if (half) out += `<div class="cards">${half}</div>`; half = ''; }; for (const id of l) { const x = blocks[id][2](); if (blocks[id][3]) half += x; else { flush(); out += x; } } flush(); return out; };
  return `${hero}<div class="split"><div class="stack">${morning}${review}${col(lay.m)}</div><div class="stack">${col(lay.s)}</div></div><div class="row" style="justify-content:center">${btn('Налаштувати дашборд', 'layout', 'secondary', 'arrange')}</div>`;
}
function calendarPage() {
  const today = S.home.today, m = S.month || today.slice(0, 7), [y, mo] = m.split('-').map(Number), days = V.month(m), lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
  const cell = d => {
    const inner = `<span class="row between" style="width:100%"><span class="strong">${+d.key.slice(8)}</span>${d.mood ? `<span class="face m${d.mood}" title="${MOODS[d.mood - 1]}">${icon(FACES[d.mood - 1] + '!')}</span>` : ''}</span>${d.text ? `<span class="small cut2">${esc(d.text)}</span>` : ''}`;
    const cls = `day${d.exists ? ' has' : ' none'}${d.key === today ? ' today' : ''}`;
    return d.exists ? `<a class="${cls}" href="${noteHref(d.path)}" aria-label="${esc(longDate(d.key))}">${inner}</a>` : d.key === today ? `<a class="${cls}" href="#/">${inner}</a>` : `<div class="${cls}">${inner}</div>`;
  };
  return `<header class="row between g24 head"><div class="col f"><h1 class="display">${MONTHS[mo - 1]} ${y}</h1><span class="t2">${plural(days.filter(d => d.exists).length, 'щоденна нотатка', 'щоденні нотатки', 'щоденних нотаток')}</span></div>
    <div class="row g8">${m !== today.slice(0, 7) ? btn('Сьогодні', '', 'secondary', 'month', '0') : ''}<button type="button" class="btn secondary" aria-label="Попередній місяць" ${act('month', -1)}>${icon('caret-left')}</button><button type="button" class="btn secondary" aria-label="Наступний місяць" ${act('month', 1)}>${icon('caret-right')}</button><a class="btn secondary" href="#/week">${icon('chart-bar')}Підсумок тижня</a></div></header>
    <div class="month">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => `<span class="label">${d}</span>`).join('')}${'<span></span>'.repeat(lead)}${days.map(cell).join('')}</div>`;
}
// У понеділок підбиваємо минулий тиждень, в інші дні поточний
const weekStart = () => { const t = dayKey(new Date()); return monday(new Date().getDay() === 1 ? shift(t, -1) : t); };
const hoursText = n => `${String(Math.round(n * 10) / 10).replace('.', ',')} год`;
function weekPage(arg) {
  const from = /^\d{4}-\d\d-\d\d$/.test(arg) ? monday(arg) : weekStart(), w = V.week(from), moods = w.days.filter(d => d.mood), today = S.home.today;
  if (S.w?.from !== from) S.w = { from, good: '', bad: '', goals: [0, 1, 2].map(i => w.goals[i] || '') };
  const avg = moods.length ? moods.reduce((n, d) => n + d.mood, 0) / moods.length : 0, diff = w.glovo.net - w.before.net;
  S.w.facts = [`Справ зроблено: ${w.done.length}`, avg && `Настрій у середньому: ${MOODS[Math.round(avg) - 1].toLowerCase()}`, w.glovo.count && `Glovo: ${plural(w.glovo.count, 'зміна', 'зміни', 'змін')}, ${hoursText(w.glovo.hours)}, ${money(w.glovo.net)} чистими`, w.sport && `Тренувань: ${w.sport}`].filter(Boolean);
  const day = d => { const inner = `<span class="small t2">${new Date(d.key + 'T12:00').toLocaleDateString('uk-UA', { weekday: 'short' })} ${+d.key.slice(8)}</span>${d.mood ? `<span class="face m${d.mood}" title="${MOODS[d.mood - 1]}">${icon(FACES[d.mood - 1] + '!', 28)}</span>` : `<span class="noface" title="${d.key > today ? 'Ще попереду' : 'Настрій не записано'}"></span>`}`; return d.exists ? `<a class="wday" href="${noteHref(d.path)}">${inner}</a>` : `<div class="wday">${inner}</div>`; };
  const done = w.done.slice(0, 12).map(t => `<div class="todo"><span class="lime tick">${icon('check', 16)}</span><span class="tx f">${renderLine(t.text, S.find)}</span><a class="small t2 due" href="${noteHref(t.path)}">${shortDate(t.key)}</a></div>`).join('');
  const area = (k, label, ph) => `<div class="q"><label class="label t2" for="w-${k}">${label}</label><textarea class="input" rows="2" id="w-${k}" data-w="${k}" placeholder="${ph}">${esc(S.w[k])}</textarea></div>`;
  const form = w.saved ? card('check-square', 'Підсумок записано', `<p class="t2">Цілі вже стоять у нотатці з дедлайном на наступну неділю, тож дашборд про них нагадає.</p><div class="row"><a class="btn secondary" href="${noteHref(w.saved)}">Відкрити нотатку</a></div>`)
    : card('target', '3 цілі на наступний тиждень', `<div class="stack g8">${S.w.goals.map((g, i) => `<input class="input" data-goal="${i}" aria-label="Ціль ${i + 1}" placeholder="Ціль ${i + 1}" autocomplete="off" value="${esc(g)}">`).join('')}</div><span class="small t2">${w.goals.length ? 'Запропоновано з того, що зависло, і з активних проєктів. Зміни, як хочеш' : 'Порожні рядки просто пропустимо'}</span>${area('good', 'Що вдалося', 'Навіть дрібниця рахується')}${area('bad', 'Що не вийшло і чому', 'Без самокатування, лише причина')}<div class="row" style="justify-content:flex-end">${btn('Зберегти підсумок', 'check', 'accent', 'weeksave', from)}</div>`);
  return `<header class="row between g24 head"><div class="col f"><h1 class="display">Підсумок тижня</h1><span class="t2">${shortDate(w.from)} – ${shortDate(w.to)}</span></div><div class="row g8"><a class="btn secondary" aria-label="Попередній тиждень" href="#/week/${shift(from, -7)}">${icon('caret-left')}</a>${w.now || w.from > today ? '' : `<a class="btn secondary" aria-label="Наступний тиждень" href="#/week/${shift(from, 7)}">${icon('caret-right')}</a>`}</div></header>
    <div class="split"><div class="stack">${card('smiley', 'Настрій', `<div class="wdays">${w.days.map(day).join('')}</div>`, moods.length ? `<span class="small t2">${plural(moods.length, 'день', 'дні', 'днів')} із 7</span>` : '')}
      ${card('check-square', 'Зроблено', done ? `<div class="todos">${done}</div>${w.done.length > 12 ? `<span class="small t2">і ще ${w.done.length - 12}</span>` : ''}` : quiet('Закритих справ цього тижня немає'), count(w.done.length))}
      ${w.told.length ? card('note', 'Що записано в щоденнику', `<div class="rows">${w.told.map(t => `<a class="item" href="${noteHref(t.path)}"><span class="col f" style="gap:0"><span class="small t2">${cap(longDate(t.key))}</span><span class="cut2">${esc(t.text)}</span></span></a>`).join('')}</div>`) : ''}</div>
    <div class="stack">${form}
      ${w.glovo.count || w.before.count ? card('moped', 'Glovo', `<div class="col" style="gap:0"><span class="big">${money(w.glovo.net)}</span><span class="small t2">${w.glovo.count ? `${plural(w.glovo.count, 'зміна', 'зміни', 'змін')}${w.glovo.hours ? `, ${hoursText(w.glovo.hours)}, ${money(w.glovo.net / w.glovo.hours)} за годину` : ''}` : w.over ? 'Цього тижня змін не було' : 'Цього тижня змін ще не було'}</span>${w.before.count && (w.over || diff > 0) ? `<span class="small t2">${diff ? `На ${money(Math.abs(diff))} ${diff > 0 ? 'більше' : 'менше'}, ніж тижнем раніше` : 'Стільки ж, як тижнем раніше'}</span>` : ''}</div>`) : ''}
      ${w.stuck.length && !w.over ? card('clock', 'Зависло', `<div class="todos">${w.stuck.map(t => todo(t, w.stuckPath)).join('')}</div>`) : ''}</div></div>`;
}
const hob = x => `<a class="card hob" href="${secHref(x.dir)}">${badge(x, 'hi')}<span class="col f" style="gap:0"><span class="strong cut">${esc(x.name)}</span><span class="small t2 cut">${plural(x.notes, 'нотатка', 'нотатки', 'нотаток')}${x.at ? `, ${ago(x.at)}` : ''}</span></span>${icon('caret-right', 16)}</a>`;
const clean = n => n.replace(/^\d+[\s._·-]+/, '');
const P = () => pages({ V, icon, btn, act, card, count, quiet, plural, ago, money, when, todos, shortDate, cap, find: S.find, today: S.home.today, shifts: S.home.shifts, turn: S.idea || 0 });
function sectionPage(full) {
  const secs = sections(), [arg, view] = split(full);
  if (!arg) return `<header class="row between g24 head"><div class="col f"><h1 class="display">Мої сторінки</h1><span class="t2">Усе зібране за темами</span></div></header>${pins().length ? `<div class="phone">${card('push-pin', 'Закріплені', `<div class="rows">${pins().map(p => line(p, '')).join('')}</div>`)}</div>` : ''}<div class="hobbies">${secs.map(hob).join('')}</div>${S.home.profile.path ? `<span class="small t2">Порядок і назви змінюй у нотатці <a class="linkbtn" href="${noteHref(S.home.profile.path)}">${esc(title(S.home.profile.path))}</a></span>` : ''}`;
  const sec = secOf(arg), root = sec?.dir || arg.split('/')[0], top = V.shelf(root), now = arg === root ? top : V.shelf(arg);
  if (!top.total) return `<div class="card empty">${icon('folder', 28)}<span>Такої папки немає. Можливо, її перейменовано.</span></div>`;
  const parts = arg.slice(root.length + 1).split('/').filter(Boolean), glovo = V.shiftNote().path.startsWith(root + '/'), kind = sec ? kindOf(sec.icon) : '', views = VIEWS[kind], files = !views || view === 'notes' || arg !== root;
  const tab = (href, name, n, on) => `<a class="tab" href="${href}"${on ? ' aria-current="page"' : ''}>${esc(name)}<span class="n">${n}</span></a>`;
  const crumbs = parts.length > 1 ? `<nav class="crumbs small" aria-label="Шлях">${parts.map((p, i) => i === parts.length - 1 ? `<span>${esc(clean(p))}</span>` : `<a class="t2" href="${secHref([root, ...parts.slice(0, i + 1)].join('/'))}">${esc(clean(p))}</a>${icon('caret-right', 12)}`).join('')}</nav>` : '';
  const dirs = (arg === root ? [] : now.dirs).concat(arg === root ? top.dirs : []);
  return `<header class="row between g24 head"><div class="row f" style="gap:16px">${sec ? badge(sec, 'hi big') : ''}<div class="col f" style="gap:0"><h1 class="display">${esc(sec?.name || clean(root))}</h1><span class="t2">${plural(top.total, 'нотатка', 'нотатки', 'нотаток')}${top.todo.length ? `, ${plural(top.todo.length, 'відкрита задача', 'відкриті задачі', 'відкритих задач')}` : ''}</span></div></div><div class="row g8 acts">${glovo ? btn('Сьогоднішня зміна в Glovo', 'moped', 'secondary', 'shift') : ''}${kind === 'sport' ? btn('Записати тренування', 'timer', 'secondary', 'training', root) : ''}${newBtn('accent', 'away')}</div></header>
    ${views ? `<nav class="tabs views" aria-label="Сторінки розділу">${views.map(([v, n]) => `<a class="tab" href="${secHref(root, v)}"${(files ? v === 'notes' : v === view) ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>` : ''}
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
  return `<header class="row between g24 head"><div class="col f"><h1 class="display">${dir ? esc(clean(d.name)) : 'Сховище'}</h1><nav class="crumbs t2" aria-label="Шлях">${dir ? `<a href="#/notes">Сховище</a>${parts.map((p, i) => `${icon('caret-right', 12)}${i === parts.length - 1 ? `<span>${esc(clean(p))}</span>` : `<a href="${vaultHref(parts.slice(0, i + 1).join('/'))}">${esc(clean(p))}</a>`}`).join('')}` : `<span>${plural(d.total, 'нотатка', 'нотатки', 'нотаток')}, ${links([...a.links.values()].reduce((n, x) => n + x.size, 0) / 2)} між ними</span>`}</nav></div><div class="row g8 acts">${btn('Навмання', 'dice-five', 'secondary', 'dice', dir)}${newBtn('accent', 'away')}</div></header>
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
  const editing = S.edit?.path === p, links = V.backlinks(p), pin = pins().includes(p), near = editing || V.diary(p) || p === S.home.profile.path || V.service && p.startsWith(V.service + '/') ? [] : V.related(p, S.find);
  const head = `<header class="row between g24 head bar"><div class="col f"><a class="small t2 cut" href="${folder(p) ? secHref(folder(p)) : '#/notes'}">${esc(folder(p).replaceAll('/', ' / ') || 'Корінь сховища')}</a><h1 class="h2">${esc(title(p))}</h1></div><div class="row g8">${editing ? btn('Скасувати', '', 'secondary', 'cancel') + btn('Зберегти', 'check', 'accent', 'save') : `<button type="button" class="btn secondary${pin ? ' lime' : ''}" ${act('pin', p)} aria-pressed="${pin}" aria-label="${pin ? 'Відкріпити' : 'Закріпити'}" title="${pin ? 'Відкріпити' : 'Закріпити в панелі'}">${icon(pin ? 'push-pin!' : 'push-pin')}</button>${btn('Редагувати', 'pencil-simple', 'secondary', 'edit')}${/^(випуск|дослідження|сценарій)$/i.test(frontmatter(n.text).type) || /^## Текст озвучення/m.test(n.text) ? btn('Писати', 'film-slate', 'accent', 'write') : ''}`}</div></header>`;
  if (editing) return head.replace(' bar"', '"') + editorHtml();
  return `${head}<article class="card paper" style="padding:28px">${n.text.trim() ? `<div class="md" data-note="${esc(p)}">${render(n.text, { find: S.find, path: p })}</div>` : `<div class="empty">${icon('note-pencil', 28)}<span>Тут поки порожньо</span></div>`}</article>
    ${links.length ? `<section class="card paper"><h2 class="h3">Сюди посилаються</h2><div class="rows">${links.map(b => `<a class="item" href="${noteHref(b)}">${icon('link')}<span class="strong cut">${esc(title(b))}</span></a>`).join('')}</div></section>` : ''}${near.length ? `<section class="card paper"><h2 class="h3">Може, це пов'язано?</h2><div class="rows">${near.map(x => `<div class="item">${icon('graph')}<a class="col f" style="gap:0" href="${noteHref(x.path)}"><span class="strong cut">${esc(title(x.path))}</span><span class="small t2">${x.said ? `Згадано в тексті: «${esc(x.said)}»` : `Спільне: ${esc(x.shared.join(', '))}`}</span></a><button type="button" class="btn secondary" ${act('link', JSON.stringify([p, x.path]))} aria-label="Зв'язати з «${esc(title(x.path))}»">${icon('link', 16)}Зв'язати</button></div>`).join('')}</div></section>` : ''}${V.dates.get(p) ? `<span class="small t2 bar">Змінено ${ago(V.dates.get(p))}</span>` : ''}`;
}
async function settingsPage() {
  const pr = V.profile();
  const on = localStorage['arta:accent'], { owner, repo } = V.s.conf, kept = !!await Session.resume();
  return `<header class="col bar"><h1 class="display">Налаштування</h1></header>
    <section class="card paper"><div class="col"><h2 class="h3">Профіль</h2><span class="small t2">Ім'я видно лише тобі, воно зберігається в приватному репозиторії.</span></div><div class="q"><label class="label t2" for="myname">Ім'я</label><input class="input" id="myname" maxlength="40" autocomplete="off" value="${esc(S.name ?? pr.name)}"></div>
      <div class="row between" style="flex-wrap:wrap"><span class="small t2">${pr.path ? `Розділи змінюй у нотатці <a class="linkbtn" href="${noteHref(pr.path)}">${esc(title(pr.path))}</a>` : 'Розділи з\'являться, коли у сховищі буде нотатка з type: профіль'}</span>${btn('Зберегти', 'check', 'accent', 'saveme')}</div></section>
    <section class="card paper"><div class="col"><h2 class="h3">Акцентний колір</h2><span class="small t2">Для головних кнопок, посилань і позначок. Збережеться на всіх пристроях.</span></div><div class="accents" role="radiogroup" aria-label="Акцентний колір">${ACCENTS.map(([id, name, c]) => `<button type="button" class="tone" style="--c:${c}" role="radio" aria-checked="${id === on}" ${act('accent', id)}><i>${id === on ? icon('check', 16) : ''}</i>${name}</button>`).join('')}</div></section>
    <section class="card paper"><div class="col"><h2 class="h3">Ранкові питання, що чергуються</h2><span class="small t2">Одне на рядок, щодня інше. Настрій і головна справа питаються завжди.</span></div><textarea class="input" id="questions" rows="7" aria-label="Питання">${esc(V.rotate.join('\n'))}</textarea><div class="row g8" style="justify-content:flex-end">${btn('Повернути початкові', '', 'secondary', 'defaults')}${btn('Зберегти', 'check', 'secondary', 'questions')}</div></section>
    <section class="card paper"><div class="col"><h2 class="h3">Дашборд і програма</h2><span class="small t2">Склади дашборд із потрібних блоків і встанови сайт як звичайну програму з власним вікном.</span></div><div class="row g8" style="flex-wrap:wrap">${btn('Налаштувати дашборд', 'layout', 'secondary', 'arrange')}${btn('Встановити', 'download-simple', 'secondary', 'install')}</div></section>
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
  if (page === 'home') await W.load();
  if (my !== turn || !V) return;
  const html = page === 'calendar' ? calendarPage() : page === 'week' ? weekPage(arg) : page === 'lab' ? L.page() : page === 'year' ? Y.page(arg) : page === 'shelf' ? O.shelfPage() : page === 'deck' ? K.page() : page === 'kit' ? U.page() : page === 'games' ? `<header class="head"><h1 class="display">Ігри</h1></header>${G.homeCard()}${K.homeCard()}` : page === 'money' ? (await W.load(), W.page(arg)) : page === 'notes' ? notesPage(arg) : page === 's' ? sectionPage(arg) : page === 'n' ? await notePage(arg) : page === 'settings' ? await settingsPage() : homePage();
  if (my !== turn || !V) return;
  if (!S.edit && S.focus) { S.focus = null; clearInterval(ticking); }
  document.body.classList.toggle('focus', !!S.focus && page === 'n');
  $('#main').innerHTML = html; clock();
  document.title = page === 'n' ? `${title(arg)} · ArtaObsidian` : 'ArtaObsidian';
  side();
  document.querySelectorAll('textarea.input:not(.editor)').forEach(grow);
  drawMap(); pictures(document);
  if (page === 'home' || page === 'money') W.sync();
  if (page === 'home') O.sync();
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
  modal(`<label class="search" style="cursor:text">${icon('magnifying-glass', 16)}<input class="f" id="q" value="${esc(q)}" placeholder="Нотатка, слово або дія" aria-label="Пошук" autocomplete="off" style="outline:none;color:var(--t1)"><span class="key small">Esc</span></label><div class="rows" id="found"></div>`, 'find');
  runFind();
}
function runFind() {
  const q = $('#q')?.value.trim() ?? '';
  if (!$('#found')) return;
  const list = q ? V.search(q) : S.home.recent.map(f => ({ path: f.path })), words = q.split(/\s+/).filter(Boolean).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const mark = t => words.length ? t.split(new RegExp(`(${words.join('|')})`, 'gi')).map((x, i) => i % 2 ? `<mark>${esc(x)}</mark>` : esc(x)).join('') : esc(t);
  const acts = (q ? quick().filter(x => q.toLowerCase().split(/\s+/).every(w => x[1].toLowerCase().includes(w))) : []).map(([i, t, a, id]) => `<button type="button" class="item" style="width:100%" ${act(a, id)}>${icon(i)}<span class="f strong">${esc(t)}</span><span class="small t2">Дія</span></button>`).join('');
  $('#found').innerHTML = acts || list.length ? acts + list.map((r, i) => `<a class="item" href="${noteHref(r.path)}">${icon('note')}<span class="col f"><span class="row between"><span class="strong cut">${mark(title(r.path))}</span><span class="small t2 cut">${esc(folder(r.path).split('/').pop())}</span></span>${r.snippet ? `<span class="small t2 cut2">${mark(r.snippet)}</span>` : ''}</span></a>`).join('') : `<div class="empty">${q ? 'Нічого не знайдено' : 'Почни вводити назву, слово або дію'}</div>`;
  $('#found .item')?.classList.add('on');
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
  return `<div class="focusbar"><span id="wrote" class="small t2"></span><span class="f"></span><button type="button" class="btn secondary" id="clock" ${act('clock')}></button>${btn('Зберегти', 'check', 'secondary', 'keepon')}${btn('Вийти', 'x', 'secondary', 'write')}</div><div class="writer"><section class="card desk"><div class="tools" role="toolbar" aria-label="Форматування">${TOOLS.map(([k, i, t]) => `<button type="button" class="iconbtn" ${act('fmt', k)} aria-label="${t}" title="${t}"${S.look ? ' disabled' : ''}>${icon(i)}</button>`).join('')}<span class="f"></span><button type="button" class="pill" title="Лише текст і таймер на 25 хвилин" ${act('write')}>${icon('timer', 16)}Режим сценарію</button><div class="seg" role="radiogroup" aria-label="Режим">${[['', 'Писати'], ['1', 'Перегляд']].map(([k, n]) => `<button type="button" role="radio" aria-checked="${(S.look || '') === k}" ${act('look', k)}>${n}</button>`).join('')}</div></div>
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
// ---------- Режим сценарію: лише текст і таймер ----------
let ticking;
const wordsIn = t => t.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
function clock() {
  const f = S.focus, b = $('#clock'); if (!f || !b) return;
  const left = f.end ? Math.max(0, f.end - Date.now()) : f.left, s = Math.ceil(left / 1000);
  if (f.end && !left) { f.end = 0; f.left = 25 * 6e4; clearInterval(ticking); toast(`25 хвилин минуло. Написано ${plural(Math.max(0, wordsIn(S.edit.body) - f.from), 'слово', 'слова', 'слів')}. Перепочинь 5 хвилин`); return clock(); }
  b.innerHTML = `${icon(f.end ? 'pause' : 'play', 16)}<span>${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}</span>`; b.setAttribute('aria-label', f.end ? 'Пауза' : 'Запустити таймер');
  $('#wrote').textContent = `${plural(Math.max(0, wordsIn(S.edit.body) - f.from), 'нове слово', 'нові слова', 'нових слів')}, усього ${wordsIn(S.edit.body)}`;
}
function runClock() { const f = S.focus; clearInterval(ticking); if (f.end) { f.left = Math.max(0, f.end - Date.now()); f.end = 0; } else { f.end = Date.now() + f.left; ticking = setInterval(clock, 1000); } clock(); }
async function focusOn() {
  if (!S.edit) await A.edit();
  open(S.edit); S.look = ''; S.focus = { from: wordsIn(S.edit.body), left: 25 * 6e4, end: 0 };
  await show(); runClock();
  // Ставимо курсор у кінець тексту озвучення, якщо такий розділ є
  const t = $('#editor'), at = /^## Текст озвучення[^\n]*\n/m.exec(t.value);
  let end = t.value.length; if (at) { const from = at.index + at[0].length, next = t.value.slice(from).search(/^## /m); end = next < 0 ? end : from + next; while (end > from && /\s/.test(t.value[end - 1])) end--; }
  t.focus(); t.setSelectionRange(end, end);
  const lines = t.value.slice(0, end).length / Math.max(1, t.value.length); scrollTo(0, Math.max(0, t.offsetTop + t.offsetHeight * lines - innerHeight / 2));
}
async function focusOff() { S.focus = null; clearInterval(ticking); await show(); $('#editor')?.focus({ preventScroll: true }); }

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
  const text = e.text;
  try { const n = await V.save(e.path, text, e.sha); if (S.focus && S.edit === e) { e.sha = n.sha; if (e.text === text) { clearTimeout(draftTimer); await V.s.draftDel(e.path); } else await keepDraft(); return toast('Збережено'); } clearTimeout(draftTimer); S.edit = null; await V.s.draftDel(e.path); toast('Збережено'); await show(); }
  catch (err) {
    if (err.code !== 409) return toast(err.message, true);
    modal(`<h2 class="h2">Нотатка змінилася в іншому місці</h2><p class="t2">Поки ти редагуєш, її змінено в Obsidian або на іншому пристрої. Щоб нічого не загубити, збережи свій варіант окремою нотаткою поруч.</p><div class="row g8" style="justify-content:flex-end">${btn('Назад до тексту', '', 'secondary', 'close')}${btn('Зберегти копію', 'file-plus', 'accent', 'copy')}</div>`);
  }
}
// ---------- Розбита справа: крок пам'ятає, до чого він ----------
const goalOf = t => /\(крок до «(.+)»\)\s*$/.exec(t)?.[1] || t;
function rawTask(path, line) { const text = V.files.get(path)?.text || '', t = tasks(text).find(t => t.line === line); if (!t) throw new Error('Нотатка щойно змінилася. Спробуй ще раз.'); return { ...t, raw: text.split(/\r?\n/)[line] }; }
function nextStep(goal) { modal(`<h2 class="h2">Крок зроблено</h2><p class="t2">Що далі для «${esc(plain(goal))}»? Якщо цього досить, просто закрий вікно.</p><form data-form="next" data-goal="${esc(goal)}" class="stack"><input class="input" id="stepname" aria-label="Наступний крок" placeholder="Ще один крок на 10–15 хвилин" autocomplete="off" maxlength="160"><div class="row g8" style="justify-content:flex-end">${btn('Досить', '', 'secondary', 'close')}<button class="btn accent">${icon('plus')}Додати крок</button></div></form>`); }
const L = lab({ icon, btn, act, card, quiet, plural, money, shortDate, longDate, cap, modal, close: closeModal, toast, show, go, state: () => S, vault: () => V });
const W = wallet({ icon, btn, act, card, quiet, plural, money, shortDate, longDate, cap, modal, close: closeModal, toast, show, route, kept, keep, MONTHS, state: () => S, vault: () => V });
const Y = goals({ icon, btn, act, card, plural, money, shortDate, modal, close: closeModal, toast, show, state: () => S, vault: () => V });
const K = deck({ icon, btn, act, card, quiet, plural, toast, show, vault: () => V });
const G = games({ icon, btn, act, card, modal, close: closeModal, show, vault: () => V });
const U = kit({ icon, btn, act, card, quiet, modal, close: closeModal, toast, show, vault: () => V });
const O = life({ icon, btn, act, card, quiet, plural, modal, close: closeModal, toast, show, route, state: () => S, vault: () => V });
let install = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
const A = {
  arrange: async () => { S.arrange = true; if (route().page !== 'home') { location.hash = '#/'; return; } await show(); scrollTo(0, 0); }, arranged: async () => { S.arrange = false; await show(); }, blockreset: async () => { await V.saveSettings({ home: null }); await show(); },
  blockmove: async v => { const [id, how] = JSON.parse(v), l = structuredClone(S.lay), k = Object.keys(l).find(k => l[k].includes(id)), i = l[k].indexOf(id); l[k].splice(i, 1); if (how === 'up') l[k].splice(i - 1, 0, id); else if (how === 'down') l[k].splice(i + 1, 0, id); else l[how === 'off' ? 'off' : how === 'side' ? (k === 'm' ? 's' : 'm') : 'm'].push(id); await keepLay(l); $(`[data-id="${CSS.escape(v)}"]:not(:disabled)`)?.focus(); },
  install: async () => { if (!install) return modal(`<h2 class="h2">Встановити як програму</h2><ul class="steps"><li>Chrome або Edge на комп'ютері: значок встановлення праворуч в адресному рядку.</li><li>Android: меню ⋮, потім «Додати на головний екран».</li><li>iPhone: «Поділитися», потім «На початковий екран».</li></ul><div class="row g8" style="justify-content:flex-end">${btn('Зрозуміло', '', 'accent', 'close')}</div>`); install.prompt(); await install.userChoice; install = null; },
  ...L.actions, ...W.actions, ...Y.actions, ...O.actions, ...K.actions, ...G.actions, ...U.actions,
  dice: dir => { const all = [...atlas().notes.keys()].filter(p => (!dir || p.startsWith(dir + '/')) && plain(V.files.get(p).text).length > 40), l = all.filter(p => p !== S.diced); if (!all.length) return toast('Тут ще немає нотаток'); const p = (l.length ? l : all)[Math.floor(Math.random() * (l.length || all.length))]; S.diced = p; go(noteHref(p)); },
  more: (_, el) => { if (closeDrop()) return; el.setAttribute('aria-expanded', 'true'); el.insertAdjacentHTML('afterend', `<div class="drop" role="menu">${quick().map(([i, t, a, id]) => `<button type="button" role="menuitem" class="item" ${act(a, id)}>${icon(i)}<span>${esc(t)}</span></button>`).join('')}</div>`); $('.drop button').focus(); },
  quick: openQuick, panel: () => { const on = !document.body.classList.contains('slim'); slim(on); keep('slim', on); if ($('#map')) drawMap(); $(on ? '.unfold' : '.pane-head [data-act=panel]')?.focus(); },
  other: async () => { S.pick = (S.pick || 0) + 1; await show(); $('[data-act=other]')?.focus(); },
  early: async () => { S.eve = { early: true }; await show(); $('.live .btn, .live .mood')?.focus(); },
  later: async t => { S.eve.later.push(t); await show(); $('.live .btn, .live .mood')?.focus(); },
  evemood: async n => { S.eve.mood = +n; await show(); await new Promise(r => setTimeout(r, 350)); await A.evenext(2); },
  evenext: async n => { S.eve.step = +n; await show(); $('.live input, .live textarea')?.focus(); },
  openmail: async () => { S.letter = true; await show(); $('[data-act=readmail]')?.focus(); }, readmail: async () => { S.letter = false; keep('letter', S.home.today); await show(); },
  idea: async dir => { S.idea = (S.idea || 0) + 1; await show(); $('[data-act=idea]')?.focus(); },
  write: () => S.focus ? focusOff() : focusOn(), clock: () => { runClock(); $('#editor')?.focus({ preventScroll: true }); }, keepon: saveNote,
  pin: async p => { const l = pins(), on = l.includes(p); await V.saveSettings({ pins: on ? l.filter(x => x !== p) : [...l, p] }); toast(on ? 'Відкріплено' : 'Закріплено в панелі'); await show(); $('[data-act=pin]')?.focus(); },
  link: async id => { const [p, to] = JSON.parse(id); await V.linkTo(p, to); toast(`Зв'язано з «${title(to)}»`); await show(); },
  step: id => { const [path, line] = JSON.parse(id), t = rawTask(path, line); modal(`<h2 class="h2">Який перший крок?</h2><p class="t2">«${esc(plain(goalOf(t.text)))}» велика, тому й відкладається. Напиши щось на 10–15 хвилин, решту поки не чіпай.</p><form data-form="step" data-id="${esc(id)}" class="stack"><input class="input" id="stepname" aria-label="Перший крок" placeholder="Наприклад: накидати 5 речень для першої сцени" autocomplete="off" maxlength="160"><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon('check')}Замінити на крок</button></div></form>`); },
  letgo: async id => { const [path, line] = JSON.parse(id), t = rawTask(path, line); await V.dropTask(path, line, t.raw); toast(`Відпущено: «${plain(t.text).slice(0, 60)}». Більше не переноситиметься`); await show(); },
  weeksave: async from => { const n = await V.saveWeek(from, { ...S.w, goals: S.w.goals.map(g => g.trim()).filter(Boolean) }); S.w = null; toast('Підсумок тижня записано'); await show(); return n; },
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
  open: p => go(noteHref(p)), week: () => go('#/week'), training: openTraining,
  hex: async h => { try { await navigator.clipboard.writeText(h); toast(`${h.toUpperCase()} скопійовано`); } catch { toast(h.toUpperCase()); } },
  script: async id => { const [dir, path] = JSON.parse(id), p = await V.startEpisode(dir, '', { path }); toast('Сценарій створено: питання й кістяк уже там'); go(noteHref(p)); },
  episode: dir => { modal(`<h2 class="h2">Новий випуск</h2><form data-form="episode" data-dir="${esc(dir)}" class="stack"><div class="q"><label class="label t2" for="ename">Питання або робоча назва</label><input class="input" id="ename" autocomplete="off" maxlength="120"></div><span class="small err" id="eerr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon('plus')}Створити</button></div></form>`); $('#ename').focus(); },
  'episode-from': async id => { const [dir, path, line, text] = JSON.parse(id), p = await V.startEpisode(dir, text); await V.linkIdea(path, line, text, p); toast('Випуск створено, у банку лишилося посилання'); go(noteHref(p)); },
  thought: async () => { if (!S.thought.trim()) return toast('Напиши хоч слово', true); await (S.kind === 'done' ? V.addDone(S.thought) : V.addThought(S.thought)); S.thought = ''; toast('Додано в нотатку дня'); await show(); },
  daily: async () => { await V.createDaily(); await show(); },
  toggle: async id => { const [path, line] = JSON.parse(id); const t = rawTask(path, line); await V.toggle(path, line, t.raw); await show(); if (!t.done && goalOf(t.text) !== t.text) nextStep(goalOf(t.text)); },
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
  if (el?.dataset.act !== 'more') closeDrop();
  if (!el) { if (e.target.closest('#layer a.item')) closeModal(); return; }
  if (el.tagName === 'A') e.preventDefault();
  run(() => A[el.dataset.act](el.dataset.id, el), el);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.kitForm) return run(() => U.forms[f.dataset.kitForm](f), f);
  if (f.dataset.deck) return run(() => K.forms[f.dataset.deck](f), f);
  if (f.dataset.life) return run(() => O.forms[f.dataset.life](f), f);
  if (f.dataset.year) return run(() => Y.forms[f.dataset.year](f), f);
  if (f.dataset.money) return run(() => W.forms[f.dataset.money](f), f);
  if (f.dataset.lab) return run(() => L.forms[f.dataset.lab](f), f);
  if (f.dataset.form === 'shift') return run(saveShift, f);
  if (f.dataset.form === 'training') return run(() => saveTraining(f), f);
  if (f.dataset.form === 'prop') { if (addKey($('#newkey').value)) redraw(`#p-${S.edit.items.length - 1}`); return; }
  if (f.dataset.form === 'eve') return run(async () => {
    if (S.eve.step < 4) return A.evenext(S.eve.step + 1);
    await V.saveEvening(S.eve.key, S.eve); toast('День закрито. На добраніч'); await show();
  }, f);
  if (f.dataset.form === 'step' || f.dataset.form === 'next') return run(async () => {
    const s = $('#stepname').value.trim(); if (!s) return $('#stepname').focus();
    if (f.dataset.form === 'next') { await V.addTask(`${s} (крок до «${f.dataset.goal}»)`, ''); closeModal(); toast('Наступний крок додано на сьогодні'); return show(); }
    const [path, line] = JSON.parse(f.dataset.id), t = rawTask(path, line);
    await V.dropTask(path, line, t.raw, `${s} (крок до «${goalOf(t.text)}»)${t.due ? ` 📅 ${t.due}` : ''}`); closeModal(); toast('Тепер це малий крок'); await show();
  }, f);
  if (f.dataset.form === 'quick') return run(async () => {
    const t = $('#qtext').value.trim(), idea = f.dataset.kind === 'idea';
    if (!t) return $('#qtext').focus();
    if (idea) await V.addIdea(V.studio(sections().find(x => kindOf(x.icon) === 'channel').dir).bank.path, t); else await V.addTask(t, '');
    closeModal(); toast(idea ? 'Ідею додано в банк' : 'Справу додано на сьогодні'); await show();
  }, f);
  if (f.dataset.form === 'idea') return run(async () => { const t = $('#newidea').value; if (t.trim()) { await V.addIdea(f.dataset.path, t); await show(); toast('Ідею додано'); } $('#newidea')?.focus(); }, f);
  if (f.dataset.form === 'episode') return run(async () => { const t = $('#ename').value.trim(); if (!t) { $('#eerr').textContent = 'Напиши питання або назву'; return; } try { const p = await V.startEpisode(f.dataset.dir, t); closeModal(); go(noteHref(p)); } catch (e) { $('#eerr').textContent = e.message; } }, f);
  if (f.dataset.form !== 'task') return submit(f);
  run(async () => { const t = $('#newtask').value; if (!t.trim()) return $('#newtask').focus(); await V.addTask(t, $('#newdue').value); S.newtask = S.due = ''; await show(); $('#newtask')?.focus(); }, f);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.m) S.m[t.dataset.m] = t.value;
  if (t.id === 'thought') S.thought = t.value;
  L.input(t); Y.input(t); U.input(t);
  if (t.dataset.eve) S.eve[t.dataset.eve] = t.value;
  if (t.dataset.w) S.w[t.dataset.w] = t.value;
  if (t.dataset.goal && t.tagName === 'INPUT') S.w.goals[t.dataset.goal] = t.value;
  if (t.id === 'myname') S.name = t.value;
  if (t.dataset.s) { $('#serr').textContent = ''; totals(); }
  if (t.id === 'newtask') S.newtask = t.value;
  if (t.id === 'newdue') { S.due = t.value; t.classList.toggle('set', !!t.value); }
  if (t.id === 'editor' && S.edit) { S.edit.body = t.value; changed(); hints(); clock(); $('#words').textContent = plural(t.value.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length, 'слово', 'слова', 'слів'); }
  if (t.dataset.prop && S.edit) { setProp(S.edit.items[t.dataset.prop], t.value); changed(); if (t.tagName === 'SELECT') redraw(`#${t.id}`); }
  if (t.id === 'newkey') $('#perr').textContent = '';
  if (t.id === 'covertext') document.querySelectorAll('[data-cover]').forEach(e => { e.dataset.was ??= e.textContent; e.textContent = t.value || e.dataset.was; });
  if (t.id === 'q') { clearTimeout(findTimer); findTimer = setTimeout(runFind, 100); }
  if (t.matches('textarea.input:not(.editor)')) grow(t);
});
document.addEventListener('change', e => { if (e.target.id === 'm-acc') return run(() => W.pickAccount(e.target.value), e.target); const p = e.target.dataset?.stage; if (p) run(async () => { await V.setStatus(p, e.target.value); toast('Етап змінено'); await show(); }, e.target); });
document.addEventListener('toggle', e => { const g = e.target.dataset?.group; if (g) keep('closed', [...(kept('closed') || []).filter(x => x !== g), ...(e.target.open ? [] : [g])]); const d = e.target.dataset?.dir; if (d !== undefined) S.open[e.target.open ? 'add' : 'delete'](d); }, true);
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
  if ($('.drop') && ['Escape', 'ArrowDown', 'ArrowUp', 'Tab'].includes(e.key)) {
    if (e.key[0] !== 'A') { if (e.key === 'Escape') e.preventDefault(); closeDrop(e.key === 'Escape'); return; }
    e.preventDefault();
    const all = [...document.querySelectorAll('.drop button')], i = all.indexOf(document.activeElement);
    return all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus();
  }
  if (V && mod && e.code === 'Backslash') { e.preventDefault(); A.panel(); }
  else if (V && mod && e.code === 'KeyK') { e.preventDefault(); openFind(); }
  else if (V && mod && e.code === 'KeyS') { e.preventDefault(); if (S.edit && $('#editor')) run(saveNote, $('#editor')); }
  else if (mod && e.key === 'Enter') { if (e.target.id === 'thought') $('[data-act=thought]').click(); else if (e.target.dataset?.m) $('[data-act=morning]').click(); else if (e.target.dataset?.eve) e.target.form.requestSubmit(); }
  else if (e.key === 'Escape' && $('#layer').innerHTML) closeModal();
  else if (e.key === 'Escape' && S.focus) run(focusOff, $('#clock'));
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
  if (V && ['home', 'money'].includes(route().page)) W.sync();
  if (V && route().page === 'home') O.sync();
}
setInterval(refresh, 60000);
addEventListener('focus', refresh);

(async () => { try { const s = await Session.resume(); if (s) await enter(s); else await door(); } catch (e) { await door('', e.message).catch(() => { $('#main').textContent = e.message; }); } })();

// Перетягування блоків мишкою
let dragged = null;
document.addEventListener('dragstart', e => { const b = e.target.closest?.('.blk'); if (!b) return; dragged = b; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', b.dataset.blk); requestAnimationFrame(() => b.classList.add('gone')); });
document.addEventListener('dragover', e => { const c = dragged && e.target.closest?.('[data-col]'); if (!c) return; e.preventDefault(); const next = [...c.querySelectorAll('.blk')].find(b => b !== dragged && e.clientY < b.getBoundingClientRect().top + b.offsetHeight / 2); c.insertBefore(dragged, next || null); });
document.addEventListener('drop', e => { if (dragged) e.preventDefault(); });
document.addEventListener('dragend', () => { if (!dragged) return; dragged.classList.remove('gone'); dragged = null; const ids = k => [...document.querySelectorAll(`[data-col=${k}] .blk`)].map(b => b.dataset.blk); run(() => keepLay({ m: ids('m'), s: ids('s'), off: S.lay.off })); });
