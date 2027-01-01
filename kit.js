// UI-лабораторія: один скелет компонентів, а характер задають кілька правил
import { esc } from './md.js';

const BASE = { name: '', accent: '#b7ff5a', dark: true, fill: 'solid', r: 10, h: 44, px: 20, bw: 1, shadow: 'none', font: 'manrope', fw: 600, caps: false, gap: 12, tint: 0, fs: 15, track: 0, dur: 150, lift: 0, press: 2, label: 'Кнопка', ic: 'none' };
const STYLES = [
  ['Мій', { ...BASE }],
  ['М\'який', { ...BASE, accent: '#6c5ce7', dark: false, r: 18, h: 48, px: 24, bw: 0, shadow: 'soft', gap: 16 }],
  ['Брутальний', { ...BASE, accent: '#ffd400', dark: false, r: 0, h: 48, px: 22, bw: 3, shadow: 'hard', font: 'geologica', fw: 800 }],
  ['Строгий', { ...BASE, accent: '#1f4fd8', dark: false, r: 4, h: 40, px: 16, bw: 1, font: 'system', fw: 500, gap: 10 }],
  ['Пігулка', { ...BASE, accent: '#ff4d6d', dark: false, r: 32, h: 48, px: 28, bw: 0, fill: 'solid', gap: 14 }],
  ['Термінал', { ...BASE, accent: '#39ff88', r: 0, h: 40, px: 16, bw: 1, fill: 'outline', font: 'mono', fw: 500, caps: true }],
  ['Сяйво', { ...BASE, accent: '#7aa2ff', r: 14, h: 46, px: 22, bw: 1, fill: 'gradient', shadow: 'glow' }],
  ['Журнальний', { ...BASE, accent: '#8c2f1b', dark: false, r: 2, h: 44, px: 20, bw: 1, fill: 'tonal', font: 'serif', fw: 600, gap: 14 }],
];
const FONTS = { manrope: ['Manrope', 'Manrope, sans-serif'], geologica: ['Geologica', 'Geologica, sans-serif'], system: ['Системний', 'system-ui, sans-serif'], serif: ['Із зарубками', 'Georgia, serif'], mono: ['Моноширинний', 'ui-monospace, Consolas, monospace'] };
const FILLS = { solid: 'Суцільна', tonal: 'Тональна', outline: 'Контур', gradient: 'Градієнт' }, SHADOWS = { none: 'Немає', soft: 'М\'яка', hard: 'Зсунута', glow: 'Сяйво' }, ICONS = { none: 'Немає', check: 'Галочка', plus: 'Плюс', 'arrow-right': 'Стрілка', heart: 'Серце', play: 'Плей', 'magnifying-glass': 'Лупа' };
// Назва, від, до, крок, одиниця
const SIZES = { r: ['Заокруглення', 0, 32, 1, ''], h: ['Висота', 28, 64, 1, ''], px: ['Поля збоку', 8, 40, 1, ''], bw: ['Рамка', 0, 4, 1, ''], gap: ['Відступи', 4, 24, 2, ''], fw: ['Жирність', 400, 800, 100, ''], fs: ['Розмір', 12, 20, 1, ''], track: ['Розрядка', -2, 12, 1, '%'], tint: ['Відтінок тла', 0, 100, 5, '%'], dur: ['Плавність', 0, 500, 50, ' мс'], lift: ['Підйом', 0, 6, 1, ''], press: ['Стиск', 0, 10, 1, '%'] }, KEY = 'arta-kit';
// Теми міняють лише колір, форма лишається
const THEMES = [['Лайм', '#b7ff5a', true, 0], ['Матча', '#4b7a3b', false, 60], ['Графіт', '#1d2738', false, 50], ['Індиго', '#3b66f0', false, 45], ['Пісковик', '#b84a26', false, 55], ['Мальва', '#9a4f8c', false, 50], ['Глибока м\'ята', '#2dd4a7', true, 70], ['Мідь', '#ff9457', true, 55], ['Бузок', '#b9a2ff', true, 60], ['Вишня', '#d11a4a', false, 30]];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }, blend = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
const ink = bg => ratio(bg, '#ffffff') >= ratio(bg, '#111111') ? '#ffffff' : '#111111';
const clean = t => { const o = { ...BASE }; if (!t || typeof t !== 'object') return o; if (/^#[0-9a-f]{6}$/i.test(t.accent)) o.accent = t.accent.toLowerCase(); o.dark = !!t.dark; o.caps = !!t.caps; if (FONTS[t.font]) o.font = t.font; if (FILLS[t.fill]) o.fill = t.fill; if (SHADOWS[t.shadow]) o.shadow = t.shadow; for (const [k, [, a, b]] of Object.entries(SIZES)) if (Number.isFinite(t[k])) o[k] = Math.max(a, Math.min(b, t[k])); if (ICONS[t.ic]) o.ic = t.ic; if (typeof t.label === 'string') o.label = t.label.slice(0, 24); o.name = String(t.name || '').slice(0, 40); return o; };

// З кількох правил виводиться все інше: фони, рамки, стани
function tokens(t) {
  const n = t.tint / 100, bg = t.dark ? blend('#121212', t.accent, n * .09) : blend('#ffffff', t.accent, n * .05), text = t.dark ? blend('#f2f2f2', t.accent, n * .1) : blend('#161616', t.accent, n * .2), away = t.dark ? '#ffffff' : '#000000', hard = t.shadow === 'hard';
  const face = t.fill === 'solid' || t.fill === 'gradient' ? t.accent : t.fill === 'tonal' ? blend(bg, t.accent, .2) : bg; let label = t.fill === 'solid' || t.fill === 'gradient' ? ink(t.accent) : t.accent;
  if (t.fill === 'tonal' || t.fill === 'outline') for (let i = 0; i < 12 && ratio(label, face) < 4.5; i++) label = blend(label, away, .12);
  const g2 = blend(t.accent, ink(t.accent) === '#ffffff' ? '#000000' : '#ffffff', .22), line = hard ? text : blend(bg, text, .2);
  return { bg, text, muted: blend(text, bg, .38), surface: blend(bg, n ? blend(text, t.accent, n) : text, t.dark ? .07 : .04), soft: blend(bg, t.accent, .2), line, accent: t.accent, face, label, hover: blend(face, ink(face) === '#ffffff' && t.fill !== 'outline' ? '#000000' : t.fill === 'outline' ? t.accent : '#ffffff', t.fill === 'outline' ? .14 : .16), press: blend(face, t.fill === 'outline' ? t.accent : '#000000', t.fill === 'outline' ? .26 : .2),
    fill: t.fill === 'gradient' ? `linear-gradient(135deg, ${t.accent}, ${g2})` : face, edge: t.fill === 'outline' ? label : hard ? text : face, bad: t.dark ? '#ff7b86' : '#c81e35', good: t.dark ? '#4ade9b' : '#0b7a4b',
    shadow: { none: 'none', soft: `0 8px 20px -8px ${t.dark ? '#000000cc' : t.accent + '66'}`, hard: `4px 4px 0 ${text}`, glow: `0 0 24px -4px ${t.accent}99` }[t.shadow], push: hard ? 'translate(4px, 4px)' : `scale(${1 - t.press / 100})`, up: t.lift ? `translateY(${-t.lift}px)` : 'none', dur: `${t.dur}ms`, fs: `${t.fs}px`, track: `${(t.track / 100 + (t.caps ? .06 : 0)).toFixed(2)}em`, pressed: hard ? 'none' : 'var(--k-shadow)', r: `${Math.min(t.r, t.h / 2)}px`, h: `${t.h}px`, px: `${t.px}px`, bw: `${t.bw}px`, fw: t.fw, gap: `${t.gap}px`, font: FONTS[t.font][1], rcard: `${Math.min(t.r ? t.r + t.gap / 2 : 0, 32)}px` };
}
const vars = t => Object.entries(tokens(t)).map(([k, v]) => `--k-${k}:${v}`).join(';') + `;--k-case:${t.caps ? 'uppercase' : 'none'}`;
const CSS = t => { const k = tokens(t); return `:root {
  --accent: ${k.accent};
  --button-bg: ${k.fill};
  --button-hover: ${k.hover};
  --button-active: ${k.press};
  --button-text: ${k.label};
  --bg: ${k.bg};
  --surface: ${k.surface};
  --text: ${k.text};
  --muted: ${k.muted};
  --line: ${k.line};
  --radius: ${k.r};
  --radius-card: ${k.rcard};
  --gap: ${k.gap};
  --font: ${k.font};
}
.button {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  height: ${k.h}; padding: 0 ${k.px}; box-sizing: border-box;
  border: ${k.bw} solid ${k.edge}; border-radius: var(--radius);
  background: var(--button-bg); color: var(--button-text);
  font: ${k.fw} ${k.fs}/1 var(--font); letter-spacing: ${k.track};${t.caps ? '\n  text-transform: uppercase;' : ''}
  box-shadow: ${k.shadow}; cursor: pointer;
  transition: background ${k.dur}, transform ${k.dur}, box-shadow ${k.dur};
}
.button:hover { background: var(--button-hover);${t.lift ? ` transform: ${k.up};` : ''} }
.button:active { background: var(--button-active); ${t.shadow === 'hard' ? 'transform: translate(4px, 4px); box-shadow: none;' : `transform: ${k.push};`} }
.button:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.button:disabled { opacity: .4; cursor: not-allowed; }
`; };
// Формат W3C Design Tokens: його читають плагіни токенів для Figma
const JSONT = t => { const k = tokens(t), col = v => ({ $type: 'color', $value: v }), dim = v => ({ $type: 'dimension', $value: v }); return JSON.stringify({ color: { accent: col(k.accent), background: col(k.bg), surface: col(k.surface), text: col(k.text), muted: col(k.muted), line: col(k.line), button: { default: col(k.face), hover: col(k.hover), active: col(k.press), text: col(k.label) } }, radius: { control: dim(k.r), card: dim(k.rcard) }, size: { control: dim(k.h) }, space: { inline: dim(k.px), gap: dim(k.gap) }, border: { width: dim(k.bw) }, font: { family: { $type: 'fontFamily', $value: k.font }, weight: { $type: 'fontWeight', $value: t.fw }, size: dim(k.fs) }, motion: { $type: 'duration', $value: k.dur } }, null, 2); };

export function kit(c) {
  const { icon, btn, act, modal, close, toast, show, vault } = c, $ = s => document.querySelector(s), V = () => vault(), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let T, vs = null, tab = 'color', sub = 'themes', view = 'one', wide = 'full', past = [], ahead = [], sure = null; try { T = clean(JSON.parse(localStorage.getItem(KEY))); } catch { T = { ...BASE }; } let last = { ...T };
  const TABS = { button: ['Кнопка', 'bounding-box'], color: ['Кольори', 'palette'], type: ['Шрифт', 'text-t'], style: ['Стиль', 'paint-brush'], motion: ['Рух', 'meteor'], check: ['Перевірка', 'seal-check'], kits: ['Мої кіти', 'swatches'], code: ['Код', 'code'] };
  const saved = () => (Array.isArray(V().settings.kits) ? V().settings.kits : []).map(clean), keep = () => { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch {} };
  // Кожна завершена зміна стає кроком, до якого можна повернутися
  const commit = () => { if (same(T, last)) return; past = [...past, last].slice(-60); ahead = []; last = { ...T }; keep(); };
  const set = o => { T = clean({ ...T, ...o }); commit(); paint(); };

  // ---------- Полотно ----------
  const kb = (text, cls = '', i = '', more = '') => `<button type="button" class="kb ${cls}"${more}>${i && i !== 'none' ? icon(i, 18) : ''}${esc(text)}</button>`;
  const STATES = [['Спокій', ''], ['Наведення', 'is-hover'], ['Натиск', 'is-press'], ['Фокус', 'is-focus'], ['Вимкнено', '', ' disabled'], ['Чекає', 'is-wait', ' aria-busy="true"']];
  const states = t => `<div class="kstates">${STATES.map(([n, cl, m = '']) => `<span><span class="ksmall">${n}</span>${kb(t.label || 'Кнопка', cl, t.ic, m)}</span>`).join('')}</div>`;
  const one = t => `<div class="khero">${kb(t.label || ' ', '', t.ic)}</div>${states(t)}`;
  const set1 = (t, id) => `<div class="krow">${kb('Головна', '', 'check')}${kb('Друга', 'second')}${kb('Тиха', 'ghost')}${kb('Видалити', 'danger')}${kb('', 'only', 'heart', ' aria-label="Іконка"')}</div><div class="krow">${kb('Мала', 'sm')}${kb('Середня')}${kb('Велика', 'lg')}</div>
      <div class="kcols"><div class="kcard"><span class="ktitle">Картка</span><span class="kmuted">Ті самі кути, відступи й шрифт, що й у кнопки.</span><div class="krow">${kb('Відкрити', 'sm')}<span class="kbadge">Нове</span></div></div>
      <div class="kform"><label class="ksmall" for="ki-${id}">Пошта</label><input class="kin" id="ki-${id}" placeholder="name@site.com" autocomplete="off"><input class="kin err" aria-label="Поле з помилкою" value="name@" autocomplete="off"><span class="ksmall kbad">Не вистачає адреси після @</span></div></div>
      <div class="krow"><label class="kopt"><input type="checkbox" checked>Галочка</label><label class="kopt"><input type="radio" name="kr-${id}" checked>Один</label><label class="kopt"><input type="radio" name="kr-${id}">Два</label><label class="kopt"><input type="checkbox" class="sw" checked>Перемикач</label></div>
      <div class="ktabs" role="group" aria-label="Вкладки">${['День', 'Тиждень', 'Місяць'].map((x, i) => `<button type="button" aria-pressed="${!i}">${x}</button>`).join('')}</div><div class="knote">${icon('bell', 18)}<span>Зміни збережено. Можна працювати далі.</span></div>`;
  const screen = (t, id) => `<div class="kscreen"><div class="krow kbetween"><span class="klogo"></span><span class="kbadge">3 дні поспіль</span></div><span class="kbig">Тренування сьогодні</span><span class="kmuted">Ноги й спина, приблизно 50 хвилин.</span><div class="ktabs" role="group" aria-label="Вкладки">${['План', 'Записи', 'Друзі'].map((x, i) => `<button type="button" aria-pressed="${!i}">${x}</button>`).join('')}</div>${[['Присідання', '4 × 8'], ['Станова тяга', '3 × 5']].map(([a, b]) => `<div class="kcard kline"><span class="ktitle">${a}</span><span class="kmuted">${b}</span></div>`).join('')}<div class="kform"><label class="ksmall" for="ks-${id}">Нотатка</label><input class="kin" id="ks-${id}" placeholder="Як почуваєшся?" autocomplete="off"></div>${kb(t.label || 'Кнопка', 'full', t.ic)}${kb('Перенести', 'second full')}</div>`;
  const VIEWS = { one: ['Кнопка', one], set: ['Набір', set1], screen: ['Екран', screen] }, WIDE = { phone: ['Телефон', 'device-mobile'], tablet: ['Планшет', 'device-tablet'], full: ['Ноутбук', 'laptop'] };
  const board = (t, id) => `<div class="kit" data-kitbox="${id}" style="${vars(t)}">${VIEWS[view][1](t, id)}</div>`;

  // ---------- Панель ----------
  const unit = k => `${String(T[k]).replace('-', '−')}${SIZES[k][4]}`, at = k => (T[k] - SIZES[k][1]) / (SIZES[k][2] - SIZES[k][1]);
  const slide = k => { const [n, a, b, s] = SIZES[k], steps = (b - a) / s; return `<label class="kf slide" style="--p:${at(k)}"><span class="kfill"></span>${steps <= 10 ? `<span class="kdots">${Array.from({ length: steps + 1 }, (_, i) => i / steps > .4 && i / steps < .86 ? `<i style="--d:${i / steps}"></i>` : '').join('')}</span>` : ''}<span class="kname">${n}</span><output>${unit(k)}</output><input type="range" data-kit="${k}" min="${a}" max="${b}" step="${s}" value="${T[k]}" aria-label="${n}"></label>`; };
  const pick = (k, n, o) => `<label class="kf"><span class="kname">${n}</span><output>${[o[T[k]]].flat()[0]}</output>${icon('caret-up-down', 16)}<select data-kit="${k}" aria-label="${n}">${Object.entries(o).map(([v, x]) => `<option value="${v}"${T[k] === v ? ' selected' : ''}>${[x].flat()[0]}</option>`).join('')}</select></label>`;
  const flag = (k, n) => `<label class="kf"><span class="kname">${n}</span><input type="checkbox" class="kswitch" data-kit="${k}"${T[k] ? ' checked' : ''}></label>`, head = t => `<h3 class="klabel">${t}</h3>`;
  const sw = l => `<span class="ksw">${l.map(x => `<i style="background:${x}"></i>`).join('')}</span>`;
  const themeCard = ([n, accent, dark, tint], i) => { const k = tokens({ ...T, accent, dark, tint, fill: 'solid' }), on = T.accent === accent && T.dark === dark && T.tint === tint; return `<div class="ktheme${on ? ' on' : ''}"><span class="strong">${n}</span><span class="klabel">Тло й текст</span>${sw([k.bg, k.surface, k.text, k.muted, k.line])}<span class="klabel">Бренд і кнопки</span>${sw([k.face, k.press, k.soft])}<button type="button" class="kbtn" ${on ? 'disabled' : act('kittheme', i)}>${icon(on ? 'check' : 'eye', 16)}${on ? 'Стоїть' : 'Приміряти'}</button></div>`; };
  const seg = (o, now, a, label) => `<div class="kseg" role="group" aria-label="${label}">${Object.entries(o).map(([k, [n, i]]) => `<button type="button" aria-pressed="${k === now}"${i && a === 'kitwide' ? ` aria-label="${n}" title="${n}"` : ''} ${act(a, k)}>${i ? icon(i, 20) : n}</button>`).join('')}</div>`;
  function checks(t) {
    const k = tokens(t), a = ratio(k.label, k.face), low = t.fill === 'gradient' ? Math.min(a, ratio(k.label, blend(t.accent, ink(t.accent) === '#ffffff' ? '#000000' : '#ffffff', .22))) : a, l = [], q = t.px / t.h;
    l.push([low >= 4.5, `Контраст ${low.toFixed(1)} до 1`, low >= 4.5 ? 'Напис читається добре' : low >= 3 ? 'Годиться лише для великого тексту' : 'Замало, напис губиться']);
    l.push([t.h >= 44, `Висота ${t.h}`, t.h >= 44 ? 'Пальцем влучиш легко' : 'Для телефона краще від 44']);
    l.push([q >= .35 && q <= .65, `Поля ${t.px}`, q < .35 ? 'Тексту тісно збоку' : q > .65 ? 'Кнопка розпливається' : 'Пасують до висоти']);
    if (t.fill !== 'outline' && !t.bw && t.shadow === 'none') { const e = ratio(k.face, k.bg); l.push([e >= 3, `На фоні ${e.toFixed(1)} до 1`, e >= 3 ? 'Кнопку видно одразу' : 'Губиться, додай рамку або тінь']); }
    l.push([t.dur <= 250, `Плавність ${t.dur} мс`, t.dur <= 250 ? 'Відгук відчувається миттєвим' : 'Повільно, здаватиметься, що сайт думає']);
    if (t.label.length > 18) l.push([false, 'Довгий напис', 'Краще одне-два слова з дієсловом']);
    return l;
  }
  const checksHtml = () => checks(T).map(([ok, a, b]) => `<div class="kf kcheck ${ok ? '' : 'bad'}">${icon(ok ? 'check-circle' : 'warning-circle', 20)}<span class="col f" style="gap:0"><span class="strong">${a}</span><span class="small t2">${b}</span></span></div>`).join('');
  const PANEL = {
    button: () => `<label class="kf"><span class="kname">Напис</span><input type="text" data-kit="label" maxlength="24" value="${esc(T.label)}" autocomplete="off" aria-label="Напис"></label>${pick('ic', 'Іконка', ICONS)}${head('Форма')}${['r', 'h', 'px', 'bw', 'gap'].map(slide).join('')}`,
    color: () => `${seg({ themes: ['Теми'], own: ['Свої'] }, sub, 'kitsub', 'Кольори')}${sub === 'themes' ? `<div class="kthemes">${THEMES.map(themeCard).join('')}</div>` : `<label class="kf"><span class="kname">Колір</span><output>${T.accent.toUpperCase()}</output><span class="kdot" style="background:${T.accent}"></span><input type="color" data-kit="accent" value="${T.accent}" aria-label="Колір"></label>${slide('tint')}${flag('dark', 'Темне тло')}${head('Що вийшло')}<div class="kpal">${palette()}</div>`}`,
    type: () => `${pick('font', 'Шрифт', FONTS)}${['fs', 'fw', 'track'].map(slide).join('')}${flag('caps', 'Великі літери')}`,
    style: () => `${pick('fill', 'Заливка', FILLS)}${pick('shadow', 'Тінь', SHADOWS)}${head('Вісім характерів')}<div class="kstrip">${STYLES.map(([n, t], i) => `<button type="button" class="kit kone" style="${vars(t)}" ${act('kituse', i)}><span class="kb sm">Кнопка</span><span class="ksmall">${n}</span></button>`).join('')}</div>`,
    motion: () => `${['dur', 'lift', 'press'].map(slide).join('')}<p class="small t2">Наведи й натисни кнопку на полотні, щоб відчути. Зі зсунутою тінню кнопка вдавлюється, тому «Стиск» там не діє.</p>`,
    check: () => `<div id="kitchecks" class="col g8">${checksHtml()}</div>`,
    kits: () => { const l = saved(); return `<button type="button" class="kbtn" ${act('kitsave')}>${icon('plus', 16)}Зберегти поточний</button>${l.length ? l.map((t, i) => `<div class="ktheme wide"><span class="row between"><span class="strong cut">${esc(t.name)}</span><button type="button" class="iconbtn" aria-label="Видалити ${esc(t.name)}" title="Видалити" ${act('kitdel', i)}>${icon('trash', 16)}</button></span><span class="kit kmini" style="${vars(t)}"><span class="kb sm">${esc(t.label || 'Кнопка')}</span></span><span class="row g8"><button type="button" class="kbtn f" ${act('kitopen', i)}>Відкрити</button><button type="button" class="kbtn f" ${act('kitvs', vs?.name === t.name ? '' : i)}>${vs?.name === t.name ? 'Прибрати' : 'Порівняти'}</button></span></div>`).join('') : '<p class="small t2">Збережи вдалий варіант, і його можна буде порівняти з іншим.</p>'}`; },
    code: () => `<div class="row g8"><button type="button" class="kbtn f" ${act('kitcopy', 'css')}>${icon('copy', 16)}CSS</button><button type="button" class="kbtn f" ${act('kitcopy', 'json')}>${icon('copy', 16)}Токени</button></div><pre class="kcode" id="kitcode">${esc(CSS(T))}</pre><p class="small t2">Токени у форматі W3C, для плагінів токенів у Figma.</p>`,
  };
  const palette = () => { const k = tokens(T); return [['Тло', k.bg], ['Поверхня', k.surface], ['Текст', k.text], ['Кнопка', k.face], ['Наведення', k.hover], ['Натиск', k.press]].map(([n, x]) => `<button type="button" ${act('hex', x)} title="Скопіювати ${x}"><i style="background:${x}"></i><span class="small">${n}</span></button>`).join(''); };
  const inner = () => { const bad = checks(T).filter(x => !x[0]).length; return `<div class="kbar"><h1 class="h3 cut">${esc(T.name || 'Новий кіт')}</h1><div class="row g8 f kbarmid"><button type="button" class="iconbtn" aria-label="Скасувати" title="Скасувати, Ctrl+Z" ${past.length ? act('kitundo') : 'disabled'}>${icon('arrow-u-up-left', 20)}</button><button type="button" class="iconbtn" aria-label="Повернути" title="Повернути, Ctrl+Shift+Z" ${ahead.length ? act('kitredo') : 'disabled'}>${icon('arrow-u-up-right', 20)}</button><button type="button" class="iconbtn" aria-label="Здивуй мене" title="Здивуй мене" ${act('kitluck')}>${icon('dice-five', 20)}</button>${seg(WIDE, wide, 'kitwide', 'Ширина')}</div>${btn('Зберегти', 'floppy-disk', 'accent', 'kitsave')}</div>
      <div class="kstage" id="kitstage" style="${vars(T)}"><div class="kviews">${seg(VIEWS_(), view, 'kitview', 'Що на полотні')}${vs ? `<button type="button" class="kbtn" ${act('kitvs', '')}>${icon('x', 16)}Без порівняння</button>` : ''}</div><div class="kpaper ${wide}${vs ? ' two' : ''}">${board(T, 'a')}${vs ? board(vs, 'b') : ''}</div></div>
      <aside class="kside" id="kitside" aria-label="${TABS[tab][0]}"><h2 class="h3">${TABS[tab][0]}</h2>${PANEL[tab]()}</aside>
      <nav class="krail" aria-label="Розділи кіта">${Object.entries(TABS).map(([k, [n, i]]) => `<button type="button" aria-pressed="${k === tab}" ${act('kittab', k)}>${icon(k === tab ? i + '!' : i, 22)}<span>${n}</span>${k === 'check' && bad ? `<b>${bad}</b>` : ''}</button>`).join('')}</nav>`; };
  const VIEWS_ = () => Object.fromEntries(Object.entries(VIEWS).map(([k, [n]]) => [k, [n]]));
  const page = () => `<section class="ked" id="ked">${inner()}</section>`;
  function paint(top) { const e = $('#ked'); if (!e) return; const y = $('#kitside').scrollTop, x = $('.krail').scrollLeft, id = document.activeElement?.closest?.('#ked') && (document.activeElement.dataset.act ? `[data-act="${document.activeElement.dataset.act}"][data-id="${window.CSS.escape(document.activeElement.dataset.id || '')}"]` : document.activeElement.dataset.kit && `[data-kit="${document.activeElement.dataset.kit}"]`); e.innerHTML = inner(); $('#kitside').scrollTop = top ? 0 : y; $('.krail').scrollLeft = x; if (id) e.querySelector(id)?.focus({ preventScroll: true }); }
  // Поки тягнеш, міняються лише правила, без перемальовування
  function input(t) {
    const k = t.dataset?.kit; if (!k || !t.closest('#ked')) return; T[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value; const row = t.closest('.kf'), out = row.querySelector('output');
    if (t.type === 'range') { row.style.setProperty('--p', at(k)); out.textContent = unit(k); } if (k === 'accent') { out.textContent = T.accent.toUpperCase(); row.querySelector('.kdot').style.background = T.accent; $('.kpal').innerHTML = palette(); }
    $('#kitstage').style.cssText = vars(T); const a = $('[data-kitbox=a]'); a.style.cssText = vars(T); if (k === 'label') a.innerHTML = VIEWS[view][1](T, 'a');
  }
  document.addEventListener('change', e => { if (e.target.dataset?.kit && e.target.closest('#ked')) { input(e.target); T = clean(T); commit(); paint(); } });
  document.addEventListener('keydown', e => { if (!$('#ked') || $('#layer').innerHTML || !(e.ctrlKey || e.metaKey) || e.code !== 'KeyZ' && e.code !== 'KeyY' || e.target.matches('input[type=text], .kin, textarea')) return; e.preventDefault(); (e.code === 'KeyY' || e.shiftKey ? actions.kitredo : actions.kitundo)(); });
  const actions = {
    kittab: k => { tab = k; paint(true); }, kitsub: k => { sub = k; paint(true); }, kitview: k => { view = k; paint(); }, kitwide: k => { wide = k; paint(); },
    kitundo: () => { if (!past.length) return; ahead = [T, ...ahead]; T = past[past.length - 1]; past = past.slice(0, -1); last = { ...T }; keep(); paint(); },
    kitredo: () => { if (!ahead.length) return; past = [...past, T]; T = ahead[0]; ahead = ahead.slice(1); last = { ...T }; keep(); paint(); },
    kittheme: i => { const [, accent, dark, tint] = THEMES[i]; set({ accent, dark, tint }); },
    kituse: i => set({ ...STYLES[i][1], label: T.label, ic: T.ic, name: T.name }),
    kitopen: i => { const t = saved()[i]; if (!t) return; T = t; commit(); paint(); }, kitvs: i => { vs = i === '' ? null : saved()[i]; if (vs && view === 'one' && wide !== 'full') wide = 'full'; paint(); },
    kitluck: () => { const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), any = o => Object.keys(o)[r(0, Object.keys(o).length - 1)], h = r(0, 359), s = r(55, 95) / 100, l = r(42, 68) / 100, f = n => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }, hh = r(22, 28) * 2, shadow = any(SHADOWS); set({ accent: hex([f(0), f(8), f(4)]), dark: Math.random() < .5, tint: r(0, 14) * 5, fill: any(FILLS), shadow, r: [0, 4, 8, 12, 18, 32][r(0, 5)], h: hh, px: Math.round(hh * r(38, 58) / 100), bw: shadow === 'hard' ? r(2, 3) : r(0, 2), font: any(FONTS), fw: r(5, 8) * 100, caps: Math.random() < .15, gap: r(4, 9) * 2, lift: r(0, 3), dur: r(2, 5) * 50 }); },
    kitsave: () => modal(`<h2 class="h2">Як назвати кіт?</h2><form data-kit-form="save" class="stack"><input class="input" id="kitname" maxlength="40" autocomplete="off" aria-label="Назва" placeholder="Наприклад: сайт спортшколи" value="${esc(T.name)}"><span class="small err" id="kiterr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon('check')}Зберегти</button></div></form>`),
    kitdel: async i => { const t = saved()[i]; if (!t) return paint(); if (sure !== t.name) { sure = t.name; return toast('Натисни ще раз, щоб видалити', true); } sure = null; if (vs?.name === t.name) vs = null; await V().saveSettings({ kits: saved().filter(x => x.name !== t.name) }); paint(); },
    kitcopy: async k => { const t = k === 'css' ? CSS(T) : JSONT(T); try { await navigator.clipboard.writeText(t); toast(k === 'css' ? 'CSS скопійовано' : 'Токени скопійовано'); } catch { modal(`<h2 class="h2">Скопіюй звідси</h2><textarea class="input" rows="14" readonly aria-label="Код">${esc(t)}</textarea>`); } },
  };
  const forms = { save: async () => { const n = $('#kitname').value.replace(/\s+/g, ' ').trim(), l = saved(); if (!n) { $('#kiterr').textContent = 'Напиши назву'; return; } const i = l.findIndex(x => x.name.toLowerCase() === n.toLowerCase()); if (i < 0 && l.length >= 30) { $('#kiterr').textContent = 'Тридцяти кітів досить, видали зайвий'; return; } T.name = last.name = n; if (i < 0) l.push({ ...T }); else l[i] = { ...T }; await V().saveSettings({ kits: l }); keep(); close(); toast(i < 0 ? 'Кіт збережено' : 'Кіт оновлено'); paint(); } };
  document.addEventListener('click', e => { const b = e.target.closest?.('.ktabs button'); if (b) b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  return { page, actions, forms, input };
}
