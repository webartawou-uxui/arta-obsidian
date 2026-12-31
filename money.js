// Витрати з monobank. Токен і виписка лежать лише в цьому браузері, зашифровані паролем сайту. Запити тільки на читання
import { esc } from './md.js';
import { dayKey, plain, shift } from './util.js';

const PAST = [-1, -2, -3, -4, -5]; // скільки минулих місяців довантажуємо самі
const API = 'https://api.monobank.ua', MIN = 61e3, FRESH = 5 * 6e4;
const CATS = [
  ['food', 'Продукти', 'shopping-cart', '#b7ff5a', [5411, 5422, 5441, 5451, 5462, 5499, 5921]], ['cafe', 'Кафе й доставка', 'coffee', '#ffc247', [[5811, 5814]]],
  ['move', 'Транспорт', 'bus', '#6ea8ff', [4111, 4112, 4121, 4131, 4784, 4789, 7523]], ['car', 'Пальне й ремонт', 'car', '#ef7430', [5172, 5511, 5532, 5533, 5541, 5542, 5571, 7512, [7531, 7549]]],
  ['fun', 'Розваги й підписки', 'popcorn', '#bdb2ff', [[5815, 5818], 7829, 7832, 7841, 7922, 7929, [7991, 7996], 7999, 4899]], ['sport', 'Спорт', 'soccer-ball', '#3ddc97', [5655, 5940, 5941, 7941, 7997]],
  ['tech', 'Техніка', 'laptop', '#8cc8ff', [5045, 5065, 5722, 5732, 5734, 5735, 5946, 7372, 7379]], ['learn', 'Книги й навчання', 'student', '#ffd9a0', [5192, 5942, 5943, 5970, [8211, 8299]]],
  ['wear', 'Одяг і взуття', 't-shirt', '#ff9ecb', [5137, 5139, 5611, 5621, 5631, 5641, 5651, 5661, 5681, 5691, 5697, 5698, 5699]], ['health', "Здоров'я", 'heartbeat', '#ff5c6c', [5047, 5122, 5912, 5975, 5976, [8011, 8099]]],
  ['care', 'Догляд', 'scissors', '#e6c8ff', [5977, 7230, 7297, 7298]], ['home', 'Дім', 'house', '#c9b79c', [4900, 5200, 5211, 5231, 5251, 5261, 5712, 5713, 5714, 5718, 5719]], ['phone', "Зв'язок", 'phone', '#6fe6ec', [4812, 4814, 4816]],
  ['trip', 'Подорожі', 'airplane-tilt', '#9fb8ff', [[3000, 3999], 4411, 4511, 4722, 7011]], ['give', 'Донати', 'hand-heart', '#ffb08a', [8398, 8641]], ['shop', 'Покупки', 'bag', '#d0d0d0', [5262, [5300, 5399], 5310, 5945, 5947, 5964, 5969, 5992, 5995, 5999]],
  ['send', 'Перекази людям', 'swap', '#a2a2a2', [4829, [6010, 6012], [6536, 6538]]], ['other', 'Інше', 'dots-three-circle', '#757575', []],
];
const NAME = Object.fromEntries(CATS.map(c => [c[0], c]));
const byMcc = m => CATS.find(c => c[4].some(x => Array.isArray(x) ? m >= x[0] && m <= x[1] : x === m))?.[0] || 'other';
const OWN = /^(на|з|із|зі)\s+(банк[уи]\b|банк[уи]\s|(чорн|біл|платинов|залізн)\S*\s*(картк|$))/iu, BACK = /^(скасування|повернення)/iu;
const TYPES = { black: 'Чорна картка', white: 'Біла картка', platinum: 'Платинова картка', iron: 'Залізна картка', yellow: 'Дитяча картка', fop: 'Рахунок ФОП', eAid: 'єПідтримка', madeInUkraine: 'Національний кешбек' };

export function money(c) {
  const { icon, btn, act, card, quiet, plural, money: uah, shortDate, longDate, cap, modal, close, toast, show, route, kept, keep, state: S, vault, MONTHS } = c;
  const V = () => vault(), $ = s => document.querySelector(s), today = () => dayKey(new Date()), nowMonth = () => today().slice(0, 7);
  let M = null, of = null, busy = false, timer = 0;   // M: розшифровані дані, of: чия це сесія
  const sum = n => kept('hide') ? '•••• ₴' : uah(n);
  const iconBtn = (i, label, a, id) => `<button type="button" class="iconbtn" aria-label="${label}" title="${label}" ${act(a, id)}>${icon(i, 18)}</button>`;
  const near = (m, n) => { const [y, k] = m.split('-').map(Number), d = new Date(y, k - 1 + n, 1); return dayKey(d).slice(0, 7); };
  const conf = () => V().settings.money || {};

  async function load() { const s = V().s; if (of === s) return M; const m = await s.cacheGet('mono'); if (V()?.s !== s) return null; of = s; M = m || null; clearTimeout(timer); return M; }
  const store = async (s = of) => { if (M) await s.cachePut('mono', M); };
  const stamp = k => (kept('mono') || {})[k] || 0, mark = k => keep('mono', { ...kept('mono'), [k]: Date.now() });

  async function call(path, token) {
    let r;
    try { r = await fetch(API + path, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'X-Token': token } }); }
    catch { throw new Error(navigator.onLine ? 'monobank не прийняв запит. Перевір токен або зачекай хвилину: банк відповідає не частіше' : 'Немає інтернету'); }
    if (r.ok) return r.json();
    if (r.status === 429) throw Object.assign(new Error('monobank просить зачекати хвилину'), { wait: true });
    if (r.status === 401 || r.status === 403) throw Object.assign(new Error('monobank не приймає токен. Створи новий і підключи ще раз'), { dead: true });
    throw new Error(`monobank відповів помилкою ${r.status}`);
  }
  async function info(token) {
    mark('i'); const x = await call('/personal/client-info', token);
    return { accounts: (x.accounts || []).filter(a => a.currencyCode === 980).map(a => ({ id: a.id, type: a.type, pan: a.maskedPan?.[0]?.slice(-4) || '', balance: (a.balance - (a.creditLimit || 0)) / 100 })), jars: (x.jars || []).filter(j => j.currencyCode === 980).map(j => ({ title: j.title, balance: j.balance / 100, goal: (j.goal || 0) / 100 })) };
  }
  // Одна виписка на хвилину: спершу поточний місяць, потім той, що відкрито, потім минулий для порівняння
  function next() {
    if (!M) return null;
    const cur = nowMonth(), age = m => Date.now() - (M.months[m]?.at || 0), part = Object.keys(M.months).find(m => M.months[m].more);
    if (part) return part;
    if (age(cur) > FRESH) return cur;
    const open = route().page === 'money' && /^\d{4}-\d\d$/.test(route().arg) ? route().arg : '';
    // Закритий місяць перечитуємо, якщо його взято до кінця місяця плюс 3 дні: операції ще могли дійти
    const stale = m => { const [y, k] = m.split('-').map(Number); return m < cur && !(M.months[m]?.at > Math.min(Date.now() - 864e5, +new Date(y, k, 4))); };
    return [open, ...PAST.map(n => near(cur, n))].find(m => m && stale(m)) || null;
  }
  async function sync() {
    if (!V() || busy || document.hidden) return;
    await load(); if (!M || M.dead || !navigator.onLine) return;
    const m = next(); clearTimeout(timer); if (!m) return;
    const wait = stamp('s') + MIN - Date.now();
    if (wait > 0) { timer = setTimeout(sync, wait + 200); return; }
    busy = true; const mine = M, s = of;
    try {
      const [y, k] = m.split('-').map(Number), start = Math.floor(+new Date(y, k - 1, 1) / 1000), end = Math.min(Math.floor(Date.now() / 1000), Math.floor(+new Date(y, k, 1) / 1000) - 1), was = mine.months[m], to = was?.more || end;
      if (Date.now() - stamp('i') > Math.max(MIN, FRESH)) { try { Object.assign(mine, await info(mine.token)); } catch (e) { if (e.dead) throw e; } }
      mark('s'); const l = await call(`/personal/statement/${encodeURIComponent(mine.account)}/${start}/${to}`, mine.token), got = l.map(x => ({ id: x.id, t: x.time, d: (x.description || '').replace(/\s+/g, ' ').trim(), m: x.mcc, a: x.amount / 100 }));
      const all = new Map([...(was?.more ? was.items : []), ...got].map(x => [x.id, x]));
      mine.months[m] = { items: [...all.values()].sort((a, b) => b.t - a.t), at: Date.now(), more: l.length >= 500 ? Math.min(l[l.length - 1].time, to - 1) : 0 };
      for (const old of Object.keys(mine.months).sort().slice(0, -13)) delete mine.months[old];
      mine.error = '';
    } catch (e) { mine.error = e.message; if (e.dead) mine.dead = true; }
    busy = false;
    if (of !== s || M !== mine) return;
    await store(s);
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if (V()?.s === s && ['home', 'money'].includes(route().page) && !$('#layer').innerHTML && !typing) await show();
    if (!mine.error && next()) timer = setTimeout(sync, MIN);
  }

  // ---------- Рахунок ----------
  const catOf = x => conf().rules?.[x.d] || (OWN.test(x.d) ? 'own' : byMcc(x.m));
  function month(m) {
    const items = (M.months[m]?.items || []).map(x => ({ ...x, key: dayKey(new Date(x.t * 1000)), cat: catOf(x) })), out = items.filter(x => x.cat !== 'own' && (x.a < 0 || BACK.test(x.d))), by = new Map(), days = {};
    for (const x of out) { by.set(x.cat, (by.get(x.cat) || 0) - x.a); days[x.key] = (days[x.key] || 0) - x.a; }
    return { items, spent: out.reduce((n, x) => n - x.a, 0), got: items.filter(x => x.a > 0 && x.cat !== 'own' && !BACK.test(x.d)).reduce((n, x) => n + x.a, 0), cats: [...by].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), days, loaded: !!M.months[m]?.at };
  }
  // Скільки можна витратити сьогодні, щоб вкластися в ліміт: решту на початок дня ділимо на дні, що лишилися
  function allowance(x) {
    const limit = +conf().limit; if (!(limit > 0)) return null;
    const t = today(), [y, k, d] = t.split('-').map(Number), left = new Date(y, k, 0).getDate() - d + 1, spentToday = x.days[t] || 0, rest = limit - x.spent;
    return { limit, rest, left, today: Math.max(0, (rest + spentToday) / left - spentToday), pct: Math.min(100, Math.max(0, x.spent / limit * 100)) };
  }
  const state = () => M?.dead ? `<span class="small err">${esc(M.error)}</span>` : M?.error ? `<span class="small warn">${esc(M.error)}</span>` : '';

  const connectCard = () => card('bank', "Під'єднай monobank", `<ol class="steps"><li>Відкрий <a class="linkbtn" href="https://api.monobank.ua/" target="_blank" rel="noreferrer noopener">api.monobank.ua</a> і відскануй QR-код телефоном.</li><li>У застосунку підтвердь доступ і скопіюй токен зі сторінки. Платежі для нього не вмикай.</li><li>Встав токен сюди.</li></ol><form data-money="connect" class="stack g8"><input class="input" type="password" id="m-token" aria-label="Токен monobank" placeholder="Токен" autocomplete="off" spellcheck="false"><span class="small err" id="merr" role="alert"></span><div class="row between wrap"><span class="small t2 f">Токен і виписка зашифровані твоїм паролем і лежать лише в цьому браузері</span><button class="btn accent">${icon('check')}Під'єднати</button></div></form>`);

  function homeCard() {
    if (!V()) return ''; if (of !== V().s) return '';
    if (!M) return card('wallet', 'Гроші', `<span class="t2">Під'єднай monobank, і тут буде видно, скільки сьогодні витрачено.</span><div class="row"><a class="btn secondary" href="#/money">Під'єднати</a></div>`);
    const x = month(nowMonth()), a = allowance(x);
    return card('wallet', 'Витрати сьогодні', x.loaded ? `<div class="row between"><div class="col" style="gap:0"><span class="big">${sum(x.days[today()] || 0)}</span><span class="small t2">За місяць ${sum(x.spent)}</span></div>${a ? `<div class="col" style="gap:0;text-align:right"><span class="big ${a.rest < 0 ? 'late' : 'lime'}">${sum(a.rest < 0 ? -a.rest : a.today)}</span><span class="small t2">${a.rest < 0 ? 'понад ліміт' : 'ще можна сьогодні'}</span></div>` : ''}</div>${state()}` : M.error ? state() : quiet('Отримую виписку'), `${iconBtn(kept('hide') ? 'eye-slash' : 'eye', kept('hide') ? 'Показати суми' : 'Сховати суми', 'mhide')}<a class="iconbtn" href="#/money" aria-label="Усі витрати" title="Усі витрати">${icon('caret-right', 18)}</a>`);
  }

  function page(arg) {
    const cur = nowMonth(), m = /^\d{4}-(0[1-9]|1[0-2])$/.test(arg) && arg <= cur ? arg : cur, [y, k] = m.split('-').map(Number);
    const head = right => `<header class="row between g24 head"><div class="col f"><h1 class="display">Гроші</h1><span class="t2">${MONTHS[k - 1]} ${y}</span></div>${right}</header>`;
    if (!M) return `${head('')}<div class="paper">${connectCard()}</div>`;
    const x = month(m), prev = month(near(m, -1)), t = today(), n = new Date(y, k, 0).getDate(), past = m === cur ? +t.slice(8) : n, keys = Array.from({ length: n }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`), top = Math.max(1, ...keys.map(d => x.days[d] || 0)), a = m === cur ? allowance(x) : null, limit = +conf().limit || 0;
    // Порівнюємо однакові відрізки: перші N днів цього й минулого місяця
    const same = Object.entries(prev.days).reduce((s, [d, v]) => s + (+d.slice(8) <= past ? v : 0), 0), diff = x.spent - same, first = cur === m && prev.loaded || m !== cur && prev.loaded;
    const at = M.months[m]?.at, nav = `<div class="row g8">${iconBtn(kept('hide') ? 'eye-slash' : 'eye', kept('hide') ? 'Показати суми' : 'Сховати суми', 'mhide')}<a class="btn secondary" aria-label="Попередній місяць" href="#/money/${near(m, -1)}">${icon('caret-left')}</a>${m < cur ? `<a class="btn secondary" aria-label="Наступний місяць" href="#/money/${near(m, 1)}">${icon('caret-right')}</a>` : ''}</div>`;
    if (!x.loaded) return `${head(nav)}<section class="card empty">${icon('bank', 28)}<span>${M.error ? esc(M.error) : 'Отримую виписку. monobank віддає один місяць на хвилину, сторінка оновиться сама'}</span>${M.dead || M.error ? btn(M.dead ? 'Підключити заново' : 'Спробувати ще раз', '', 'secondary', M.dead ? 'mdrop' : 'msync') : ''}</section>`;
    const day = S().mday && S().mday.startsWith(m) ? S().mday : '', cat = S().mcat || '', list = x.items.filter(i => (!day || i.key === day) && (!cat || i.cat === cat && (i.a < 0 || BACK.test(i.d)))), many = S().mall ? 1e4 : 30, shown = list.slice(0, many);
    const hero = `<section class="card"><div class="row between wrap"><div class="col" style="gap:0"><span class="small t2">Витрачено</span><span class="sumbig">${sum(x.spent)}</span><span class="small t2">${first && same ? `На ${sum(Math.abs(diff))} ${diff > 0 ? 'більше' : 'менше'}, ніж за ${m === cur ? 'ті самі дні минулого місяця' : 'попередній місяць'}` : `У середньому ${sum(x.spent / past)} на день`}</span></div><div class="col mright" style="gap:0"><span class="small t2">${day ? cap(longDate(day)) : m === cur ? 'Сьогодні' : 'Надходження'}</span><span class="big">${sum(day ? x.days[day] || 0 : m === cur ? x.days[t] || 0 : x.got)}</span></div></div>
      <div class="mbars">${keys.map(d => `<button type="button" class="${d === day ? 'on' : d === t ? 'now' : ''}" ${d > t ? 'disabled' : ''} ${act('mday', d)} aria-pressed="${d === day}" aria-label="${esc(longDate(d))}: ${sum(x.days[d] || 0)}" title="${shortDate(d)}: ${sum(x.days[d] || 0)}"><i style="height:${Math.max(2, Math.max(0, x.days[d] || 0) / top * 100)}%"></i></button>`).join('')}</div><div class="row between small t2"><span>1</span><span>${n}</span></div></section>`;
    const six = [...PAST].reverse().map(i => near(cur, i)).concat(cur).map(id => ({ id, ...month(id) })), high = Math.max(1, ...six.map(z => z.spent)), wait = six.filter(z => !z.loaded).length;
    const months = card('calendar-blank', 'За місяцями', `<div class="sixm">${six.map(z => `<a href="#/money/${z.id}" class="${z.id === m ? 'on' : ''}"${z.id === m ? ' aria-current="page"' : ''}><span class="small strong">${z.loaded ? sum(z.spent) : '…'}</span><span class="col6"><i style="height:${z.loaded ? Math.max(2, Math.max(0, z.spent) / high * 100) : 2}%"></i></span><span class="small t2">${MONTHS[+z.id.slice(5) - 1].slice(0, 3).toLowerCase()}</span></a>`).join('')}</div>${wait && !M.error ? `<span class="small t2">Довантажую ще ${plural(wait, 'місяць', 'місяці', 'місяців')}, по одному на хвилину</span>` : ''}`);
    const last = near(cur, -1), empty = m === cur && !x.items.length ? `<section class="card"><div class="row between wrap"><span>Місяць щойно почався, витрат ще немає.</span><a class="btn secondary" href="#/money/${last}">Відкрити ${MONTHS[+last.slice(5) - 1].toLowerCase()}</a></div></section>` : '';
    const lim = card('target', 'Ліміт на місяць', a ? `<div class="col" style="gap:0"><span class="big ${a.rest < 0 ? 'late' : 'lime'}">${sum(a.rest < 0 ? -a.rest : a.today)}</span><span class="small t2">${a.rest < 0 ? 'понад ліміт цього місяця' : 'ще можна витратити сьогодні'}</span></div><div class="gbar"><i style="width:${a.pct}%${a.rest < 0 ? ';background:var(--err)' : ''}"></i></div><span class="small t2">${a.rest < 0 ? `Ліміт ${sum(a.limit)}` : `Лишилося ${sum(a.rest)} на ${plural(a.left, 'день', 'дні', 'днів')}`}</span>` : limit ? `<span class="t2">${x.spent <= limit ? `Вклалися, ще й лишилося ${sum(limit - x.spent)}` : `Вийшло на ${sum(x.spent - limit)} більше`}</span>` : `<span class="t2">Постав ліміт, і сайт щодня казатиме, скільки ще можна витратити.</span><div class="row">${btn('Поставити', 'plus', 'secondary', 'mlimit')}</div>`, limit ? iconBtn('pencil-simple', 'Змінити ліміт', 'mlimit') : '');
    const cats = card('squares-four', 'На що йдуть гроші', x.cats.length ? `<div class="mcats">${x.cats.map(([id, v]) => { const [, name, i, col] = NAME[id] || NAME.other; return `<button type="button" class="mcat${cat === id ? ' on' : ''}" style="--c:${col}" aria-pressed="${cat === id}" ${act('mcat', id)}>${icon(i, 18)}<span class="f"><span class="row between"><span class="strong cut">${name}</span><span>${sum(v)}</span></span><span class="track"><i style="width:${v / x.cats[0][1] * 100}%"></i></span></span></button>`; }).join('')}</div>` : quiet('Цього місяця ще нічого не витрачено'));
    let was = '';
    const rows = shown.map(i => { const [, name, ic, col] = i.cat === 'own' ? ['', 'Між своїми', 'swap', '#757575'] : NAME[i.cat] || NAME.other, h = i.key !== was ? `<h3 class="label mdate">${cap(longDate(i.key))}</h3>` : ''; was = i.key; return `${h}<button type="button" class="item mrow" title="Змінити категорію" ${act('mrow', i.id)}><span class="mico" style="color:${col}">${icon(ic, 20)}</span><span class="col f" style="gap:0"><span class="strong cut">${esc(i.d || 'Без опису')}</span><span class="small t2">${i.a > 0 && i.cat !== 'own' ? BACK.test(i.d) ? 'Повернення' : 'Надходження' : name}</span></span><span class="${i.a > 0 ? 'lime' : ''}" style="flex:none">${kept('hide') ? '••••' : `${i.a > 0 ? '+' : '−'}${uah(Math.abs(i.a))}`}</span></button>`; }).join('');
    const ops = card('clock-counter-clockwise', cat || day ? [cat && NAME[cat]?.[1], day && shortDate(day)].filter(Boolean).join(', ') : 'Операції', rows ? `<div class="rows">${rows}</div>${list.length > many ? `<div class="row">${btn(`Показати всі ${list.length}`, '', 'secondary', 'mall')}</div>` : ''}` : quiet('Операцій немає'), cat || day ? `<button type="button" class="small t2" ${act('mclear')}>Показати все</button>` : '');
    const net = V().shifts().filter(s => s.date.startsWith(m)).reduce((n, s) => n + s.net, 0), big = Math.max(1, net, x.spent), bar = (name, v, on) => `<div class="tbar${on ? ' on' : ''}"><span class="small t2">${name}</span><span class="track"><i style="width:${Math.max(0, v) / big * 100}%"></i></span><span class="small strong">${sum(v)}</span></div>`;
    const glovo = net ? card('moped', 'Glovo проти витрат', `${bar('Glovo', net, true)}${bar('Витрати', x.spent)}<span class="small t2">${net >= x.spent ? `Glovo покриває все, і лишається ${sum(net - x.spent)}` : `Glovo покриває ${Math.round(net / Math.max(1, x.spent) * 100)}% витрат`}</span>`) : '';
    const acc = M.accounts.find(z => z.id === M.account), wallet = card('credit-card', 'На рахунку', `<div class="col" style="gap:0"><span class="big">${sum(acc?.balance || 0)}</span><span class="small t2">Власні гроші, без кредитного ліміту</span></div>${M.accounts.length > 1 ? `<select class="input small" id="m-acc" aria-label="Рахунок">${M.accounts.map(z => `<option value="${esc(z.id)}"${z.id === M.account ? ' selected' : ''}>${TYPES[z.type] || 'Рахунок'}${z.pan ? ` •${esc(z.pan)}` : ''}</option>`).join('')}</select>` : ''}${M.jars.length ? `<div class="stack g8">${M.jars.map(j => `<div class="col" style="gap:6px"><span class="row between"><span class="cut">${esc(j.title)}</span><span class="small t2" style="flex:none">${sum(j.balance)}${j.goal ? ` із ${sum(j.goal)}` : ''}</span></span>${j.goal ? `<div class="gbar"><i style="width:${Math.min(100, j.balance / j.goal * 100)}%"></i></div>` : ''}</div>`).join('')}</div>` : ''}`);
    return `${head(nav)}${empty}<div class="topline">${hero}${lim}</div>${months}<div class="split"><div class="stack">${cats}${ops}</div><div class="stack">${wallet}${glovo}${card('note', 'В Obsidian', `<span class="t2">Запише підсумок місяця за категоріями окремою нотаткою, без самих операцій.</span><div class="row">${btn('Записати місяць', 'file-plus', 'secondary', 'mnote', m)}</div>`)}
      <div class="row between wrap small t2"><span>${state() || `Оновлено о ${new Date(at).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}${M.months[m].more ? ', довантажую решту' : ''}`}</span><button type="button" class="small t2" ${act('mdrop')}>Від'єднати monobank</button></div></div></div>`;
  }

  const setConf = p => V().saveSettings({ money: { ...conf(), ...p } });
  const pickCat = i => modal(`<h2 class="h2 cut">${esc(i.d)}</h2><p class="t2">Вибери категорію. Вона запам'ятається для всіх операцій із такою назвою.</p><div class="picks">${[...CATS.map(z => [z[0], z[1], z[2]]), ['own', 'Між своїми, не рахувати', 'swap']].map(([id, n, ic]) => `<button type="button" class="pill" aria-checked="${catOf(i) === id}" ${act('mset', JSON.stringify([i.d, id]))}>${icon(ic, 16)}${n}</button>`).join('')}</div><div class="row g8" style="justify-content:flex-end">${btn('Закрити', '', 'secondary', 'close')}</div>`);
  const actions = {
    mhide: async () => { keep('hide', !kept('hide')); await show(); $('[data-act=mhide]')?.focus(); },
    mday: async d => { S().mday = S().mday === d ? '' : d; await show(); }, mcat: async id => { S().mcat = S().mcat === id ? '' : id; await show(); $(`[data-act=mcat][data-id="${id}"]`)?.focus(); },
    mclear: async () => { S().mday = S().mcat = ''; await show(); }, mall: async () => { S().mall = true; await show(); },
    mrow: id => { const i = Object.values(M.months).flatMap(z => z.items).find(z => z.id === id); if (i) pickCat(i); },
    mset: async v => { const [d, cat] = JSON.parse(v); await setConf({ rules: { ...conf().rules, [d]: cat } }); close(); toast('Запам\'ятаю цю категорію'); await show(); },
    mlimit: () => { modal(`<h2 class="h2">Ліміт на місяць</h2><form data-money="limit" class="stack"><input class="input" id="m-limit" inputmode="decimal" aria-label="Ліміт, гривень" placeholder="Наприклад: 6000" autocomplete="off" value="${conf().limit || ''}"><span class="small t2">Порожнє поле прибирає ліміт</span><span class="small err" id="merr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon('check')}Зберегти</button></div></form>`); },
    msync: async () => { if (M) M.error = ''; const w = stamp('s') + MIN - Date.now(); if (w > 0) toast(`Оновлю за ${Math.ceil(w / 1000)} с, частіше monobank не дає`); await show(); },
    mdrop: () => modal(`<h2 class="h2">Від'єднати monobank?</h2><p class="t2">Токен і виписка зникнуть із цього браузера. Ліміт і категорії залишаться. Сам токен можна відкликати на api.monobank.ua.</p><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}${btn("Від'єднати", '', 'accent', 'mdropok')}</div>`),
    mdropok: async () => { clearTimeout(timer); await of.cacheDel('mono'); M = null; close(); toast('monobank від\'єднано'); await show(); },
    mnote: async m => { const x = month(m); await V().saveMoney(m, { spent: Math.round(x.spent), limit: +conf().limit || 0, rows: x.cats.map(([id, v]) => [(NAME[id] || NAME.other)[1], Math.round(v)]) }); toast('Підсумок місяця записано'); await show(); },
  };
  const forms = {
    connect: async () => {
      const t = $('#m-token').value.trim(), s = V().s; $('#merr').textContent = '';
      if (!/^[\w-]{20,}$/.test(t)) { $('#merr').textContent = 'Це не схоже на токен. Скопіюй його повністю'; return; }
      const w = stamp('i') + MIN - Date.now(); if (w > 0) { $('#merr').textContent = `Зачекай ще ${Math.ceil(w / 1000)} с: monobank відповідає раз на хвилину`; return; }
      let x; try { x = await info(t); } catch (e) { $('#merr').textContent = e.message; return; }
      if (!x.accounts.length) { $('#merr').textContent = 'Не знайшов гривневої картки'; return; }
      if (V()?.s !== s) return;
      M = { token: t, account: (x.accounts.find(a => a.type === 'black') || x.accounts[0]).id, ...x, months: {} }; of = s; await store();
      toast('monobank під\'єднано'); document.activeElement?.blur(); await show();
    },
    limit: async () => { const v = $('#m-limit').value.replace(/\s/g, '').replace(',', '.'); if (v && !(+v > 0)) { $('#merr').textContent = 'Має бути число, більше за нуль'; return; } await setConf({ limit: +v || 0 }); close(); await show(); },
  };
  const pickAccount = async id => { if (!M.accounts.some(a => a.id === id)) return; clearTimeout(timer); M = { ...M, account: id, months: {} }; await store(); document.activeElement?.blur(); await show(); };
  return { load, sync, homeCard, page, actions, forms, pickAccount, drop: () => { clearTimeout(timer); M = of = null; } };
}
