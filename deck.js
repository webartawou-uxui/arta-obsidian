// Колода викликів: щодня три закриті карти, відкрити можна одну. Стан живе в приватних налаштуваннях сховища
import { esc } from './md.js';
import { dayKey } from './util.js';

const SUITS = { око: ['Око', 'eye', '--info'], канал: ['Канал', 'video-camera', '--hot'], тіло: ['Тіло', 'person-simple-run', '--mint'], розум: ['Розум', 'brain', '--lilac'], тиша: ['Тиша', 'leaf', '--sea'], умова: ['Умова на день', 'shuffle', '--warn'], моя: ['Моя карта', 'sparkle', '--wink'] };
// [код, масть, текст, хвилини, золота]. Код не міняти: за ним альбом пам'ятає зібране
const CARDS = [
  ['e1', 'око', 'Сфотографуй три цікаві шрифти навколо'], ['e2', 'око', 'Перемалюй іконку, якою користуєшся щодня', 15], ['e3', 'око', 'Знайди незручну кнопку в застосунку й придумай кращу', 10], ['e4', 'око', 'Збери палітру з однієї фотографії', 10], ['e5', 'око', 'Розбери, чому подобається одна сторінка: сітка, шрифт, відступи', 15], ['e6', 'око', 'Зроби той самий екран удвічі простішим', 20], ['e7', 'око', 'Намалюй десять квадратів, і щоб жоден не був схожий на інший', 10],
  ['c1', 'канал', 'Вигадай п\'ять назв для відео, яке ще не зняте', 10], ['c2', 'канал', 'Напиши перше речення, після якого не закриють відео', 10], ['c3', 'канал', 'Розбери перші 30 секунд улюбленого відео', 10], ['c4', 'канал', 'Намалюй три обкладинки олівцем', 15], ['c5', 'канал', 'Запиши голосом одну думку без підготовки', 5], ['c6', 'канал', 'Знайди одне дослідження для майбутнього випуску', 20], ['c7', 'канал', 'Викинь із сценарію одне зайве речення'],
  ['b1', 'тіло', 'Пройдися новою дорогою', 20], ['b2', 'тіло', 'Розтягнися', 10], ['b3', 'тіло', 'Зроби 50 присідань, можна частинами'], ['b4', 'тіло', 'Підкинь м\'яч 100 разів і не впусти'], ['b5', 'тіло', 'Постій у планці тричі, скільки зможеш'], ['b6', 'тіло', 'Випий склянку води просто зараз'], ['b7', 'тіло', 'Вийди сходами, а не ліфтом'],
  ['m1', 'розум', 'Поясни складну річ так, щоб зрозуміла дитина', 10], ['m2', 'розум', 'Прочитай випадкову нотатку й допиши один рядок', 5], ['m3', 'розум', 'Запиши думку, у якій можеш помилятися', 10], ['m4', 'розум', 'Вивчи десять слів будь-якої мови', 15], ['m5', 'розум', 'Знайди спільне між двома речами на столі', 5], ['m6', 'розум', 'Постав питання, на яке не відповість пошук'], ['m7', 'розум', 'Розберися, як працює одна річ у кімнаті', 15],
  ['q1', 'тиша', 'Поклади телефон в іншу кімнату', 30], ['q2', 'тиша', 'Послухай альбом і більше нічого не роби', 30], ['q3', 'тиша', 'Подивися у вікно й нічого не вирішуй', 5], ['q4', 'тиша', 'Прибери одну шухляду чи папку', 15], ['q5', 'тиша', 'Напиши людині, якій давно не писалося'], ['q6', 'тиша', 'Видали десять зайвих фото'], ['q7', 'тиша', 'Поїж без екрана'],
  ['r1', 'умова', 'Сьогодні лише чорно-білий дизайн'], ['r2', 'умова', 'Кожну думку записуй одним реченням'], ['r3', 'умова', 'Найважче роби першим'], ['r4', 'умова', 'Жодних коротких відео до вечора'], ['r5', 'умова', 'Перш ніж погодитися, порахуй до десяти'], ['r6', 'умова', 'Усе, що займе дві хвилини, роби одразу'], ['r7', 'умова', 'Тричі за день запитай «а чому так?»'],
  ['g1', 'око', 'Зроби постер від нуля до готового', 60, 1], ['g2', 'око', 'Перероби екран у стилі дизайнера, який подобається', 60, 1], ['g3', 'канал', 'Зніми й змонтуй відео на 30 секунд', 60, 1], ['g4', 'канал', 'Напиши сценарій за один підхід', 60, 1], ['g5', 'тіло', 'Тренування, якого ще не було', 60, 1], ['g6', 'розум', 'Вивчи нову тему й поясни її в нотатці', 60, 1], ['g7', 'тиша', 'Пів дня без соцмереж', 0, 1], ['g8', 'умова', 'Зроби сьогодні те, що відкладається найдовше', 0, 1],
].map(([id, suit, text, min = 0, gold = 0]) => ({ id, suit, text, min, gold }));

const KEY = 'arta-deck-end', MAX = 30;
function dice(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }

export function deck(c) {
  const { icon, btn, act, card, quiet, plural, toast, show, vault } = c;
  const V = () => vault(), $ = s => document.querySelector(s), today = () => dayKey(new Date());
  const own = () => (Array.isArray(D().own) ? D().own : []).map(x => ({ ...x, suit: 'моя', min: 0, gold: 0 }));
  const D = () => V().settings.deck || {}, all = () => [...CARDS, ...own()], find = id => all().find(x => x.id === id), got = () => D().got || {};
  const now = () => { const d = D(); return d.day === today() ? d : { ...d, day: today(), id: null, end: null, again: false }; };
  const save = p => V().saveSettings({ deck: { ...now(), ...p } });
  // Одна й та сама трійка на всіх пристроях, поки не настане новий день. Недавні карти не повторюються
  function deal() {
    const d = now(), r = dice(today() + (d.again ? '+' : '')), last = new Set(d.last || []), pool = all().filter(x => !x.gold && !last.has(x.id)), out = [], suits = [...new Set(pool.map(x => x.suit))];
    while (out.length < 3 && suits.length) { const s = suits.splice(Math.floor(r() * suits.length), 1)[0], l = pool.filter(x => x.suit === s); out.push(l[Math.floor(r() * l.length)]); }
    if (r() < .18) { const g = CARDS.filter(x => x.gold && !last.has(x.id)); out[Math.floor(r() * out.length)] = g[Math.floor(r() * g.length)]; }
    return out;
  }
  const face = x => { const [name, i, color] = SUITS[x.suit]; return `<span class="crd${x.gold ? ' gold' : ''}" style="--suit:var(${color})"><span class="crdtop">${icon(x.gold ? 'crown-simple!' : i + '!', 20)}<span class="small">${x.gold ? `Золота · ${name}` : name}</span></span><span class="crdtext">${esc(x.text)}</span><span class="small t2">${x.min ? `${x.min} хв` : x.suit === 'умова' ? 'Діє до вечора' : 'Коли зручно'}</span></span>`; };
  const shirt = () => `<span class="crd shirt"><svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M26.5 8.5 46.5 29.5 26.5 50.5 6.5 29.5zM26.5 22 19 29.5 26.5 37 34 29.5zM41.5 8.5h11v42h-11z"/></svg></span>`;
  const count = () => { const n = Object.keys(got()).filter(find).length; return [n, all().length]; };
  const end = () => +localStorage.getItem(KEY) || 0, left = () => Math.max(0, Math.ceil((end() - Date.now()) / 1000)), mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  setInterval(() => { const el = $('#deckclock'); if (!end() || !V()) return; if (left()) { if (el) el.textContent = mmss(left()); return; } localStorage.removeItem(KEY); toast('Час вийшов. Як воно?'); if (el) el.textContent = '0:00'; }, 500);

  function homeCard() {
    const d = now(), x = d.id && find(d.id), [n, of] = count(), link = `<a class="small t2" href="#/deck">Альбом, ${n} із ${of}</a>`;
    if (!x) return card('cards-three', 'Колода викликів', `<span class="t2">${d.again ? 'Нова трійка. Цього разу без обміну.' : 'Вибери одну. Що під іншими, не дізнаєшся.'}</span><div class="hand">${[0, 1, 2].map(i => `<button type="button" class="flip" aria-label="Відкрити карту ${i + 1}" ${act('deckopen', i)}><span class="flipin">${shirt()}<span class="crdback"></span></span></button>`).join('')}</div>`, link);
    const t = end() && left();
    return card('cards-three', 'Колода викликів', `<div class="drawn">${face(x)}<div class="col f g12">${d.end === 'done' ? `<span class="h3">Виклик прийнято й виконано</span><span class="t2">Карта в альбомі${got()[x.id] > 1 ? `, уже ${got()[x.id]}-й раз` : ''}. Нова трійка завтра.</span>` : `${x.min ? `<div class="row g12">${t ? `<span class="sumbig" id="deckclock">${mmss(t)}</span>${btn('Зупинити', '', 'secondary', 'deckstop')}` : btn(`Запустити ${x.min} хв`, 'timer', 'secondary', 'deckstart')}</div>` : ''}<form data-deck="done" class="col g12"><input class="input" id="d-note" maxlength="200" autocomplete="off" aria-label="Що вийшло" placeholder="Що вийшло? Можна не писати"><div class="row g8 wrap"><button class="btn accent">${icon('check')}Зроблено</button>${d.again ? '' : btn('Обміняти', 'shuffle', 'secondary', 'deckswap')}</div></form>`}</div></div>`, link);
  }
  function page() {
    const [n, of] = count(), g = got();
    return `<header class="row between g24 head arr"><div class="col f"><h1 class="display">Альбом карт</h1><span class="t2">Зібрано ${n} із ${of}. Решта лежить сорочкою догори, поки не виконаєш</span></div><a class="btn secondary" href="#/">${icon('cards-three')}До сьогоднішньої</a></header>
      ${[['золоті', 'Золоті', 'crown-simple', CARDS.filter(x => x.gold)], ...Object.entries(SUITS).filter(([k]) => k !== 'моя').map(([k, v]) => [k, v[0], v[1], CARDS.filter(x => x.suit === k && !x.gold)])].map(([, name, i, l]) => card(i, name, `<div class="album">${l.map(x => g[x.id] ? `<div class="owned">${face(x)}${g[x.id] > 1 ? `<span class="n">×${g[x.id]}</span>` : ''}</div>` : shirt()).join('')}</div>`, `<span class="small t2">${l.filter(x => g[x.id]).length} із ${l.length}</span>`)).join('')}
      ${card('sparkle', 'Мої карти', `<span class="t2">Допиши свої виклики, і вони замішаються в колоду.</span><form data-deck="own" class="addrow"><input class="input f" id="d-own" maxlength="90" autocomplete="off" aria-label="Новий виклик" placeholder="Наприклад: зіграти партію в шахи"><button class="btn secondary" aria-label="Додати карту">${icon('plus')}</button></form>${own().length ? `<div class="rows">${own().map(x => `<div class="item thing">${icon('sparkle', 20)}<span class="strong f">${esc(x.text)}</span>${g[x.id] ? `<span class="small t2">×${g[x.id]}</span>` : ''}<button type="button" class="iconbtn" aria-label="Прибрати карту" title="Прибрати" ${act('deckdrop', x.id)}>${icon('x', 18)}</button></div>`).join('')}</div>` : quiet('Своїх карт ще немає')}`, own().length ? `<span class="n">${own().length}</span>` : '')}`;
  }
  const actions = {
    deckopen: async (i, el) => { if (now().id) return show(); const x = deal()[i]; if (!x) return; el.querySelector('.crdback').innerHTML = face(x); el.classList.add('open'); el.parentElement.classList.add('picked'); localStorage.removeItem(KEY); await Promise.all([save({ id: x.id, end: null, last: [x.id, ...(now().last || []).filter(y => y !== x.id)].slice(0, MAX) }), new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : 1100))]); await show(); },
    deckswap: async () => { localStorage.removeItem(KEY); await save({ id: null, end: null, again: true }); await show(); },
    deckstart: async () => { const x = find(now().id); if (x?.min) localStorage.setItem(KEY, Date.now() + x.min * 6e4); await show(); },
    deckstop: async () => { localStorage.removeItem(KEY); await show(); },
    deckdrop: async id => { const o = own().find(x => x.id === id); await save({ own: (D().own || []).filter(x => x.id !== id), ...(now().id === id ? { id: null } : {}) }); toast(`Прибрано: «${o?.text || ''}»`); await show(); },
  };
  const forms = {
    done: async () => { const d = now(), x = find(d.id), note = $('#d-note').value.trim(); if (!x || d.end) return show(); await V().addDone(`Виклик: ${x.text}${note ? `. ${note}` : ''}`); await save({ end: 'done', got: { ...got(), [x.id]: (got()[x.id] || 0) + 1 } }); localStorage.removeItem(KEY); toast(x.gold ? 'Золота карта в альбомі!' : 'Є! Карта в альбомі'); await show(); },
    own: async () => { const t = $('#d-own').value.replace(/\s+/g, ' ').trim(), l = D().own || []; if (!t) return $('#d-own').focus(); if (all().some(x => x.text.toLowerCase() === t.toLowerCase())) return toast('Така карта вже є', true); if (l.length >= 40) return toast('Сорока своїх карт досить', true); await save({ own: [...l, { id: 'o' + Date.now().toString(36), text: t }] }); toast('Замішано в колоду'); await show(); },
  };
  return { homeCard, page, actions, forms };
}
