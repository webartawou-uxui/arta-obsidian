// Звички, ціль, таймер, банка вдячності та Лабораторія. Дані лежать у нотатках і .arta/settings.json
import { esc, noteHref, renderLine } from './md.js';
import { dayKey, folder, plain, shift, title } from './util.js';

const pad2 = n => String(n).padStart(2, '0');
const PRESETS = ['Випити води', 'Розтяжка', '10 хвилин сценарію', 'Без телефона перед сном'];

export function lab(c) {
  const { icon, btn, act, card, quiet, plural, money, shortDate, longDate, cap, modal, close, toast, show, go, state: S, vault } = c;
  const V = () => vault(), $ = s => document.querySelector(s), today = () => dayKey(new Date());
  const iconBtn = (i, label, a, id, extra = '') => `<button type="button" class="iconbtn" aria-label="${label}" title="${label}" ${act(a, id)} ${extra}>${icon(i, 18)}</button>`;
  const q = (id, label, input) => `<div class="q"><label class="label t2" for="${id}">${label}</label>${input}</div>`;
  const foot = (text, i = 'check') => `<span class="small err" id="lerr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon(i)}${text}</button></div>`;
  const bad = t => { $('#lerr').textContent = t; };
  const num = s => { const t = String(s).replace(/\s/g, '').replace(',', '.'); return t === '' ? 0 : /^\d+(\.\d+)?$/.test(t) ? +t : NaN; };

  // ---------- Звички ----------
  const habits = () => (Array.isArray(V().settings.habits) ? V().settings.habits : []).slice(0, 5);
  function habitsCard() {
    const l = habits(), t = today(), week = Array.from({ length: 7 }, (_, i) => shift(t, i - 6)), on = week.map(k => V().habitsOn(k));
    if (!l.length) return card('check-circle', 'Звички', `<p class="t2">Вибери одну-три дрібниці, які хочеться робити щодня.</p><div class="picks">${PRESETS.map(p => `<button type="button" class="pill add" ${act('habitadd', p)}>${icon('plus', 16)}${p}</button>`).join('')}</div>`, iconBtn('pencil-simple', 'Написати свої', 'habitedit'));
    return card('check-circle', 'Звички', `<div class="habits">${l.map(h => { const n = on.filter(x => x.includes(h)).length, done = on[6].includes(h);
      return `<div class="habit"><button type="button" class="hcheck${done ? ' on' : ''}" role="checkbox" aria-checked="${done}" aria-label="${esc(h)}" ${act('habit', JSON.stringify([t, h]))}>${icon('check', 18)}</button><span class="col f" style="gap:0"><span class="strong cut">${esc(h)}</span><span class="small t2">${n ? `${n} із 7 днів` : 'Ще не починали'}</span></span><span class="hweek">${week.slice(0, 6).map((k, i) => `<button type="button" class="${on[i].includes(h) ? 'on' : ''}" title="${esc(longDate(k))}" aria-label="${esc(longDate(k))}" aria-pressed="${on[i].includes(h)}" ${V().files.has(V().dailyPath(k)) ? '' : 'disabled'} ${act('habit', JSON.stringify([k, h]))}></button>`).join('')}<i class="${done ? 'on' : ''}"></i></span></div>`; }).join('')}</div>`, iconBtn('pencil-simple', 'Змінити звички', 'habitedit'));
  }

  // ---------- Ціль для грошей ----------
  const earned = from => V().shifts().filter(s => s.date >= from).reduce((n, s) => n + s.net, 0);
  function goal() {
    const g = V().settings.goal; if (!g?.name || !(g.amount > 0)) return null;
    const share = (g.share ?? 100) / 100, saved = Math.max(0, g.start + (earned(g.from) - g.base) * share), last = V().shifts().filter(s => s.net > 0).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10), avg = last.length ? last.reduce((n, s) => n + s.net, 0) / last.length * share : 0, left = Math.max(0, g.amount - saved);
    return { ...g, saved, left, pct: Math.min(100, Math.floor(saved / g.amount * 100)), shifts: avg ? Math.ceil(left / avg) : 0 };
  }
  function goalPart() {
    const g = goal();
    if (!g) return `<div class="goal"><button type="button" class="pill add" ${act('goaledit')}>${icon('piggy-bank', 16)}На що збираєш?</button></div>`;
    return `<div class="goal"><div class="row">${icon(g.left ? 'piggy-bank' : 'check-circle!')}<span class="strong f cut">${esc(g.name)}</span><span class="small t2">${g.pct}%</span>${iconBtn('pencil-simple', 'Змінити ціль', 'goaledit')}</div><div class="gbar" role="progressbar" aria-valuenow="${g.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(g.name)}"><i style="width:${g.pct}%"></i></div><span class="small t2">${g.left ? `${money(g.saved)} із ${money(g.amount)}${g.shifts ? `. Ще приблизно ${plural(g.shifts, 'зміна', 'зміни', 'змін')}` : ''}` : `Зібрано ${money(g.amount)}. Можна брати!`}</span></div>`;
  }

  // ---------- Таймер ----------
  const units = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; };
  const names = u => u.map((n, i) => plural(n, ...[['день', 'дні', 'днів'], ['година', 'години', 'годин'], ['хвилина', 'хвилини', 'хвилин'], ['секунда', 'секунди', 'секунд']][i]).replace(/^\d+ /, ''));
  function timers() {
    const now = Date.now(), own = (Array.isArray(V().settings.timers) ? V().settings.timers : []).map((t, i) => {
      let at = new Date(t.at); if (t.yearly) while (+at < now - 864e5) at = new Date(at.getFullYear() + 1, at.getMonth(), at.getDate(), at.getHours(), at.getMinutes());
      return { ...t, i, at: +at, made: t.yearly ? Math.max(t.made || 0, +at - 365 * 864e5) : t.made || now };
    }).filter(t => t.at > now - 864e5).sort((a, b) => a.at - b.at);
    if (own.length) return own;
    const p = S().home.projects.filter(p => p.deadline > today()).sort((a, b) => a.deadline.localeCompare(b.deadline))[0], y = new Date().getFullYear();
    return [p ? { name: title(p.path), at: +new Date(p.deadline + 'T00:00'), made: 0, auto: 1 } : { name: `Новий ${y + 1} рік`, at: +new Date(y + 1, 0, 1), made: +new Date(y, 0, 1), auto: 1 }];
  }
  const digits = t => { const u = units(t.at - Date.now()), n = names(u); return `<div class="count" role="timer" aria-label="${esc(t.name)}" data-until="${t.at}" data-made="${t.made}">${u.map((x, i) => `<span class="unit"><span class="digs">${String(x).padStart(2, '0').split('').map(d => `<span class="dg"><b>${d}</b></span>`).join('')}</span><span class="small t2">${n[i]}</span></span>`).join('')}</div>`; };
  const line = t => t.made ? `<div class="tline"><i style="width:${Math.min(100, Math.max(0, (Date.now() - t.made) / (t.at - t.made) * 100))}%"></i></div>` : '';
  const pick = () => { const l = timers(); return [l[(S().timer || 0) % l.length], l]; };
  const day = t => new Date(t.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
  function timerCard() {
    const [t, l] = pick();
    return card('hourglass', esc(t.name), `${digits(t)}${line(t)}<div class="row between"><span class="small t2" data-day>${t.at <= Date.now() ? 'Настало!' : cap(day(t))}</span>${l.length > 1 ? `<span class="row g8"><span class="small t2">${(S().timer || 0) % l.length + 1} із ${l.length}</span>${iconBtn('caret-right', 'Наступний таймер', 'timernext')}</span>` : ''}</div>`,
      `${t.auto ? '' : iconBtn('pencil-simple', 'Змінити таймер', 'timeredit', t.i)}${iconBtn('plus', 'Новий таймер', 'timeredit')}${iconBtn('arrows-out', 'Розгорнути', 'timerbig')}`);
  }
  // Оновлюємо лише ті цифри, що змінилися: стара їде вгору, нова знизу
  function tick() {
    for (const el of document.querySelectorAll('[data-until]')) {
      const left = el.dataset.until - Date.now(), u = units(left), n = names(u);
      el.querySelectorAll('.unit').forEach((box, i) => {
        const want = String(u[i]).padStart(2, '0'), have = box.querySelectorAll('.dg');
        if (have.length !== want.length) box.querySelector('.digs').innerHTML = want.split('').map(d => `<span class="dg"><b>${d}</b></span>`).join('');
        else have.forEach((d, k) => { const b = d.lastElementChild; if (b.textContent === want[k]) return; d.querySelectorAll('.old').forEach(x => x.remove()); b.className = 'old'; const x = document.createElement('b'); x.textContent = want[k]; x.className = 'roll'; d.append(x); });
        const label = box.lastElementChild; if (label.textContent !== n[i]) label.textContent = n[i];
      });
      const bar = el.parentElement.querySelector('.tline i'), made = +el.dataset.made; if (bar && made) bar.style.width = `${Math.min(100, (Date.now() - made) / (el.dataset.until - made) * 100)}%`;
      if (left <= 0 && !el.classList.contains('over')) { el.classList.add('over'); const d = el.parentElement.querySelector('[data-day]'); if (d) d.textContent = 'Настало!'; }
    }
  }
  setInterval(tick, 1000);

  // ---------- Банка вдячності ----------
  function jarCard() {
    const l = V().thanks(), got = l.find(x => x.key === S().thank), mood = V().info(today()).mood;
    const papers = l.slice(-32).map((x, i) => { const r = Math.sin((i + 1) * 78.233) * 43758.5453, k = r - Math.floor(r); return `<rect x="${(22 + (i % 5) * 11.5 + k * 3).toFixed(1)}" y="${(84 - Math.floor(i / 5) * 9 - k * 3).toFixed(1)}" width="10" height="7" rx="1.5" transform="rotate(${Math.round(k * 50 - 25)} ${27 + (i % 5) * 11.5} ${88 - Math.floor(i / 5) * 9})" class="${x.key === S().thank ? 'on' : `p${i % 3}`}"/>`; }).join('');
    const jar = `<svg class="jar" viewBox="0 0 100 104" aria-hidden="true"><rect x="28" y="4" width="44" height="10" rx="3" class="lid"/><path d="M30 18h40c0 7 14 9 14 22v46a12 12 0 0 1-12 12H28a12 12 0 0 1-12-12V40c0-13 14-15 14-22z" class="glass"/>${papers}</svg>`;
    return card('jar', 'Банка вдячності', `<div class="jarbox">${jar}<div class="col f">${got ? `<p class="paperout">${esc(got.text)}</p><a class="small t2" href="${noteHref(got.path)}">${cap(longDate(got.key))}</a>` : l.length ? `<span class="strong">${plural(l.length, 'записка', 'записки', 'записок')}</span><span class="small t2">${mood && mood < 3 ? 'Важкий день? Витягни одну' : 'За кожен вечір, коли було за що дякувати'}</span>` : `<span class="strong">Поки порожня</span><span class="small t2">Перша записка з'явиться, коли ввечері закриєш день</span>`}</div></div>${l.length ? `<div class="row">${btn(got ? 'Ще одну' : 'Витягнути', '', 'secondary', 'thank')}</div>` : ''}`);
  }

  // ---------- Лабораторія: відкриті питання ----------
  const bank = () => { const f = V().notes().find(f => /^type:\s*банк-ідей\s*$/m.test(f.text.slice(0, 400))); return f && f.path; };
  function question() {
    const all = V().questions(), open = all.filter(x => !x.answer), l = open.length ? open : [], i = (Math.floor(Date.now() / 864e5) + (S().quest || 0)) % (l.length || 1);
    return { all, l, now: l.find(x => x.text === S().questText) || l[i] };
  }
  function questionCard() {
    const { all, l, now } = question(), found = all.filter(x => x.answer);
    return card('question', 'Питання без відповіді', `${now ? `<p class="bigq">${esc(now.text)}</p>${now.thoughts.length ? `<ul class="thoughts">${now.thoughts.slice(-3).map(t => `<li>${renderLine(t, S().find)}</li>`).join('')}</ul>` : ''}<form class="stack g8" data-lab="thought"><textarea class="input" rows="2" id="l-thought" aria-label="Твоя думка" placeholder="Що думаєш про це зараз? Думку можна потім змінити">${esc(S().thoughtText || '')}</textarea><div class="row between wrap"><label class="remember small"><input type="checkbox" id="l-final"> Це вже висновок</label><button class="btn secondary">${icon('plus')}Додати думку</button></div></form>` : quiet('Додай питання, яке крутиться в голові')}
      ${found.length ? `<details class="found"><summary class="small t2">Знайдені відповіді: ${found.length}</summary>${found.slice(-6).map(x => `<div class="col"><span class="strong">${esc(x.text)}</span><span class="t2">${renderLine(x.answer, S().find)}</span></div>`).join('')}</details>` : ''}`,
    `${l.length > 1 ? iconBtn('shuffle', 'Інше питання', 'quest') : ''}${iconBtn('plus', 'Нове питання', 'questnew')}`);
  }

  // ---------- Зіткнення ідей ----------
  function pair() {
    const l = V().ideas(), ok = p => l.includes(p); if (S().pair?.every(ok)) return S().pair;
    if (l.length < 2) return null;
    const top = p => p.split('/').slice(0, 2).join('/'), a = l[Math.floor(Math.random() * l.length)], far = l.filter(p => top(p) !== top(a)), rest = far.length ? far : l.filter(p => p !== a);
    return S().pair = [a, rest[Math.floor(Math.random() * rest.length)]];
  }
  const gist = p => { const t = plain(V().files.get(p).text.replace(/^#{1,6} .*$/gm, '')); return t.length > 130 ? t.slice(0, 130).replace(/\s\S*$/, '') + '…' : t; };
  function pairCard() {
    const p = pair();
    if (!p) return card('intersect', 'Зіткнення ідей', quiet('Потрібно хоча б дві нотатки з текстом'));
    const side = x => `<a class="spark" href="${noteHref(x)}"><span class="small t2 cut">${esc(folder(x).split('/').pop().replace(/^\d+[\s._·-]+/, ''))}</span><span class="strong cut2">${esc(title(x))}</span><span class="small t2 cut3">${esc(gist(x))}</span></a>`;
    return card('intersect', 'Зіткнення ідей', `<div class="clash">${side(p[0])}<span class="times" aria-hidden="true">×</span>${side(p[1])}</div><form class="stack g8" data-lab="pair"><textarea class="input" rows="2" id="l-pair" aria-label="Що між ними спільного" placeholder="Що між ними спільного? Навіть якщо здається, що нічого">${esc(S().pairText || '')}</textarea><div class="row between wrap">${bank() ? '<label class="remember small"><input type="checkbox" id="l-video"> І в банк ідей для відео</label>' : '<span></span>'}<button class="btn secondary">${icon('link')}Зв'язати</button></div></form>`, iconBtn('shuffle', 'Інша пара', 'pair'));
  }

  // ---------- Експерименти ----------
  const conds = () => [...habits().map(h => ['habit:' + h, h]), ['glovo', 'Зміна в Glovo'], ['sport', 'Тренування'], ['closed', 'Закритий день ввечері']];
  const METRIC = { mood: ['настрій буде кращий', 'Настрій'], done: ['зроблю більше справ', 'Зроблених справ'] };
  function result(x) {
    const end = shift(x.from, x.days - 1), t = today(), last = end < t ? end : t, sets = [[], []];
    for (let k = x.from; k <= last; k = shift(k, 1)) { const v = V().measure(k, x.metric); if (v !== null) sets[V().happened(k, x.when) ? 0 : 1].push(v); }
    const avg = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0, [a, b] = sets.map(avg), passed = Math.min(x.days, Math.round((new Date(t + 'T12:00') - new Date(x.from + 'T12:00')) / 864e5) + 1), over = t > end, enough = sets.every(s => s.length >= 3), gap = a - b;
    return { a, b, n: sets.map(s => s.length), passed, over, enough, verdict: !enough ? (over ? 'Замало даних: треба хоча б по 3 дні з обох боків' : 'Збираю дані') : gap >= .4 ? 'Схоже на правду' : gap <= -.4 ? 'Навпаки' : 'Різниці не видно' };
  }
  function testsCard() {
    const l = Array.isArray(V().settings.tests) ? V().settings.tests : [], name = w => conds().find(x => x[0] === w)?.[1] || w.replace(/^habit:/, ''), one = n => String(Math.round(n * 10) / 10).replace('.', ',');
    const bar = (label, v, n, max, on) => `<div class="tbar${on ? ' on' : ''}"><span class="small t2">${label}</span><span class="track"><i style="width:${v / max * 100}%"></i></span><span class="small"><b>${n ? one(v) : '–'}</b> <span class="t2">(${plural(n, 'день', 'дні', 'днів')})</span></span></div>`;
    return card('flask', 'Експерименти над собою', `${l.length ? `<div class="tests">${[...l].reverse().map(x => { const r = result(x), max = x.metric === 'mood' ? 5 : Math.max(1, r.a, r.b); return `<article class="test"><div class="row"><span class="strong f">Якщо «${esc(name(x.when))}», то ${METRIC[x.metric][0]}</span>${iconBtn('x', 'Прибрати експеримент', 'testdel', x.id)}</div><div class="row between"><span class="${r.enough ? 'strong lime' : 't2'}">${r.verdict}</span><span class="small t2">${r.over ? 'Завершено' : `День ${r.passed} із ${x.days}`}</span></div>${bar('Коли було', r.a, r.n[0], max, true)}${bar('Коли ні', r.b, r.n[1], max)}</article>`; }).join('')}</div>` : `<p class="t2">Постав гіпотезу, а сайт порівняє дні за твоїм щоденником. Наприклад, чи справді після тренування настрій кращий.</p>`}<div class="row between wrap"><span class="small t2">Це збіги у твоїх даних, а не доказ</span>${btn('Нова гіпотеза', 'plus', 'secondary', 'testnew')}</div>`);
  }
  const page = () => `<header class="row between g24 head"><div class="col f"><h1 class="display">Лабораторія</h1><span class="t2">Для думок, у яких ще немає відповіді</span></div></header><div class="duo">${questionCard()}${pairCard()}</div>${testsCard()}`;
  const teaser = () => { const { now } = question(); return card('flask', 'Питання дня', `<p class="bigq small-q">${esc(now?.text || 'Що не дає тобі спокою?')}</p><div class="row"><a class="btn secondary" href="#/lab">Подумати</a></div>`); };

  const save = async patch => { await V().saveSettings(patch); };
  const actions = {
    habit: async id => { const [k, h] = JSON.parse(id); await V().toggleHabit(k, h); await show(); document.querySelector(`[data-act=habit][data-id="${CSS.escape(id)}"]`)?.focus(); },
    habitadd: async h => { await save({ habits: [...habits(), h] }); await show(); },
    habitedit: () => modal(`<h2 class="h2">Звички</h2><p class="t2">Одна на рядок, до п'яти. Краще почати з малого, яке не лінь зробити навіть у поганий день.</p><form data-lab="habits" class="stack"><textarea class="input" rows="5" id="l-habits" aria-label="Звички">${esc(habits().join('\n'))}</textarea>${foot('Зберегти')}</form>`),
    goaledit: () => { const g = goal(); modal(`<h2 class="h2">Ціль для грошей</h2><form data-lab="goal" class="stack">${q('g-name', 'На що збираєш', `<input class="input" id="g-name" autocomplete="off" maxlength="60" value="${esc(g?.name || '')}">`)}<div class="nums two">${q('g-amount', 'Скільки треба, ₴', `<input class="input" id="g-amount" inputmode="decimal" autocomplete="off" value="${g?.amount || ''}">`)}${q('g-start', 'Уже є, ₴', `<input class="input" id="g-start" inputmode="decimal" autocomplete="off" value="${g ? Math.round(g.saved) : ''}">`)}${q('g-share', 'Відкладаю з кожної зміни, %', `<input class="input" id="g-share" inputmode="decimal" autocomplete="off" value="${g?.share ?? 100}">`)}</div><span class="small t2">Нові зміни в Glovo додаватимуться самі</span>${foot('Зберегти')}</form>${g ? `<button type="button" class="small t2" ${act('goaldel')}>Прибрати ціль</button>` : ''}`); },
    goaldel: async () => { await save({ goal: null }); close(); await show(); },
    timernext: async () => { S().timer = ((S().timer || 0) + 1) % timers().length; await show(); },
    timeredit: i => { const t = i === undefined ? null : V().settings.timers[i], [d, h] = (t?.at || '').split('T'); modal(`<h2 class="h2">${t ? 'Змінити таймер' : 'До чого рахуємо?'}</h2><form data-lab="timer" data-i="${i ?? ''}" class="stack">${q('t-name', 'Подія', `<input class="input" id="t-name" autocomplete="off" maxlength="60" placeholder="Наприклад: вихід відео" value="${esc(t?.name || '')}">`)}<div class="nums two">${q('t-date', 'Дата', `<input class="input" type="date" id="t-date" value="${d || ''}">`)}${q('t-time', 'Час', `<input class="input" type="time" id="t-time" value="${h || '00:00'}">`)}</div><label class="remember small"><input type="checkbox" id="t-year"${t?.yearly ? ' checked' : ''}> Щороку, як день народження</label>${foot('Запустити', 'hourglass')}</form>${t ? `<button type="button" class="small t2" ${act('timerdel', i)}>Прибрати таймер</button>` : ''}`); },
    timerdel: async i => { await save({ timers: V().settings.timers.filter((_, k) => k !== +i) }); S().timer = 0; close(); await show(); },
    timerbig: () => { const [t] = pick(); modal(`<button type="button" class="iconbtn shut" aria-label="Закрити" ${act('close')}>${icon('x')}</button><h2 class="h2">${esc(t.name)}</h2>${digits(t)}${line(t)}<span class="t2" data-day>${t.at <= Date.now() ? 'Настало!' : cap(day(t))}</span>`, 'huge'); $('.huge .shut').focus(); },
    thank: async () => { const l = V().thanks(), r = l.filter(x => x.key !== S().thank); S().thank = (r.length ? r : l)[Math.floor(Math.random() * (r.length || l.length))].key; await show(); $('[data-act=thank]')?.focus(); },
    quest: async () => { const { l, now } = question(); S().questText = l[(l.indexOf(now) + 1) % l.length].text; S().thoughtText = ''; await show(); $('[data-act=quest]')?.focus(); },
    questnew: () => modal(`<h2 class="h2">Що не дає спокою?</h2><form data-lab="question" class="stack"><input class="input" id="l-question" aria-label="Питання" autocomplete="off" maxlength="200" placeholder="Чому…">${foot('Додати', 'plus')}</form>`),
    pair: async () => { S().pair = null; S().pairText = ''; await show(); $('[data-act=pair]')?.focus(); },
    testnew: () => modal(`<h2 class="h2">Нова гіпотеза</h2><form data-lab="test" class="stack">${q('x-when', 'Якщо в цей день було', `<select class="input" id="x-when">${conds().map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</select>`)}${q('x-metric', 'то', `<select class="input" id="x-metric">${Object.entries(METRIC).map(([v, [n]]) => `<option value="${v}">${n}</option>`).join('')}</select>`)}${q('x-days', 'Перевіряю', '<select class="input" id="x-days"><option value="14">2 тижні</option><option value="30" selected>30 днів</option><option value="90">3 місяці</option></select>')}<label class="remember small"><input type="checkbox" id="x-past"> Врахувати й минулі дні зі щоденника</label>${foot('Почати', 'flask')}</form>`),
    testdel: async id => { const x = V().settings.tests.find(t => t.id === id); if (S().testdel !== id) { S().testdel = id; return toast('Натисни ще раз, щоб прибрати експеримент', true); } if (x) await save({ tests: V().settings.tests.filter(t => t.id !== id) }); await show(); },
  };
  const forms = {
    habits: async () => { const l = [...new Set($('#l-habits').value.split('\n').map(x => x.replace(/[[\],"#]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean))]; if (l.length > 5) return bad('Залиш не більше п\'яти'); await save({ habits: l }); close(); await show(); },
    goal: async () => { const name = $('#g-name').value.trim(), [amount, start, share] = ['amount', 'start', 'share'].map(k => num($('#g-' + k).value)); if (!name) return bad('Напиши, на що збираєш'); if (!(amount > 0)) return bad('Сума має бути числом, більшим за нуль'); if (Number.isNaN(start)) return bad('«Уже є» має бути числом'); if (!(share > 0 && share <= 100)) return bad('Відсоток має бути від 1 до 100'); const from = today(); await save({ goal: { name, amount, start, share, from, base: earned(from) } }); close(); toast('Ціль збережено'); await show(); },
    timer: async f => { const name = $('#t-name').value.trim(), d = $('#t-date').value, at = `${d}T${$('#t-time').value || '00:00'}`, yearly = $('#t-year').checked; if (!name) return bad('Напиши назву події'); if (!d) return bad('Вибери дату'); if (!yearly && +new Date(at) <= Date.now()) return bad('Ця дата вже минула'); const l = [...(Array.isArray(V().settings.timers) ? V().settings.timers : [])], i = f.dataset.i, t = { name, at, yearly, made: i === '' ? Date.now() : l[i].made }; if (i === '') l.push(t); else l[i] = t; await save({ timers: l }); S().timer = Math.max(0, timers().findIndex(x => x.name === name)); close(); await show(); },
    question: async () => { const t = $('#l-question').value.replace(/[#[\]]/g, '').replace(/\s+/g, ' ').trim(); if (!t) return bad('Напиши питання'); await V().addQuestion(t); S().questText = t; close(); await show(); },
    thought: async () => { const t = $('#l-thought').value.trim(), end = $('#l-final').checked, { now } = question(); if (!t) return $('#l-thought').focus(); await V().addQuestion(now.text, t, end); S().thoughtText = ''; S().questText = end ? '' : now.text; toast(end ? 'Відповідь знайдено' : 'Думку додано'); await show(); },
    pair: async () => { const t = $('#l-pair').value.trim(), p = S().pair, video = $('#l-video')?.checked; if (!t) return $('#l-pair').focus(); await V().addClash(p, t); if (video) await V().addIdea(bank(), t); S().pair = null; S().pairText = ''; toast(video ? 'Зв\'язано й додано в банк ідей' : 'Нотатки зв\'язано'); await show(); },
    test: async () => { const days = +$('#x-days').value, past = $('#x-past').checked, l = Array.isArray(V().settings.tests) ? V().settings.tests : []; await save({ tests: [...l, { id: Date.now().toString(36), when: $('#x-when').value, metric: $('#x-metric').value, days: past ? days * 2 : days, from: past ? shift(today(), -days) : today() }] }); close(); toast('Експеримент почався'); await show(); },
  };
  return { habitsCard, goalPart, timerCard, jarCard, teaser, page, actions, forms, input: t => { if (t.id === 'l-thought') S().thoughtText = t.value; if (t.id === 'l-pair') S().pairText = t.value; } };
}
