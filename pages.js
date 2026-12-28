// Сторінки розділів: канал, спорт, Glovo. Усі дані беруться з нотаток, у коді немає нічого особистого
import { esc, noteHref, render, renderLine } from './md.js';
import { title } from './util.js';

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), lum = h => { const [r, g, b] = rgb(h).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
export const VIEWS = { channel: [['', 'Огляд'], ['scripts', 'Сценарії'], ['ideas', 'Ідеї'], ['look', 'Айдентика'], ['notes', 'Нотатки']], sport: [['', 'Огляд'], ['notes', 'Нотатки']], glovo: [['', 'Огляд'], ['notes', 'Нотатки']] };
export const kindOf = icon => ({ '🎬': 'channel', '🏐': 'sport', '🏋': 'sport', '🛵': 'glovo' })[icon] || '';

export function pages(c) {
  const { icon, btn, act, card, count, quiet, plural, ago, money, when, todos, shortDate, cap } = c;
  const stat = (n, label, note = '') => `<div class="card stat"><b>${n}</b><span class="small t2">${label}</span>${note ? `<span class="small t2">${note}</span>` : ''}</div>`;
  const stats = l => `<div class="stats">${l.join('')}</div>`;
  const link = (path, t, i = 'note') => `<a class="item" href="${noteHref(path)}">${icon(i)}<span class="strong f cut2">${esc(t || title(path))}</span>${icon('caret-right', 16)}</a>`;

  // ---------- Канал ----------
  const mark = name => esc(name).replace(/\.$/, '<i class="dotmark">.</i>');
  const brand = d => { const l = d.look?.colors || [], base = l.filter(x => !x.dark), light = base.filter(x => lum(x.light) > .7)[0]?.light || '#faf7f2', dark = base.filter(x => lum(x.light) < .1)[0]?.light || '#26232d', own = base.find(x => ![light, dark].includes(x.light))?.light || 'var(--wink)'; return { light, dark, own, themes: l.filter(x => x.dark) }; };
  const css = b => `--milk:${b.light};--ink:${b.dark};--own:${b.own}`;
  const theme = (d, w) => brand(d).themes.find(x => w.theme && [x.role, x.name].includes(w.theme));
  const minutes = w => w ? `≈ ${Math.max(1, Math.round(w / 140))} хв голосу` : 'тексту ще немає';
  const work = (d, w, dir) => { const t = theme(d, w); return `<article class="work"${t ? ` style="--c:${t.light}"` : ''}>
    <a class="col" href="${noteHref(w.path)}"><span class="strong cut2">${esc(w.title)}</span>${w.question ? `<span class="small t2 cut3">${esc(w.question)}</span>` : ''}</a>
    <span class="heads">${w.type === 'дослідження' ? '<span>дослідження</span>' : `<span title="Рахую 140 слів за хвилину">${minutes(w.words)}</span>`}${w.total ? `<span>${w.done} із ${w.total}</span>` : ''}${w.links ? `<span>${plural(w.links, 'джерело', 'джерела', 'джерел')}</span>` : ''}${w.deadline ? `<span>${when(w.deadline)}</span>` : ''}</span>
    ${w.type === 'дослідження' ? btn('Почати сценарій', 'film-slate', 'secondary small', 'script', JSON.stringify([dir, w.path])) : `<select class="input small" data-stage="${esc(w.path)}" aria-label="Етап: ${esc(w.title)}">${d.stages.map(s => `<option${s === w.stage ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>`}</article>`; };
  const strip = d => `<div class="stages" role="img" aria-label="Випуски за етапами">${d.stages.map(s => { const n = d.works.filter(w => w.stage === s).length; return `<div class="${n ? 'has' : ''}"><i></i><b>${n}</b><span class="small t2 cut">${esc(s)}</span></div>`; }).join('')}</div>`;
  const covers = (d, sample) => { const b = brand(d); return `<div class="covers" style="${css(b)}">${b.themes.map((t, i) => `<div class="cover" style="--p:${t.light};--d:${t.dark}"><span class="plate small">${esc(t.role)}</span><strong data-cover>${esc(sample[i % sample.length] || t.role)}</strong><span class="wm">${mark(d.bible?.name || 'назва.')}</span><i class="r1"></i><i class="r2"></i></div>`).join('')}</div>`; };
  const pic = (d, k, cls = '') => { const p = d.look?.files[k] && c.find(d.look.files[k], d.look.path); return p ? `<img class="${cls}" data-img="${esc(p)}" alt="${{ banner: 'Банер каналу', logo: 'Лого каналу', mark: 'Водяний знак' }[k]}">` : ''; };
  // Банер YouTube має 2560×1440, а на комп'ютері видно лише середину, приблизно 1546×423
  const banner = d => { const p = pic(d, 'banner'); return p && `<div class="ytbanner">${p}</div>`; };
  const samples = d => (d.bank?.ideas.map(i => i.text) || []).concat(d.works.map(w => w.title)).filter(Boolean);
  const channel = {
    ''(d, dir) {
      const b = brand(d), live = d.works.filter(w => w.stage !== d.stages[d.stages.length - 1]), now = live.sort((x, y) => d.stages.indexOf(y.stage) - d.stages.indexOf(x.stage))[0], open = d.bible?.todo.filter(t => !t.done) || [], all = d.bible?.todo.length || 0, gaps = d.look?.parts.filter(p => !p.body) || [];
      return `${banner(d) ? `<section class="channel" style="${css(b)}">${banner(d)}<div class="chan">${pic(d, 'logo', 'avatar')}<div class="col f" style="gap:0"><span class="wm">${mark(d.bible?.name || title(dir))}</span>${d.look.slogan ? `<span class="say">${esc(d.look.slogan)}</span>` : ''}</div></div>${d.bible?.motto ? `<p>${esc(d.bible.motto)}</p>` : ''}</section>` : `<section class="brandcard" style="${css(b)}"><div class="col"><span class="wm big">${mark(d.bible?.name || title(dir))}</span>${d.bible?.motto ? `<p>${esc(d.bible.motto)}</p>` : d.bible?.about ? `<p>${esc(d.bible.about)}</p>` : ''}</div><div class="bands">${b.themes.map(t => `<i style="background:${t.light}" title="${esc(t.role)}"></i>`).join('')}</div></section>`}
      ${stats([stat(live.length, 'у роботі'), stat(d.works.filter(w => w.stage === d.stages[d.stages.length - 1]).length, 'опубліковано'), stat(d.bank?.ideas.length || 0, 'ідей у банку'), stat(d.works.reduce((n, w) => n + w.words, 0), 'слів у сценаріях')])}
      ${card('chart-line', 'Де зараз випуски', strip(d))}
      <div class="duo">${card('target', 'Наступний крок', now ? `<div class="col"><a class="strong" href="${noteHref(now.path)}">${esc(now.title)}</a><span class="t2">${now.type === 'дослідження' ? 'Дослідження вже є, а сценарію ще немає. Почни з нього: питання й кістяк перенесуться самі.' : now.next ? `Далі: ${renderLine(now.next, c.find)}` : 'Відкритих справ у нотатці немає. Можна переходити до наступного етапу.'}</span></div>${now.type === 'дослідження' ? `<div>${btn('Почати сценарій', 'film-slate', 'accent', 'script', JSON.stringify([dir, now.path]))}</div>` : ''}` : quiet('Немає випуску в роботі. Візьми ідею з банку.'))}
      ${card('lightbulb', 'Ідея на сьогодні', d.bank?.ideas.length ? idea(d, dir, d.bank.ideas[Math.floor(Date.now() / 864e5) % d.bank.ideas.length]) : quiet('Банк ідей порожній'))}</div>
      <div class="duo">${all ? card('list-checks', 'Що ще вирішити про канал', `${todos(open.slice(0, 6), false)}<span class="small t2">Вирішено ${all - open.length} із ${all}</span>`, count(open.length)) : ''}
      ${gaps.length ? card('palette', 'Прогалини в айдентиці', `<span class="heads">${gaps.map(p => `<span>${esc(p.name)}</span>`).join('')}</span><a class="linkbtn" href="${noteHref(d.look.path)}">Дописати в нотатці</a>`, count(gaps.length)) : ''}</div>`;
    },
    scripts(d, dir) {
      return `<div class="row between" style="flex-wrap:wrap"><span class="t2">Етап змінюється просто на картці. Він записується в нотатку як status.</span>${btn('Новий випуск', 'plus', 'accent', 'episode', dir)}</div>
      <div class="board">${d.stages.map(s => { const l = d.works.filter(w => w.stage === s); return `<section class="lane${l.length ? '' : ' none'}"><header class="row between"><h2 class="strong">${esc(cap(s))}</h2><span class="small t2">${l.length || ''}</span></header>${l.map(w => work(d, w, dir)).join('')}</section>`; }).join('')}</div>
      ${d.other.length ? card('book-open', 'Матеріали під рукою', `<div class="rows">${d.other.map(o => link(o.path)).join('')}</div>`) : ''}`;
    },
    ideas(d, dir) {
      if (!d.bank) return `<section class="card empty">${icon('lightbulb', 28)}<span>Створи в папці каналу нотатку з type: банк-ідей і списком задач, тоді ідеї з'являться тут.</span></section>`;
      return `<form class="addrow" data-form="idea" data-path="${esc(d.bank.path)}"><input class="input f" id="newidea" autocomplete="off" maxlength="300" placeholder="Що зачепило? Одне питання чи спостереження" aria-label="Нова ідея"><button class="btn accent" aria-label="Додати ідею">${icon('plus')}</button></form>
      <div class="shelf">${d.bank.ideas.map(i => `<section class="card know">${idea(d, dir, i)}</section>`).join('') || quiet('Поки що порожньо')}</div><a class="linkbtn" href="${noteHref(d.bank.path)}">Відкрити банк ідей як нотатку</a>`;
    },
    look(d) {
      if (!d.look) return `<section class="card empty">${icon('palette', 28)}<span>Створи нотатку з type: візуальна-система, тоді кольори, шрифт і референси з'являться тут.</span></section>`;
      const b = brand(d), get = re => d.look.parts.find(p => re.test(p.name)), type = get(/типограф|шрифт/i), geo = /Geologica/i.test(type?.body || ''), chip = (hex, on, name) => `<button type="button" class="chip" style="background:${hex};color:${on}" ${act('hex', hex)} title="Скопіювати ${hex}"><span class="strong">${esc(name)}</span><span>${hex.toUpperCase()}</span></button>`, on = h => lum(h) > .35 ? b.dark : b.light, md = p => `<div class="md">${render(p.body, { find: c.find, path: d.look.path, tasks: false })}</div>`;
      const shown = new Set([type, get(/палітра|кольор/i)].filter(Boolean)), pics = d.look.parts.filter(p => /!\[/.test(p.body) && !shown.has(p) && !/лого|банер/i.test(p.name)), rest = d.look.parts.filter(p => p.body && !shown.has(p) && !pics.includes(p) && !/^(лого|банер)/i.test(p.name)), gaps = d.look.parts.filter(p => !p.body);
      return `<div class="${geo ? 'geo' : ''}" style="display:contents">
      ${pic(d, 'banner') || pic(d, 'logo') ? `${pic(d, 'banner') ? card('eye', 'Банер', `${banner(d)}<span class="small t2">Так його видно на комп'ютері й телефоні. На телевізорі показується весь файл.</span>`) : ''}
      <div class="trio">${pic(d, 'logo') ? card('eye', 'Лого', `<div class="stage lite"><div class="row" style="gap:20px;align-items:flex-end">${pic(d, 'logo', 'avatar xl')}${pic(d, 'logo', 'avatar')}${pic(d, 'logo', 'avatar xs')}</div></div><span class="small t2">У кружку YouTube та в малих розмірах</span>`) : ''}
      ${pic(d, 'mark') ? card('video-camera', 'Водяний знак', `<div class="stage video" style="--p:${b.themes[0]?.light || b.own};--d:${b.dark}"><i></i>${pic(d, 'mark')}</div><span class="small t2">У кутку відео</span>`) : ''}
      ${card('text-aa', 'Назва', `<div class="stage lite dark" style="${css(b)}"><span class="wm">${mark(d.bible?.name || 'назва.')}</span>${d.look.slogan ? `<span class="say">${esc(d.look.slogan)}</span>` : ''}</div><span class="small t2">На темному тлі літери білі, крапка лишається фірмовою</span>`)}</div>` : `<section class="brandcard tall" style="${css(b)}"><span class="wm huge">${mark(d.bible?.name || 'назва.')}</span><div class="bands">${b.themes.map(t => `<i style="background:${t.light}"></i>`).join('')}</div></section>`}
      ${d.look.colors.length ? card('palette', 'Кольори', `<div class="swbase">${d.look.colors.filter(x => !x.dark).map(x => `<div class="col">${chip(x.light, on(x.light), x.name)}<span class="small t2">${esc(x.use)}</span></div>`).join('')}</div><div class="swthemes">${b.themes.map(x => { const r = contrast(x.light, x.dark); return `<div class="col"><div class="pair">${chip(x.light, x.dark, x.name)}${chip(x.dark, x.light, 'Темний')}</div><span class="small"><span class="strong">${esc(x.role)}</span><span class="t2"> · контраст ${r.toFixed(1)}, ${r >= 4.5 ? 'текст читається' : r >= 3 ? 'лише для великого тексту' : 'замало для тексту'}</span></span></div>`; }).join('')}</div>`, '<span class="small t2">Натисни, щоб скопіювати</span>') : ''}
      ${b.themes.length ? card('film-slate', 'Як виглядатимуть обкладинки', `<input class="input" id="covertext" autocomplete="off" maxlength="80" placeholder="Спробуй свою назву" aria-label="Назва для обкладинок">${covers(d, samples(d))}<span class="small t2">Це проба з твоїх кольорів, а не готовий дизайн прев'ю.</span>`) : ''}
      ${type?.body ? card('text-aa', 'Шрифт', `<div class="type"><span class="glyph">Аа</span><div class="col f"><span class="s1">Про що варто думати</span><span class="s2">абвгґдеєжзиіїйклмнопрстуфхцчшщьюя 0123456789</span><div class="t2">${md(type)}</div></div></div>`) : ''}
      ${pics.map(p => card('eye', esc(p.name), `<div class="gallery">${[...p.body.matchAll(/!\[\[([^\]|#]+)/g)].map(m => c.find(m[1], d.look.path)).filter(Boolean).map(x => `<img data-img="${esc(x)}" alt="${esc(p.name)}" loading="lazy">`).join('')}</div>`)).join('')}
      <div class="duo flow">${rest.map(p => card(/звук/i.test(p.name) ? 'speaker-high' : /анімац|перех|монтаж/i.test(p.name) ? 'video-camera' : 'note', esc(p.name), md(p))).join('')}</div>
      ${gaps.length ? card('list-checks', 'Ще не вирішено', `<span class="heads">${gaps.map(p => `<span>${esc(p.name)}</span>`).join('')}</span>`) : ''}<div>${btn('Редагувати айдентику', 'pencil-simple', 'secondary', 'open', d.look.path)}</div></div>`;
    },
  };
  function idea(d, dir, i) { return `<span class="h3">${renderLine(i.text, c.find)}</span><div class="foot">${btn('Взяти в роботу', 'film-slate', 'secondary small', 'episode-from', JSON.stringify([dir, i.path, i.line, i.text]))}</div>`; }

  // ---------- Спорт ----------
  function sport(dir) {
    const t = c.V.training(dir), k = c.V.knowledge(dir), rated = t.filter(x => x.rating), month = c.today.slice(0, 7), todo = t.flatMap(x => x.todo).concat(c.V.shelf(dir).todo.filter(x => !t.some(y => y.path === x.path))), last = t[0], days = last ? Math.round((new Date(c.today) - new Date(last.date)) / 864e5) : null, cue = k.find(x => x.cue.length > 1), ph = k.find(x => x.phases.length), steps = k.filter(x => x.steps.length), calls = k.flatMap(x => x.calls.filter(y => y.kind !== 'note' && y.kind !== 'quote').map(y => ({ ...y, path: x.path })));
    return `${cue ? `<section class="card cue"><span class="small t2">Підказка на гру</span><div>${cue.cue.map((x, i) => `<span class="step"><i>${i + 1}</i>${esc(x.replace(/\.$/, ''))}</span>`).join(icon('arrow-right', 20))}</div></section>` : ''}
    ${stats([stat(t.filter(x => x.date.startsWith(month)).length, 'тренувань цього місяця'), stat(days === null ? '—' : days === 0 ? 'сьогодні' : days, days ? 'днів від останнього' : days === 0 ? 'останнє тренування' : 'ще немає записів'), stat(rated.length ? (rated.reduce((n, x) => n + x.rating, 0) / rated.length).toFixed(1) : '—', 'середня оцінка з 5'), stat(k.length, 'конспектів про техніку')])}
    ${ph ? card('target', 'Фази', `<div class="phases">${ph.phases.map(p => `<div class="panel col"><span class="strong">${esc(p[0])}</span>${p[1] ? `<span>${esc(p[1])}</span>` : ''}${p[2] ? `<span class="small t2">${esc(p[2])}</span>` : ''}</div>`).join('')}</div>`, `<a class="small t2" href="${noteHref(ph.path)}">Увесь конспект</a>`) : ''}
    <div class="duo">${card('chart-line', 'Останні тренування', t.length ? `<div class="rows">${t.slice(0, 6).map(x => `<a class="item" href="${noteHref(x.path)}"><span class="col f" style="gap:0"><span class="strong cut">${esc(x.focus || 'Без фокуса')}</span><span class="small t2">${shortDate(x.date)}${x.minutes ? `, ${x.minutes} хв` : ''}</span></span><span class="rate" role="img" aria-label="Оцінка ${x.rating} із 5">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= x.rating ? 'on' : ''}"></i>`).join('')}</span></a>`).join('')}</div>` : quiet('Запиши перше тренування, і тут з\'явиться прогрес.'))}
    ${card('calendar-check', 'Що виправити', todo.length ? todos(todo.slice(0, 8), true) : quiet('Після тренування запиши одну річ, яку варто виправити.'), count(todo.length))}</div>
    ${steps.map(x => card('list-checks', `Як відпрацювати: ${esc(x.title)}`, `<ol class="md">${x.steps.map(s => `<li>${renderLine(s, c.find)}</li>`).join('')}</ol>`)).join('')}
    ${calls.length ? `<div class="shelf">${calls.map(x => `<a class="card know" href="${noteHref(x.path)}"><span class="row">${icon(x.kind === 'warning' ? 'warning-circle' : 'lightbulb')}<span class="strong">${esc(x.name)}</span></span><span class="small t2">${esc(x.text)}</span></a>`).join('')}</div>` : ''}`;
  }

  // ---------- Glovo ----------
  function glovo() {
    const s = c.shifts, sum = (l, k) => l.reduce((n, x) => n + x[k], 0), rate = l => sum(l, 'hours') ? sum(l, 'net') / sum(l, 'hours') : 0;
    if (!s.length) return `<section class="card empty">${icon('moped', 28)}<span>Змін ще немає. Запиши першу кнопкою вгорі.</span></section>`;
    const last = s.slice(0, 14).reverse(), top = Math.max(1, ...last.map(x => x.hours ? x.net / x.hours : 0)), best = [...s].filter(x => x.hours).sort((a, b) => b.net / b.hours - a.net / a.hours)[0], days = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П\'ятниця', 'Субота'].map((name, i) => ({ name, l: s.filter(x => new Date(x.date + 'T12:00').getDay() === i) })).filter(d => d.l.length).sort((a, b) => rate(b.l) - rate(a.l)), months = [...new Set(s.map(x => x.date.slice(0, 7)))], tips = sum(s, 'tips');
    return `${stats([stat(money(sum(s, 'net')), 'чистими за весь час'), stat(money(rate(s)), 'за годину'), stat(sum(s, 'orders') ? money(sum(s, 'net') / sum(s, 'orders')) : '—', 'за замовлення'), stat(money(tips), 'чайових')])}
    ${card('chart-line', 'Гривень за годину', `<div class="hoursbar">${last.map(x => { const r = x.hours ? x.net / x.hours : 0; return `<a href="${noteHref(x.path)}" title="${shortDate(x.date)}: ${money(r)} за годину"><b class="small">${Math.round(r) || '—'}</b><i style="height:${Math.max(3, r / top * 100)}%"${x === best ? ' class="best"' : ''}></i><span class="small t2">${shortDate(x.date)}</span></a>`; }).join('')}</div>`, best ? `<span class="small t2">Найкраща: ${shortDate(best.date)}</span>` : '')}
    <div class="duo">${card('calendar-blank', 'За днями тижня', `<div class="tbl"><table><thead><tr><th>День</th><th>Змін</th><th>За годину</th></tr></thead><tbody>${days.map(d => `<tr><td>${d.name}</td><td>${d.l.length}</td><td>${money(rate(d.l))}</td></tr>`).join('')}</tbody></table></div>${s.length < 12 ? `<span class="small t2">Змін поки ${s.length}, тож це радше натяк, ніж закономірність.</span>` : ''}`)}
    ${card('moped', 'За місяцями', `<div class="tbl"><table><thead><tr><th>Місяць</th><th>Годин</th><th>Чистими</th></tr></thead><tbody>${months.map(m => { const l = s.filter(x => x.date.startsWith(m)); return `<tr><td>${cap(new Date(m + '-15').toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' }))}</td><td>${Math.round(sum(l, 'hours') * 10) / 10}</td><td>${money(sum(l, 'net'))}</td></tr>`; }).join('')}</tbody></table></div>`)}</div>`;
  }
  return { channel: (dir, view) => channel[view](c.V.studio(dir), dir), sport, glovo };
}
