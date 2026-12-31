// Те, що живе поза нотатками: погода, посилання, полиця, кроляча нора у Вікіпедії
import { esc, noteHref } from './md.js';
import { dayKey } from './util.js';

const WMO = [[[0], 'Ясно', 'sun'], [[1, 2], 'Мінлива хмарність', 'cloud-sun'], [[3], 'Хмарно', 'cloud'], [[45, 48], 'Туман', 'cloud-fog'], [[51, 53, 55, 56, 57], 'Мряка', 'cloud-rain'], [[61, 63, 65, 66, 67, 80, 81, 82], 'Дощ', 'cloud-rain'], [[71, 73, 75, 77, 85, 86], 'Сніг', 'cloud-snow'], [[95, 96, 99], 'Гроза', 'cloud-lightning']];
const sky = (code, night) => { const [, name, i] = WMO.find(w => w[0].includes(code)) || WMO[2]; return [name, night && i === 'sun' ? 'moon' : i]; };
const LOGOS = { 'youtube.com': 'youtube', 'youtu.be': 'youtube', 'github.com': 'github', 'figma.com': 'figma', 'instagram.com': 'instagram', 'telegram.org': 'telegram', 't.me': 'telegram', 'spotify.com': 'spotify', 'google.com': 'google', 'drive.google.com': 'google-drive', 'notion.so': 'notion', 'notion.com': 'notion', 'discord.com': 'discord', 'pinterest.com': 'pinterest', 'tiktok.com': 'tiktok', 'behance.net': 'behance', 'dribbble.com': 'dribbble', 'twitch.tv': 'twitch', 'steampowered.com': 'steam', 'reddit.com': 'reddit', 'x.com': 'x', 'facebook.com': 'facebook', 'linkedin.com': 'linkedin', 'threads.net': 'threads', 'threads.com': 'threads' };
const READY = [['YouTube', 'https://www.youtube.com/'], ['Студія YouTube', 'https://studio.youtube.com/'], ['Figma', 'https://www.figma.com/files'], ['GitHub', 'https://github.com/'], ['Telegram', 'https://web.telegram.org/'], ['Claude', 'https://claude.ai/']];
const KINDS = { фільм: 'film-strip', серіал: 'television', книга: 'book-open', гра: 'game-controller', музика: 'music-notes' }, MANY = { фільм: 'Фільми', серіал: 'Серіали', книга: 'Книги', гра: 'Ігри', музика: 'Музика' };
const WIKI = 'https://uk.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&action=query', INTRO = '&prop=extracts|pageimages|info|pageprops&ppprop=disambiguation&exintro=1&explaintext=1&exlimit=20&piprop=thumbnail&pithumbsize=480&inprop=url';

export function life(c) {
  const { icon, btn, act, card, quiet, plural, modal, close, toast, show, route, state: S, vault } = c;
  const V = () => vault(), $ = s => document.querySelector(s), today = () => dayKey(new Date());
  const iconBtn = (i, label, a, id) => `<button type="button" class="iconbtn" aria-label="${label}" title="${label}" ${act(a, id)}>${icon(i, 18)}</button>`;
  const foot = (text, i = 'check') => `<span class="small err" id="oerr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon(i)}${text}</button></div>`;
  const bad = t => { $('#oerr').textContent = t; };
  async function ask(url, who) {
    let r; try { r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { throw new Error(navigator.onLine ? `${who} не відповідає` : 'Немає інтернету'); }
    if (r.status === 429) throw new Error(`${who} просить зачекати. Спробуй за кілька хвилин`);
    if (!r.ok) throw new Error(`${who}: помилка ${r.status}`);
    return r.json();
  }

  // ---------- Погода ----------
  let W = null, wOf = null, wBusy = false;
  async function sync() {
    const s = V()?.s, p = V()?.settings.place; if (!s || !p || wBusy || document.hidden) return;
    const key = `${p.lat},${p.lon}`;
    if (wOf !== s) { W = await s.cacheGet('weather') || null; wOf = s; if (W) paint(); }
    if (W?.key === key && Date.now() - W.at < (W.error ? 5 : 30) * 6e4) return;
    wBusy = true; let next;
    try { const x = await ask(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m&wind_speed_unit=ms&timezone=auto&forecast_days=2`, 'Погода'); next = { key, at: Date.now(), now: x.current, hours: x.hourly.time.map((t, i) => ({ t, temp: x.hourly.temperature_2m[i], p: x.hourly.precipitation_probability?.[i] ?? 0, mm: x.hourly.precipitation[i] || 0, code: x.hourly.weather_code[i], wind: x.hourly.wind_speed_10m[i] })) }; }
    catch (e) { next = { ...(W?.key === key ? W : { key, hours: [] }), at: Date.now(), error: e.message }; }
    wBusy = false; if (V()?.s !== s) return; W = next; await s.cachePut('weather', W); paint();
  }
  const paint = () => { const b = $('#weather'); if (b) b.outerHTML = weatherCard(); };
  // Найдовше вікно до 22:00, коли сухо, не дуже вітряно й не люто холодно
  function windowOf(hours) {
    const ok = h => h.p < 35 && h.mm < .2 && h.wind < 10 && h.temp > -10; let best = [], run = [];
    for (const h of hours) { if (ok(h)) run.push(h); else run = []; if (run.length > best.length) best = [...run]; }
    return best;
  }
  function weatherCard() {
    const p = V().settings.place, wrap = (body, right = '') => card('cloud-sun', p ? esc(p.name) : 'Погода', body, right).replace('<section class="card"', '<section class="card" id="weather"');
    if (!p) return wrap(`<span class="t2">Вкажи місто, і тут буде погода${S().home.glovo ? ' та найкращі години для зміни' : ''}.</span><div class="row">${btn('Вказати місто', 'map-pin', 'secondary', 'place')}</div>`);
    const edit = iconBtn('map-pin', 'Змінити місто', 'place'), w = W?.key === `${p.lat},${p.lon}` && wOf === V().s ? W : null;
    if (!w?.now) return wrap(w?.error ? `<span class="small warn">${esc(w.error)}</span>` : quiet('Дивлюся у вікно'), edit);
    const d = new Date(), stamp = `${today()}T${String(d.getHours()).padStart(2, '0')}`, from = w.hours.filter(h => h.t.slice(0, 13) >= stamp), next = from.slice(0, 8), [name, i] = sky(w.now.weather_code, !w.now.is_day), deg = n => `${Math.round(n)}°`.replace('-', '−');
    let day = from.filter(h => h.t.startsWith(today()) && +h.t.slice(11, 13) >= 8 && +h.t.slice(11, 13) < 22), when = 'сьогодні'; if (day.length < 2) { day = from.filter(h => !h.t.startsWith(today()) && +h.t.slice(11, 13) >= 8 && +h.t.slice(11, 13) < 22); when = 'завтра'; }
    const best = windowOf(day), hour = (h, n = 0) => `${+h.t.slice(11, 13) + n}:00`, tip = !S().home.glovo || !day.length ? '' : best.length < 2 ? `${when === 'сьогодні' ? 'Сьогодні' : 'Завтра'} для зміни мокро, вітряно або холодно` : best.length === day.length ? `Для зміни ${when} добре весь день` : `Для зміни ${when} найкраще ${hour(best[0])}–${hour(best[best.length - 1], 1)}`;
    return wrap(`<div class="wnow">${icon(i + '!', 44)}<span class="sumbig">${deg(w.now.temperature_2m)}</span><span class="col f" style="gap:0"><span class="strong">${name}</span><span class="small t2">Відчувається як ${deg(w.now.apparent_temperature)}, вітер&nbsp;${Math.round(w.now.wind_speed_10m)}&nbsp;м/с</span></span></div>
      <div class="whours">${next.map(h => { const [n, ic] = sky(h.code, +h.t.slice(11, 13) < 6 || +h.t.slice(11, 13) > 20); return `<span title="${n}, опади ${h.p}%"><span class="small t2">${+h.t.slice(11, 13)}</span>${icon(ic, 18)}<span class="small strong">${deg(h.temp)}</span><i style="opacity:${Math.max(.08, h.p / 100)}"></i></span>`; }).join('')}</div>
      ${tip ? `<span class="row g8 wtip">${icon(best.length < 2 ? 'umbrella' : 'moped', 18)}<span>${tip}</span></span>` : ''}<a class="small t2" href="https://open-meteo.com/" target="_blank" rel="noreferrer noopener">${w.error ? esc(w.error) : 'Дані Open-Meteo'}</a>`, edit);
  }

  // ---------- Посилання ----------
  const links = () => (Array.isArray(V().settings.links) ? V().settings.links : []).filter(l => /^https:\/\//.test(l.url));
  const logo = url => { try { const h = new URL(url).hostname.replace(/^www\./, ''), k = LOGOS[h] || LOGOS[h.split('.').slice(-2).join('.')]; return k ? k + '-logo' : 'globe'; } catch { return 'globe'; } };
  function linksCard() {
    const l = links();
    return card('link', 'Швидкі посилання', l.length ? `<div class="linkgrid">${l.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noreferrer noopener" title="${esc(x.name)}">${icon(logo(x.url), 24)}<span class="small cut">${esc(x.name)}</span></a>`).join('')}</div>` : `<div class="picks">${READY.map(([n, u], i) => `<button type="button" class="pill add" ${act('linkadd', i)}>${icon(logo(u), 16)}${n}</button>`).join('')}</div>`, iconBtn(l.length ? 'pencil-simple' : 'plus', l.length ? 'Змінити посилання' : 'Додати своє', 'linkedit'));
  }

  // ---------- Полиця ----------
  const shelfRow = x => `<div class="item thing">${icon(KINDS[x.kind] || 'star', 20)}<span class="col f" style="gap:0"><span class="strong">${esc(x.name)}</span><span class="small t2">${[x.rate ? '★'.repeat(x.rate) + '☆'.repeat(5 - x.rate) : '', esc(x.note || '')].filter(Boolean).join(' ') || x.kind}</span></span>${x.at === 'Готово' ? '' : `<button type="button" class="pill" ${act('shelfgo', x.id)}>${x.at === 'Хочу' ? 'Почати' : 'Готово'}</button>`}${iconBtn('x', 'Прибрати', 'shelfdel', x.id)}</div>`;
  function shelfCard() {
    const l = V().watchlist(), now = l.filter(x => x.at === 'Зараз'), want = l.filter(x => x.at === 'Хочу');
    return card('books', 'Полиця', `${now.length ? `<div class="rows">${now.slice(0, 4).map(shelfRow).join('')}</div>` : quiet(want.length ? 'Зараз нічого не дивишся й не читаєш' : 'Фільми, серіали, книги, ігри та музика, які хочеться не забути')}<div class="row g8 wrap">${btn('Додати', 'plus', 'secondary', 'shelfadd')}${want.length ? btn('Вибери за мене', 'dice-five', 'secondary', 'shelfpick') : ''}</div>`, `<a class="small t2" href="#/shelf">${l.length ? `Усе, ${l.length}` : 'Відкрити'}</a>`);
  }
  function shelfPage() {
    const all = V().watchlist(), kind = S().shelf || '', l = all.filter(x => !kind || x.kind === kind);
    return `<header class="row between g24 head"><div class="col f"><h1 class="display">Полиця</h1><span class="t2">${all.length ? `${plural(all.length, 'річ', 'речі', 'речей')}, з них завершено ${all.filter(x => x.at === 'Готово').length}` : 'Поки порожня'}</span></div><div class="row g8">${all.some(x => x.at === 'Хочу') ? btn('Вибери за мене', 'dice-five', 'secondary', 'shelfpick') : ''}${btn('Додати', 'plus', 'accent', 'shelfadd')}</div></header>
      <div class="picks">${[['', 'Усе'], ...Object.entries(MANY)].map(([k, n]) => `<button type="button" class="pill" aria-checked="${kind === k}" ${act('shelfkind', k)}>${n}</button>`).join('')}</div>
      <div class="trio">${['Хочу', 'Зараз', 'Готово'].map(at => { const x = l.filter(i => i.at === at); return card({ Хочу: 'star', Зараз: 'eye', Готово: 'check-circle' }[at], at, x.length ? `<div class="rows">${(at === 'Готово' ? x.reverse() : x).map(shelfRow).join('')}</div>` : quiet('Порожньо'), x.length ? `<span class="n">${x.length}</span>` : ''); }).join('')}</div>`;
  }

  // ---------- Кроляча нора ----------
  const dull = /(село|селище|комуна|муніципалітет|присілок|річка|астероїд|футболіст|вид .{0,30}родини|рід .{0,30}родини|значення:$)/i;
  const page = p => ({ title: p.title, url: p.fullurl, text: (p.extract || '').replace(/\s+/g, ' ').trim(), img: /^https:\/\/upload\.wikimedia\.org\//.test(p.thumbnail?.source || '') ? p.thumbnail.source : '' });
  const wiki = async q => (await ask(WIKI + q, 'Вікіпедія')).query?.pages || [];
  const good = l => l.filter(p => !p.missing && !p.pageprops?.disambiguation && (p.extract || '').length > 160).map(page);
  const mix = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Три повороти: випадкові посилання зі статті, про які є що почитати
  async function turns(title) {
    const [p] = await wiki(`&titles=${encodeURIComponent(title)}&prop=links&plnamespace=0&pllimit=500`), seen = new Set((S().hole?.trail || []).map(x => x.title)), l = mix((p?.links || []).map(x => x.title).filter(t => t !== title && !seen.has(t) && !/^\d|століття|^(Список|ISBN|VIAF|GND)|\bрік\b/i.test(t))).slice(0, 20);
    if (!l.length) return [];
    return good(await wiki(`&titles=${l.map(encodeURIComponent).join('|')}&redirects=1${INTRO}`)).filter(x => !seen.has(x.title)).sort((a, b) => dull.test(a.text.slice(0, 160)) - dull.test(b.text.slice(0, 160))).slice(0, 3).map(({ title, text }) => ({ title, text: text.slice(0, 90) }));
  }
  async function enter(p, fresh) { if (!p) throw new Error('Нічого цікавого не знайшлося. Спробуй інакше'); const h = fresh || !S().hole ? { trail: [] } : S().hole; S().hole = { trail: [...h.trail, p], next: [], saved: false }; await show(); try { S().hole.next = await turns(p.title); } catch (e) { toast(e.message, true); } await show(); }
  function holeCard() {
    const h = S().hole, now = h?.trail[h.trail.length - 1];
    if (!now) return card('path', 'Кроляча нора', `<span class="t2">Відкрий одну статтю й іди далі поворотами. Маршрут можна зберегти.</span><form data-life="hole" class="addrow"><input class="input f" id="o-hole" autocomplete="off" maxlength="80" aria-label="Тема" placeholder="Про що цікаво зараз?"><button class="btn secondary" aria-label="Почати з цієї теми">${icon('arrow-right')}</button></form><div class="row">${btn('Куди завгодно', 'dice-five', 'secondary', 'holerandom')}</div>`);
    return card('path', 'Кроляча нора', `${h.trail.length > 1 ? `<span class="small t2 trail">${h.trail.map(x => esc(x.title)).join(' → ')}</span>` : ''}<article class="wikiart">${now.img ? `<img src="${esc(now.img)}" alt="" referrerpolicy="no-referrer">` : ''}<div class="col f" style="gap:6px"><a class="h3" href="${esc(now.url)}" target="_blank" rel="noreferrer noopener">${esc(now.title)}</a><p class="t2 wikitext">${esc(now.text)}</p></div></article>
      ${h.next.length ? `<span class="label t2">Куди далі?</span><div class="turns">${h.next.map((x, i) => `<button type="button" ${act('holego', i)}><span class="strong cut2">${esc(x.title)}</span><span class="small t2 cut2">${esc(x.text)}</span></button>`).join('')}</div>` : ''}<div class="row between wrap"><div class="row g8 wrap">${h.saved ? '<span class="small t2">Маршрут збережено</span>' : btn('Зберегти маршрут', 'check', 'secondary', 'holesave')}${btn('Вийти', '', 'secondary', 'holeout')}</div><span class="small t2">Вікіпедія, CC BY-SA</span></div>`, iconBtn('dice-five', 'Інша стаття', 'holerandom'));
  }

  const save = p => V().saveSettings(p), item = id => V().watchlist().find(x => x.id === id);
  const actions = {
    place: () => modal(`<h2 class="h2">Звідки дивимось у вікно?</h2><form data-life="place" class="stack"><input class="input" id="o-place" aria-label="Місто" autocomplete="off" maxlength="60" placeholder="Місто" value="${esc(V().settings.place?.name || '')}"><span class="small t2">Сервіс погоди отримає лише приблизні координати міста, без твого імені</span><div id="o-found" class="rows" style="margin:0"></div>${foot('Знайти', 'magnifying-glass')}</form>`),
    placeset: async v => { await save({ place: JSON.parse(v) }); close(); await show(); },
    linkadd: async i => { const [name, url] = READY[i]; await save({ links: [...links(), { name, url }] }); await show(); },
    linkedit: () => modal(`<h2 class="h2">Швидкі посилання</h2><p class="t2">Одне на рядок: назва, а потім адреса.</p><form data-life="links" class="stack"><textarea class="input" rows="8" id="o-links" aria-label="Посилання" spellcheck="false" placeholder="Мій канал https://youtube.com/…">${esc((links().length ? links() : []).map(l => `${l.name} ${l.url}`).join('\n'))}</textarea>${foot('Зберегти')}</form>`),
    shelfkind: async k => { S().shelf = k; await show(); },
    shelfadd: () => modal(`<h2 class="h2">Що на полицю?</h2><form data-life="shelf" class="stack"><input class="input" id="o-name" aria-label="Назва" autocomplete="off" maxlength="120" placeholder="Назва"><div class="picks" role="radiogroup" aria-label="Що це">${Object.keys(KINDS).map((k, i) => `<label class="pill radio"><input type="radio" name="kind" value="${k}"${k === (S().shelf || 'фільм') ? ' checked' : ''}>${icon(KINDS[k], 16)}${k}</label>`).join('')}</div><label class="remember small"><input type="checkbox" id="o-now"> Уже почато</label>${foot('Поставити', 'plus')}</form>`),
    shelfgo: async id => { const x = item(id); if (!x) return show(); if (x.at === 'Хочу') { await V().moveShelf(id, 'Зараз'); toast('Приємного!'); return show(); } modal(`<h2 class="h2">${esc(x.name)}</h2><form data-life="rate" data-id="${esc(id)}" class="stack"><div class="picks" role="radiogroup" aria-label="Оцінка">${[1, 2, 3, 4, 5].map(n => `<label class="pill radio"><input type="radio" name="rate" value="${n}"${n === 4 ? ' checked' : ''}>${n} ★</label>`).join('')}</div><input class="input" id="o-note" aria-label="Враження" autocomplete="off" maxlength="200" placeholder="Одна думка, яка лишилася">${foot('Завершити')}</form>`); },
    shelfdel: async id => { if (S().shelfdel !== id) { S().shelfdel = id; return toast('Натисни ще раз, щоб прибрати з полиці', true); } await V().moveShelf(id, null); await show(); },
    shelfpick: () => { const l = V().watchlist().filter(x => x.at === 'Хочу' && (!S().shelf || route().page !== 'shelf' || x.kind === S().shelf)), x = l[Math.floor(Math.random() * l.length)]; if (!x) return toast('Тут ще немає з чого вибирати', true); modal(`<span class="t2">Сьогодні це</span><h2 class="display">${esc(x.name)}</h2><span class="row g8 t2">${icon(KINDS[x.kind] || 'star')}${x.kind}</span><div class="row g8" style="justify-content:flex-end">${btn('Інше', 'dice-five', 'secondary', 'shelfpick')}${btn('Почати', 'check', 'accent', 'shelfstart', x.id)}</div>`); },
    shelfstart: async id => { await V().moveShelf(id, 'Зараз'); close(); toast('Приємного!'); await show(); },
    holerandom: async () => { const l = good(await wiki(`&generator=random&grnnamespace=0&grnlimit=20${INTRO}`)); await enter(l.filter(p => !dull.test(p.text.slice(0, 160))).sort((a, b) => b.text.length - a.text.length)[0] || l[0], true); },
    holego: async i => { const t = S().hole.next[i].title; await enter(good(await wiki(`&titles=${encodeURIComponent(t)}&redirects=1${INTRO}`))[0]); },
    holesave: async () => { const h = S().hole; await V().saveTrail(h.trail); h.saved = true; toast('Маршрут у нотатці «Кролячі нори»'); await show(); },
    holeout: async () => { S().hole = null; await show(); },
  };
  const forms = {
    place: async () => { const n = $('#o-place').value.trim(); if (n.length < 2) return bad('Напиши назву міста'); let x; try { x = await ask(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(n)}&count=5&language=uk&format=json`, 'Погода'); } catch (e) { return bad(e.message); } const l = x.results || []; $('#o-found').innerHTML = l.map(r => `<button type="button" class="item" style="width:100%" ${act('placeset', JSON.stringify({ name: r.name, lat: Math.round(r.latitude * 10) / 10, lon: Math.round(r.longitude * 10) / 10 }))}>${icon('map-pin')}<span class="col f" style="gap:0;text-align:left"><span class="strong">${esc(r.name)}</span><span class="small t2">${esc([r.admin1, r.country].filter(Boolean).join(', '))}</span></span></button>`).join(''); bad(l.length ? '' : 'Такого міста не знайшов'); },
    links: async () => { const out = []; for (const row of $('#o-links').value.split('\n').map(x => x.trim()).filter(Boolean)) { const m = /^(.*?)\s*((?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?:[/?#]\S*)?)$/u.exec(row); let u; try { u = new URL(m[2].replace(/^(?:http:\/\/)?(?!https:)/, 'https://')); } catch { return bad(`Не бачу адреси тут: «${row.slice(0, 40)}»`); } out.push({ name: (m[1] || u.hostname.replace(/^www\./, '')).slice(0, 40), url: u.href }); } if (out.length > 24) return bad('Залиш не більше 24'); await save({ links: out }); close(); await show(); },
    shelf: async f => { const n = $('#o-name').value.replace(/[|\s]+/g, ' ').trim(); if (!n) return bad('Напиши назву'); if (V().watchlist().some(x => x.name.toLowerCase() === n.toLowerCase())) return bad('Це вже на полиці'); await V().addShelf(f.elements.kind.value, n, $('#o-now').checked ? 'Зараз' : 'Хочу'); close(); toast('Поставлено на полицю'); await show(); },
    rate: async f => { await V().moveShelf(f.dataset.id, 'Готово', +f.elements.rate.value, $('#o-note').value); close(); toast('Готово!'); await show(); },
    hole: async () => { const q = $('#o-hole').value.trim(); if (!q) return $('#o-hole').focus(); const l = good(await wiki(`&generator=search&gsrnamespace=0&gsrlimit=8&gsrsearch=${encodeURIComponent(q.replace(/[?!.,«»"]/g, ' '))}${INTRO}`).then(p => p.sort((a, b) => a.index - b.index))); await enter(l[0], true); },
  };
  return { sync, weatherCard, linksCard, shelfCard, shelfPage, holeCard, actions, forms };
}
