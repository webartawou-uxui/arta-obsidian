// UI-лабораторія: один скелет компонентів, а характер задають кілька правил
import { esc } from './md.js';

const BASE = { name: '', accent: '#b7ff5a', dark: true, fill: 'solid', r: 10, h: 44, px: 20, bw: 1, shadow: 'none', font: 'manrope', fw: 600, caps: false, gap: 12 };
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
const FILLS = { solid: 'Суцільна', tonal: 'Тональна', outline: 'Контур', gradient: 'Градієнт' }, SHADOWS = { none: 'Без тіні', soft: 'М\'яка', hard: 'Зсунута', glow: 'Сяйво' };
const SIZES = { r: ['Заокруглення', 0, 32], h: ['Висота', 28, 64], px: ['Поля збоку', 8, 40], bw: ['Рамка', 0, 4], fw: ['Жирність', 400, 800, 100], gap: ['Відступи', 4, 24, 2] }, KEY = 'arta-kit';

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }, blend = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
const ink = bg => ratio(bg, '#ffffff') >= ratio(bg, '#111111') ? '#ffffff' : '#111111';
const clean = t => { const o = { ...BASE }; if (!t || typeof t !== 'object') return o; if (/^#[0-9a-f]{6}$/i.test(t.accent)) o.accent = t.accent.toLowerCase(); o.dark = !!t.dark; o.caps = !!t.caps; if (FONTS[t.font]) o.font = t.font; if (FILLS[t.fill]) o.fill = t.fill; if (SHADOWS[t.shadow]) o.shadow = t.shadow; for (const [k, [, a, b]] of Object.entries(SIZES)) if (Number.isFinite(t[k])) o[k] = Math.max(a, Math.min(b, t[k])); o.name = String(t.name || '').slice(0, 40); return o; };

// З кількох правил виводиться все інше: фони, рамки, стани
function tokens(t) {
  const bg = t.dark ? '#121212' : '#ffffff', text = t.dark ? '#f2f2f2' : '#161616', away = t.dark ? '#ffffff' : '#000000', hard = t.shadow === 'hard';
  const face = t.fill === 'solid' || t.fill === 'gradient' ? t.accent : t.fill === 'tonal' ? blend(bg, t.accent, .2) : bg; let label = t.fill === 'solid' || t.fill === 'gradient' ? ink(t.accent) : t.accent;
  if (t.fill === 'tonal' || t.fill === 'outline') for (let i = 0; i < 12 && ratio(label, face) < 4.5; i++) label = blend(label, away, .12);
  const g2 = blend(t.accent, ink(t.accent) === '#ffffff' ? '#000000' : '#ffffff', .22), line = hard ? text : blend(bg, text, .2);
  return { bg, text, muted: blend(text, bg, .38), surface: blend(bg, text, t.dark ? .06 : .03), line, accent: t.accent, face, label, hover: blend(face, ink(face) === '#ffffff' && t.fill !== 'outline' ? '#000000' : t.fill === 'outline' ? t.accent : '#ffffff', t.fill === 'outline' ? .14 : .16), press: blend(face, t.fill === 'outline' ? t.accent : '#000000', t.fill === 'outline' ? .26 : .2),
    fill: t.fill === 'gradient' ? `linear-gradient(135deg, ${t.accent}, ${g2})` : face, edge: t.fill === 'outline' ? label : hard ? text : face, bad: t.dark ? '#ff7b86' : '#c81e35', good: t.dark ? '#4ade9b' : '#0b7a4b',
    shadow: { none: 'none', soft: `0 8px 20px -8px ${t.dark ? '#000000cc' : t.accent + '66'}`, hard: `4px 4px 0 ${text}`, glow: `0 0 24px -4px ${t.accent}99` }[t.shadow], push: hard ? 'translate(4px, 4px)' : 'scale(.98)', pressed: hard ? 'none' : 'var(--k-shadow)', r: `${Math.min(t.r, t.h / 2)}px`, h: `${t.h}px`, px: `${t.px}px`, bw: `${t.bw}px`, fw: t.fw, gap: `${t.gap}px`, font: FONTS[t.font][1], rcard: `${Math.min(t.r ? t.r + t.gap / 2 : 0, 32)}px` };
}
const vars = t => Object.entries(tokens(t)).map(([k, v]) => `--k-${k}:${v}`).join(';') + (t.caps ? ';--k-case:uppercase;--k-track:.06em' : '');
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
  height: ${k.h}; padding: 0 ${k.px};
  border: ${k.bw} solid ${k.edge}; border-radius: var(--radius);
  background: var(--button-bg); color: var(--button-text);
  font: ${k.fw} 15px/1 var(--font);${t.caps ? '\n  text-transform: uppercase; letter-spacing: .06em;' : ''}
  box-shadow: ${k.shadow}; cursor: pointer;
  transition: background .15s, transform .15s, box-shadow .15s;
}
.button:hover { background: var(--button-hover); }
.button:active { background: var(--button-active); ${t.shadow === 'hard' ? 'transform: translate(4px, 4px); box-shadow: none;' : 'transform: scale(.98);'} }
.button:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.button:disabled { opacity: .4; cursor: not-allowed; }
`; };
// Формат W3C Design Tokens: його читають плагіни токенів для Figma
const JSONT = t => { const k = tokens(t), col = v => ({ $type: 'color', $value: v }), dim = v => ({ $type: 'dimension', $value: v }); return JSON.stringify({ color: { accent: col(k.accent), background: col(k.bg), surface: col(k.surface), text: col(k.text), muted: col(k.muted), line: col(k.line), button: { default: col(k.face), hover: col(k.hover), active: col(k.press), text: col(k.label) } }, radius: { control: dim(k.r), card: dim(k.rcard) }, size: { control: dim(k.h) }, space: { inline: dim(k.px), gap: dim(k.gap) }, border: { width: dim(k.bw) }, font: { family: { $type: 'fontFamily', $value: k.font }, weight: { $type: 'fontWeight', $value: t.fw } } }, null, 2); };

export function kit(c) {
  const { icon, btn, act, card, quiet, modal, close, toast, show, vault } = c, $ = s => document.querySelector(s), V = () => vault();
  let T, vs = null; try { T = clean(JSON.parse(localStorage.getItem(KEY))); } catch { T = { ...BASE }; }
  const saved = () => (Array.isArray(V().settings.kits) ? V().settings.kits : []).map(clean), keep = () => { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch {} };
  const kb = (text, cls = '', i = '', more = '') => `<button type="button" class="kb ${cls}"${more}>${i ? icon(i, 18) : ''}${text}</button>`;
  function board(t, id) {
    const states = [['Спокій', ''], ['Наведення', 'is-hover'], ['Натиск', 'is-press'], ['Фокус', 'is-focus'], ['Вимкнено', '', ' disabled'], ['Чекає', 'is-wait', ' aria-busy="true"']];
    return `<div class="kit" style="${vars(t)}"><div class="kstates">${states.map(([n, cl, m = '']) => `<span><span class="ksmall">${n}</span>${kb('Кнопка', cl, '', m)}</span>`).join('')}</div>
      <div class="krow">${kb('Головна', '', 'check')}${kb('Друга', 'second')}${kb('Тиха', 'ghost')}${kb('Видалити', 'danger')}${kb('', 'only', 'heart', ' aria-label="Іконка"')}</div><div class="krow">${kb('Мала', 'sm')}${kb('Середня')}${kb('Велика', 'lg')}</div>
      <div class="kcols"><div class="kcard"><span class="ktitle">Картка</span><span class="kmuted">Ті самі кути, відступи й шрифт, що й у кнопки.</span><div class="krow">${kb('Відкрити', 'sm')}<span class="kbadge">Нове</span></div></div>
      <div class="kform"><label class="ksmall" for="ki-${id}">Пошта</label><input class="kin" id="ki-${id}" placeholder="name@site.com" autocomplete="off"><input class="kin err" aria-label="Поле з помилкою" value="name@" autocomplete="off"><span class="ksmall kbad">Не вистачає адреси після @</span></div></div>
      <div class="krow"><label class="kopt"><input type="checkbox" checked>Галочка</label><label class="kopt"><input type="radio" name="kr-${id}" checked>Один</label><label class="kopt"><input type="radio" name="kr-${id}">Два</label><label class="kopt"><input type="checkbox" class="sw" checked>Перемикач</label></div>
      <div class="ktabs" role="group" aria-label="Вкладки">${['День', 'Тиждень', 'Місяць'].map((x, i) => `<button type="button" aria-pressed="${!i}">${x}</button>`).join('')}</div>
      <div class="knote">${icon('bell', 18)}<span>Зміни збережено. Можна працювати далі.</span></div></div>`;
  }
  function advice(t) {
    const k = tokens(t), a = ratio(k.label, k.face), low = t.fill === 'gradient' ? Math.min(a, ratio(k.label, blend(t.accent, ink(t.accent) === '#ffffff' ? '#000000' : '#ffffff', .22))) : a, l = [];
    l.push([low >= 4.5, `Контраст тексту ${low.toFixed(1)} до 1${low >= 4.5 ? ', читається добре' : low >= 3 ? ', годиться лише для великого тексту' : ', замало'}`]);
    l.push([t.h >= 44, t.h >= 44 ? `Висота ${t.h}, пальцем влучиш легко` : `Висота ${t.h}: для телефона краще від 44`]);
    const q = t.px / t.h; l.push([q >= .35 && q <= .65, q < .35 ? 'Тексту тісно збоку, додай полів' : q > .65 ? 'Поля широкі, кнопка розпливається' : 'Поля пасують до висоти']);
    if (t.fill !== 'outline' && !t.bw && t.shadow === 'none') { const e = ratio(k.face, k.bg); l.push([e >= 3, e >= 3 ? 'Кнопку видно на фоні' : 'Кнопка губиться на фоні, додай рамку або тінь']); }
    return l.map(([ok, x]) => `<span class="row g8 small ${ok ? 't2' : 'warn'}">${icon(ok ? 'check' : 'warning-circle', 16)}${x}</span>`).join('');
  }
  const seg = (k, o) => `<div class="picks">${Object.entries(o).map(([v, n]) => `<button type="button" class="pill" aria-pressed="${String(T[k]) === v}" ${act('kitset', JSON.stringify([k, v]))}>${Array.isArray(n) ? n[0] : n}</button>`).join('')}</div>`;
  const controls = () => `<div class="kpanel"><label class="row between"><span>Колір</span><span class="row g8"><span class="small t2" id="kithex">${T.accent.toUpperCase()}</span><input type="color" class="kcolor" data-kit="accent" value="${T.accent}" aria-label="Колір"></span></label>
    ${Object.entries(SIZES).map(([k, [n, a, b, s = 1]]) => `<label class="krange"><span class="row between"><span>${n}</span><span class="small t2" id="kit-${k}">${T[k]}</span></span><input type="range" data-kit="${k}" min="${a}" max="${b}" step="${s}" value="${T[k]}"></label>`).join('')}
    <span class="small t2">Заливка</span>${seg('fill', FILLS)}<span class="small t2">Тінь</span>${seg('shadow', SHADOWS)}<span class="small t2">Шрифт</span>${seg('font', FONTS)}<span class="small t2">Тло і регістр</span><div class="picks"><button type="button" class="pill" aria-pressed="${T.dark}" ${act('kitset', '["dark"]')}>Темне тло</button><button type="button" class="pill" aria-pressed="${T.caps}" ${act('kitset', '["caps"]')}>ВЕЛИКІ</button></div></div>`;
  const strip = (l, a) => `<div class="kstrip">${l.map(([n, t], i) => `<button type="button" class="kit kone" style="${vars(t)}" ${act(a, i)}><span class="kb">Кнопка</span><span class="ksmall">${esc(n)}</span></button>`).join('')}</div>`;
  function page() {
    const s = saved();
    return `<header class="row between g24 head arr"><div class="col f"><h1 class="display">UI-лабораторія</h1><span class="t2">Скелет один. Характер задають колір, кути, рамка, тінь і шрифт</span></div><div class="row g8 wrap">${btn('Здивуй мене', 'dice-five', 'secondary', 'kitluck')}${btn('Зберегти кіт', 'floppy-disk', 'accent', 'kitsave')}</div></header>
      ${card('swatches', 'Одна кнопка, вісім характерів', strip(STYLES, 'kituse'))}
      <div class="klab">${card('sliders-horizontal', 'Правила', controls())}<div class="stack">${card('cursor-click', vs ? `Зараз і «${esc(vs.name)}»` : 'Наживо', `<div id="kitview" class="${vs ? 'kduo' : ''}">${board(T, 'a')}${vs ? board(vs, 'b') : ''}</div>`, vs ? btn('Прибрати порівняння', 'x', 'secondary', 'kitvs', '') : '')}${card('check-circle', 'Перевірка', `<div class="col g8" id="kitadvice">${advice(T)}</div>`)}</div></div>
      ${card('floppy-disk', 'Мої кіти', s.length ? `<div class="rows">${s.map((t, i) => `<div class="item thing"><span class="kit kmini" style="${vars(t)}"><span class="kb sm">Кнопка</span></span><span class="strong f">${esc(t.name)}</span><button type="button" class="pill" ${act('kitopen', i)}>Відкрити</button><button type="button" class="pill" ${act('kitvs', i)}>Порівняти</button><button type="button" class="iconbtn" aria-label="Видалити ${esc(t.name)}" title="Видалити" ${act('kitdel', i)}>${icon('trash', 18)}</button></div>`).join('')}</div>` : quiet('Тут з\'являться кіти, які збережеш'), s.length ? `<span class="n">${s.length}</span>` : '')}
      ${card('copy', 'Забрати в роботу', `<span class="t2">CSS для коду або токени у форматі W3C для плагінів токенів у Figma.</span><div class="row g8 wrap">${btn('Скопіювати CSS', 'copy', 'secondary', 'kitcopy', 'css')}${btn('Скопіювати токени', 'copy', 'secondary', 'kitcopy', 'json')}</div>`)}`;
  }
  function live() { keep(); const v = $('#kitview .kit'); if (v) v.style.cssText = vars(T); const a = $('#kitadvice'); if (a) a.innerHTML = advice(T); }
  const input = t => { const k = t.dataset?.kit; if (!k) return; T[k] = k === 'accent' ? t.value : +t.value; const l = k === 'accent' ? $('#kithex') : $(`#kit-${k}`); if (l) l.textContent = k === 'accent' ? T.accent.toUpperCase() : T[k]; live(); };
  const actions = {
    kitset: async v => { const [k, x] = JSON.parse(v); T[k] = x === undefined ? !T[k] : x; keep(); await show(); document.querySelector(`[data-id="${CSS.escape(v)}"]`)?.focus({ preventScroll: true }); },
    kituse: async i => { T = clean(STYLES[i][1]); keep(); await show(); },
    kitopen: async i => { T = clean(saved()[i]); keep(); await show(); scrollTo(0, 0); },
    kitvs: async i => { vs = i === '' ? null : saved()[i]; await show(); if (vs) $('#kitview').scrollIntoView({ block: 'center' }); },
    kitluck: async () => { const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), one = o => Object.keys(o)[r(0, Object.keys(o).length - 1)], h = r(0, 359), s = r(55, 95) / 100, l = r(42, 68) / 100, f = n => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }, hh = r(19, 28) * 2, shadow = one(SHADOWS); T = clean({ accent: hex([f(0), f(8), f(4)]), dark: Math.random() < .5, fill: one(FILLS), shadow, r: [0, 4, 8, 12, 18, 32][r(0, 5)], h: hh, px: Math.round(hh * r(38, 58) / 100), bw: shadow === 'hard' ? r(2, 3) : r(0, 2), font: one(FONTS), fw: r(5, 8) * 100, caps: Math.random() < .15, gap: r(4, 9) * 2 }); keep(); await show(); },
    kitsave: () => modal(`<h2 class="h2">Як назвати кіт?</h2><form data-kit-form="save" class="stack"><input class="input" id="kitname" maxlength="40" autocomplete="off" aria-label="Назва" placeholder="Наприклад: сайт спортшколи" value="${esc(T.name)}"><span class="small err" id="kiterr" role="alert"></span><div class="row g8" style="justify-content:flex-end">${btn('Скасувати', '', 'secondary', 'close')}<button class="btn accent">${icon('check')}Зберегти</button></div></form>`),
    kitdel: async i => { const t = saved()[i]; if (!t) return show(); if (actions.sure !== t.name) { actions.sure = t.name; return toast('Натисни ще раз, щоб видалити', true); } actions.sure = null; if (vs?.name === t.name) vs = null; await V().saveSettings({ kits: saved().filter(x => x.name !== t.name) }); await show(); },
    kitcopy: async k => { const t = k === 'css' ? CSS(T) : JSONT(T); try { await navigator.clipboard.writeText(t); toast(k === 'css' ? 'CSS скопійовано' : 'Токени скопійовано'); } catch { modal(`<h2 class="h2">Скопіюй звідси</h2><textarea class="input" rows="14" readonly aria-label="Код">${esc(t)}</textarea>`); } },
  };
  const forms = { save: async () => { const n = $('#kitname').value.replace(/\s+/g, ' ').trim(), l = saved(); if (!n) { $('#kiterr').textContent = 'Напиши назву'; return; } const i = l.findIndex(x => x.name.toLowerCase() === n.toLowerCase()); if (i < 0 && l.length >= 30) { $('#kiterr').textContent = 'Тридцяти кітів досить, видали зайвий'; return; } T.name = n; if (i < 0) l.push({ ...T }); else l[i] = { ...T }; await V().saveSettings({ kits: l }); keep(); close(); toast(i < 0 ? 'Кіт збережено' : 'Кіт оновлено'); await show(); } };
  document.addEventListener('click', e => { const b = e.target.closest?.('.ktabs button'); if (b) b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  return { page, actions, forms, input };
}
