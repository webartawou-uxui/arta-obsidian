// Рік: одна-три цілі. Кроки майстра спираються на дослідження, посилання на них є на сторінці
import { esc, noteHref } from './md.js';
import { dayKey, monday, plain, shift } from './util.js';

const WHY = [['Формулюй, що робитимеш, а не чого уникатимеш', 'Із «робитиму» справлялися 59% людей, з «більше не буду» 47%', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7725288'], ['Назви перешкоду й план «якщо… то…»', '21 дослідження: ефект невеликий, але помітний', 'https://www.frontiersin.org/articles/10.3389/fpsyg.2021.565202/full'], ['Записуй, як іде', '138 досліджень: хто відстежує прогрес, частіше доходить до цілі', 'https://www.apa.org/news/press/releases/2015/10/progress-goals'], ['Раз на місяць глянь на план', 'Легка підтримка допомагала більше, ніж суворий контроль', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7725288']];
const AVOID = /^(не|без|кинути|перестати|припинити|менше|годі|досить)(\s|$)/i;

export function year(c) {
  const { icon, btn, act, card, plural, money, shortDate, modal, close, toast, show, state: S, vault } = c;
  const V = () => vault(), $ = s => document.querySelector(s), today = () => dayKey(new Date()), now = () => +today().slice(0, 4);
  const iconBtn = (i, label, a, id) => `<button type="button" class="iconbtn" aria-label="${label}" title="${label}" ${act(a, id)}>${icon(i, 18)}</button>`;
  const num = n => (Math.round(n * 10) / 10).toLocaleString('uk-UA');
  const sources = () => [['', 'Відмічатиму вручну'], ['Glovo', 'Заробіток у Glovo, ₴'], ['тренування', 'Тренування'], ...(Array.isArray(V().settings.habits) ? V().settings.habits : []).map(h => ['звичка ' + h, `Звичка «${h}», днів`])];

  function events(g, y) {
    const from = `${y}-01-01`, to = `${y}-12-31`, inY = d => d >= from && d <= to;
    if (g.source === 'Glovo') return V().shifts().filter(s => inY(s.date)).map(s => ({ date: s.date, n: s.net }));
    if (g.source === 'тренування') return V().workouts().filter(inY).map(date => ({ date, n: 1 }));
    if (g.source.startsWith('звичка ')) { const l = [], end = to < today() ? to : today(); for (let k = from; k <= end; k = shift(k, 1)) if (V().habitsOn(k).includes(g.source.slice(7))) l.push({ date: k, n: 1 }); return l; }
    return g.log;
  }
  function look(y) {
    const t = today(), start = `${y}-01-01`, days = y % 4 ? 365 : 366, gone = Math.min(days, Math.max(0, Math.round((new Date(t + 'T12:00') - new Date(start + 'T12:00')) / 864e5)));
    return { y, days, gone, goals: V().yearGoals(y).goals.map(g => { const l = events(g, y); return { ...g, events: l, value: l.reduce((n, e) => n + e.n, 0) }; }) };
  }
  const val = (g, n) => g.source === 'Glovo' ? money(n) : num(n);
  function pace(g, x) {
    if (!g.target) return g.events.length ? `Рухів уперед: ${g.events.length}. Останній ${shortDate(g.events[g.events.length - 1].date)}` : 'Перший рух ще попереду';
    if (g.value >= g.target) return 'Досягнуто!';
    const left = Math.max(1, x.days - x.gone), need = (g.target - g.value) / left * 30.4, each = need >= 1 ? `приблизно ${val(g, need)} на місяць` : `приблизно 1 раз на ${plural(Math.round(1 / need), 'місяць', 'місяці', 'місяців')}`;
    return `${x.gone < 14 ? 'Рік лише почався' : g.value >= g.target * x.gone / x.days ? 'Ідеш із запасом' : 'Трохи позаду, ще можна надолужити'}. ${left < 31 ? `До кінця року ще ${val(g, g.target - g.value)}` : `Треба ${each}`}`;
  }
  const bar = (g, x) => g.target ? `<div class="ybar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.floor(g.value / g.target * 100))}" aria-label="${esc(g.name)}"><i style="width:${Math.min(100, g.value / g.target * 100)}%"></i><b style="left:${x.gone / x.days * 100}%" title="Де ми зараз у році"></b></div>` : '';
  const score = g => g.target ? `${val(g, g.value)} із ${val(g, g.target)}${g.unit ? ' ' + esc(g.unit) : ''}` : g.events.length ? plural(g.events.length, 'крок', 'кроки', 'кроків') : '';
  const due = x => x.goals.length && x.y === now() && today().slice(5, 7) !== '01' && V().settings.yearSeen !== today().slice(0, 7) && x.goals.some(g => g.made < today().slice(0, 7));

  function goalCard(g, x) {
    const id = JSON.stringify([x.y, g.name]), mine = x.y === now();
    return `<section class="card ygoal"><div class="row">${icon(g.target && g.value >= g.target ? 'flag-pennant!' : 'flag-pennant')}<h2 class="h3 f">${esc(g.name)}</h2>${mine ? iconBtn('pencil-simple', 'Змінити ціль', 'yedit', id) : ''}</div>
      ${g.target ? `<div class="col" style="gap:8px"><span class="big">${score(g)}</span>${bar(g, x)}</div>` : ''}<span class="small t2">${pace(g, x)}</span>
      ${g.why ? `<p class="t2">${esc(g.why)}</p>` : ''}${g.obstacle || g.plan ? `<p class="ifthen"><span>Якщо</span> ${esc(g.obstacle || 'щось завадить')}, <span>то</span> ${esc(g.plan || 'ще не вирішено')}</p>` : ''}
      ${mine ? `<div class="row g8 wrap">${g.source ? `<span class="small t2">Рахується само: ${esc(g.source)}</span>` : btn('Є рух', 'plus', 'secondary', 'ystep', id)}</div>` : ''}</section>`;
  }
  // 52 тижні: чим більше цілей рухалося за тиждень, тим яскравіша клітинка
  function weeks(x) {
    const first = monday(`${x.y}-01-01`), t = monday(today()), l = Array.from({ length: 53 }, (_, i) => shift(first, i * 7)).filter(k => k <= `${x.y}-12-31`), has = new Map();
    x.goals.forEach(g => new Set(g.events.map(e => monday(e.date))).forEach(k => has.set(k, (has.get(k) || 0) + 1)));
    const on = l.filter(k => has.get(k)).length;
    return card('mountains', `Рік ${x.y}`, `<div class="yweeks" role="img" aria-label="Тижнів із рухом: ${on}">${l.map(k => { const n = has.get(k) || 0; return `<i class="${k === t ? 'now' : ''}${n ? ' on' : k < t ? ' past' : ''}"${n ? ` style="opacity:${.45 + .55 * n / x.goals.length}"` : ''} title="${shortDate(k)} – ${shortDate(shift(k, 6))}: ${n ? plural(n, 'ціль рухалась', 'цілі рухались', 'цілей рухалось') : k > t ? 'ще попереду' : 'без руху'}"></i>`; }).join('')}</div><span class="small t2">${on ? `Тижнів із рухом: ${on}. ` : ''}Клітинка світиться, якщо за тиждень зрушила хоч одна ціль</span>`, `<span class="small t2">${x.y > now() ? 'Ще попереду' : `Минуло ${Math.floor(x.gone / x.days * 100)}%`}</span>`);
  }
  function page(arg) {
    const y = /^20\d\d$/.test(arg) ? +arg : now(), x = look(y), mine = y === now(), n = x.goals.length;
    const start = `<section class="card"><p class="bigq">Чого хочеться від ${y}-го?</p><p class="t2">Вистачить однієї цілі, а більше трьох сайт не візьме. Чотири короткі питання, приблизно 2 хвилини.</p><div class="row">${btn('Поставити першу', 'flag-pennant', 'accent', 'ynew')}</div></section>`;
    return `<header class="row between g24 head"><div class="col f"><h1 class="display">Цілі на рік</h1><span class="t2">${n ? plural(n, 'ціль', 'цілі', 'цілей') : mine ? 'Ще жодної' : 'Цього року цілей не було'}</span></div><div class="row g8"><a class="btn secondary" aria-label="Попередній рік" href="#/year/${y - 1}">${icon('caret-left')}</a>${mine ? '' : `<a class="btn secondary" aria-label="Наступний рік" href="#/year/${y + 1}">${icon('caret-right')}</a>`}${mine && n && n < 3 ? btn('Ще одна ціль', 'plus', 'secondary', 'ynew') : ''}</div></header>
      ${due(x) ? card('eye', 'Час глянути на план', `<p class="t2">Новий місяць. Чи працюють твої «якщо… то…»? Що не працює, зміни просто в картці, це не поразка.</p><div class="row">${btn('Глянуто', 'check', 'secondary', 'yseen')}</div>`) : ''}
      ${weeks(x)}${n ? `<div class="ygoals">${x.goals.map(g => goalCard(g, x)).join('')}</div>` : mine ? start : ''}
      ${card('book-open', 'Чому саме так', `<div class="ywhy">${WHY.map(([a, b, u]) => `<a class="item" href="${u}" target="_blank" rel="noreferrer noopener"><span class="col f" style="gap:0"><span class="strong">${a}</span><span class="small t2">${b}</span></span></a>`).join('')}</div>`)}
      ${n ? `<span class="small t2">Усе це звичайна нотатка: <a class="linkbtn" href="${noteHref(V().yearGoals(y).path)}">Цілі ${y}</a></span>` : ''}`;
  }
  function homeCard() {
    const x = look(now());
    return card('flag-pennant', `Цілі на ${x.y}`, x.goals.length ? `<div class="stack">${x.goals.map(g => `<a class="col" style="gap:8px" href="#/year"><span class="row between"><span class="strong cut">${esc(g.name)}</span><span class="small t2" style="flex:none">${score(g)}</span></span>${bar(g, x)}</a>`).join('')}</div>${due(x) ? '<a class="small warn" href="#/year">Новий місяць: глянь, чи працює план</a>' : ''}` : `<span class="t2">Одна ціль і план, що робити, коли щось завадить.</span><div class="row"><a class="btn secondary" href="#/year">Поставити</a></div>`);
  }

  // ---------- Майстер: одне питання за раз ----------
  const STEPS = ['name', 'why', 'obstacle', 'plan'];
  const field = (id, ph, rows = 0) => rows ? `<textarea class="input" rows="${rows}" id="y-${id}" data-y="${id}" aria-labelledby="yq" maxlength="300" placeholder="${ph}">${esc(S().goal[id] || '')}</textarea>` : `<input class="input" id="y-${id}" data-y="${id}" aria-labelledby="yq" autocomplete="off" maxlength="120" placeholder="${ph}" value="${esc(S().goal[id] || '')}">`;
  function wizard() {
    const g = S().goal, i = g.step, l = (id, t, x) => `<div class="q"><label class="label t2" for="y-${id}">${t}</label>${x}</div>`;
    const [q, tip, body] = [
      ['Що ти робитимеш цього року?', 'Почни з дії: «знімати», «вчити», «тренуватися». Так легше, ніж із «перестати».', `${field('name', 'Наприклад: опублікувати перші відео')}<span class="small warn" id="yhint" hidden>Спробуй написати, що робитимеш натомість. Але можна й так.</span><div class="nums two">${l('target', 'Скільки, якщо рахується', `<input class="input" id="y-target" data-y="target" inputmode="decimal" autocomplete="off" value="${esc(g.target || '')}">`)}${l('unit', 'Чого', `<input class="input" id="y-unit" data-y="unit" autocomplete="off" maxlength="20" placeholder="відео" value="${esc(g.unit || '')}">`)}</div>${l('source', 'Як рахувати', `<select class="input" id="y-source" data-y="source">${sources().map(([v, t]) => `<option value="${esc(v)}"${v === (g.source || '') ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`)}`],
      ['Що зміниться, коли вийде?', 'Уяви один конкретний момент, а не загальне «стане краще».', field('why', 'Наприклад: мені напишуть, що відео допомогло', 3)],
      ['Що найімовірніше завадить?', 'Чесно й про себе: втома, відкладання, страх, що вийде погано.', field('obstacle', 'сяду писати й захочеться все переробити', 2)],
      ['І що ти тоді зробиш?', `Якщо ${esc(g.obstacle || 'щось завадить')}, то…`, `${field('plan', 'напишу 5 поганих речень і зупинюся', 2)}${g.old ? '' : l('first', 'Перший крок, до 15 хвилин. Додам у справи на сьогодні', field('first', 'Можна пропустити'))}`],
    ][i];
    modal(`<div class="row between"><span class="dots" role="img" aria-label="Крок ${i + 1} із 4">${STEPS.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</span>${iconBtn('x', 'Закрити', 'close')}</div><form data-year="wizard" class="stack"><div class="col"><h2 class="h2" id="yq">${q}</h2><span class="t2">${tip}</span></div>${body}<span class="small err" id="yerr" role="alert"></span><div class="row between">${g.old && !i ? `<button type="button" class="small t2" ${act('ydel')}>Прибрати ціль</button>` : i ? btn('Назад', '', 'secondary', 'yback') : '<span></span>'}<button class="btn accent">${i < 3 ? 'Далі' : `${icon('flag-pennant')}${g.old ? 'Зберегти' : 'Поставити ціль'}`}</button></div></form>`);
    $(`#y-${STEPS[i]}`).focus(); hint();
  }
  const hint = () => { const h = $('#yhint'); if (h) h.hidden = !AVOID.test((S().goal.name || '').trim()); };
  const find = id => { const [y, name] = JSON.parse(id); return look(y).goals.find(g => g.name === name); };
  const actions = {
    ynew: () => { S().goal = { step: 0 }; wizard(); }, yback: () => { S().goal.step--; wizard(); },
    yedit: id => { const g = find(id); if (!g) return; S().goal = { ...g, target: g.target ? String(g.target).replace('.', ',') : '', old: g.name, step: 0 }; wizard(); },
    ydel: async () => { const g = S().goal; if (!g.sure) { g.sure = true; return toast('Натисни ще раз, щоб прибрати ціль разом із записами', true); } await V().dropGoal(now(), g.old); close(); toast('Ціль прибрано'); await show(); },
    yseen: async () => { await V().saveSettings({ yearSeen: today().slice(0, 7) }); await show(); },
    ystep: id => { const g = find(id); if (g) modal(`<h2 class="h2">Що зрушило?</h2><form data-year="step" data-id="${esc(id)}" class="stack"><input class="input" id="y-note" aria-label="Що зрушило" autocomplete="off" maxlength="200" placeholder="Кількома словами, можна пропустити">${g.target ? `<div class="q"><label class="label t2" for="y-n">На скільки${g.unit ? `, ${esc(g.unit)}` : ''}</label><input class="input" id="y-n" inputmode="decimal" autocomplete="off" value="1"></div>` : ''}<span class="small err" id="yerr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon('check')}Записати</button></div></form>`); },
  };
  const parse = s => { const t = String(s ?? '').replace(/\s/g, '').replace(',', '.'); return t === '' ? 0 : /^\d+(\.\d+)?$/.test(t) ? +t : NaN; };
  const forms = {
    wizard: async () => {
      const g = S().goal, y = now();
      if (g.step === 0) {
        g.name = plain((g.name || '').replace(/[#[\]]/g, ' ')); if (!g.name) { $('#yerr').textContent = 'Напиши хоча б кілька слів'; return $('#y-name').focus(); }
        const n = parse(g.target); if (Number.isNaN(n)) { $('#yerr').textContent = '«Скільки» має бути числом'; return $('#y-target').focus(); }
        if (g.source && !n) { $('#yerr').textContent = 'Щоб рахувати самому, сайту треба число'; return $('#y-target').focus(); }
        if (V().yearGoals(y).goals.some(x => x.name === g.name && x.name !== g.old)) { $('#yerr').textContent = 'Така ціль уже є'; return; }
      }
      if (g.step < 3) { g.step++; return wizard(); }
      await V().saveGoal(y, g.old, { ...g, target: parse(g.target) });
      if (g.first?.trim()) await V().addTask(g.first, '');
      close(); toast(g.old ? 'Ціль оновлено' : g.first?.trim() ? 'Ціль поставлено, перший крок у справах на сьогодні' : 'Ціль поставлено'); await show();
    },
    step: async f => { const [y, name] = JSON.parse(f.dataset.id), n = $('#y-n') ? parse($('#y-n').value) : 1; if (!(n > 0)) { $('#yerr').textContent = 'Має бути число, більше за нуль'; return; } await V().logGoal(y, name, n, $('#y-note').value); close(); toast('Записано'); await show(); },
  };
  return { page, homeCard, actions, forms, input: t => { if (t.dataset.y && S().goal) { S().goal[t.dataset.y] = t.value; if (t.dataset.y === 'name') hint(); } } };
}
