// Аватар із простих фігур. Вигляд вибирають у налаштуваннях, вираз обличчя залежить від сьогоднішнього настрою
export const LOOK = {
  hair: ['Зачіска', { hood: 'Капюшон', short: 'Коротка', curtains: 'Проділ', curly: 'Кучері', long: 'Довга', buzz: 'Під нуль', cap: 'Кепка' }],
  hairColor: ['Волосся', { '#2a211d': 'Темне', '#5b3a26': 'Каштанове', '#9a6538': 'Русяве', '#d9b36c': 'Світле', '#b4512e': 'Руде', '#b8b8b8': 'Сиве' }],
  skin: ['Шкіра', { '#f3cfb3': 'Світла', '#e3b08c': 'Тепла', '#c08a62': 'Смаглява', '#8a5a3c': 'Темна' }],
  face: ['Деталь', { none: 'Без', glasses: 'Окуляри', beard: 'Борода', both: 'Окуляри й борода', freckles: 'Ластовиння' }],
  gear: ['Навушники', { on: 'Так', off: 'Ні' }],
};
export const DEFAULT = { hair: 'short', hairColor: '#2a211d', skin: '#e3b08c', face: 'none', gear: 'on' };
export const fix = l => Object.fromEntries(Object.entries(DEFAULT).map(([k, d]) => [k, l && l[k] in LOOK[k][1] ? l[k] : d]));

export function avatar(look, mood = 0, size = 160) {
  const l = fix(look), top = 'var(--wink)', shade = 'color-mix(in srgb, var(--wink) 72%, #000)', deep = 'color-mix(in srgb, var(--wink) 45%, #000)', h = l.hairColor, ink = '#17130f';
  const back = {
    long: `<path fill="${h}" d="M54 100C48 48 70 28 100 28s52 20 46 72l6 62H48z"/>`,
    curly: `<g fill="${h}"><circle cx="60" cy="76" r="17"/><circle cx="140" cy="76" r="17"/><circle cx="74" cy="50" r="19"/><circle cx="126" cy="50" r="19"/><circle cx="100" cy="42" r="21"/></g>`,
    hood: `<path fill="${shade}" d="M100 18c36 0 54 30 50 66-2 26-10 46-26 66H76C60 130 52 110 50 84 46 48 64 18 100 18z"/><path fill="${deep}" d="M100 30c28 0 43 24 40 54-2 24-10 42-22 58H82C70 126 62 108 60 84 57 54 72 30 100 30z"/>`,
  }[l.hair] || '';
  const front = {
    short: `<path fill="${h}" d="M60 92C54 50 76 32 104 32c28 0 40 22 36 60-3-12-8-19-15-23-18 5-38 3-49-3-8 6-13 14-16 26z"/>`,
    curtains: `<path fill="${h}" d="M58 104C50 54 72 32 100 32s50 22 42 72c-3-20-12-38-41-50-29 12-40 30-43 50z"/>`,
    curly: `<g fill="${h}"><circle cx="74" cy="60" r="12"/><circle cx="91" cy="56" r="13"/><circle cx="110" cy="56" r="13"/><circle cx="127" cy="61" r="12"/></g>`,
    long: `<path fill="${h}" d="M59 98C54 52 74 32 100 32s46 20 41 66c-6-18-18-30-34-38-10 14-36 16-48 38z"/>`,
    buzz: `<path fill="${h}" opacity=".75" d="M62 84c-1-32 16-46 38-46s39 14 38 46c-6-16-18-24-38-24S68 68 62 84z"/>`,
    cap: `<path fill="${shade}" d="M60 78c-2-30 16-46 40-46s42 16 40 46z"/><path fill="${top}" d="M56 76h92c10 0 16 5 18 12H62c-4 0-7-5-6-12z"/><circle cx="100" cy="33" r="4" fill="${deep}"/>`,
    hood: `<path fill="${h}" d="M64 82c2-20 14-34 36-34s34 14 36 34c-14-12-24-15-36-15s-24 3-36 15z"/>`,
  }[l.hair] || '';
  const eye = (x, shut) => shut ? `<path d="M${x - 7} 98q7 -7 14 0" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>` : `<ellipse class="blink" cx="${x}" cy="97" rx="4.500" ry="5.500" fill="${ink}"/>`;
  const mouth = { 1: 'M88 125q12-10 24 0', 2: 'M89 122q6-5 11 0t11 0', 3: 'M90 121h20', 4: 'M88 118q12 11 24 0', 5: 'M86 116q14 18 28 0z' }[mood] || 'M89 118q11 8 22 0';
  const brow = mood === 1 ? ['M75 86l14-5', 'M125 86l-14-5'] : ['M76 84q7-4 14 0', 'M110 84q7-4 14 0'];
  const glasses = /glasses|both/.test(l.face) ? `<g fill="none" stroke="#f4f4f4" stroke-width="3.500"><rect x="70" y="87" width="26" height="21" rx="9"/><rect x="104" y="87" width="26" height="21" rx="9"/><path d="M96 95q4-3 8 0"/></g>` : '';
  const beard = /beard|both/.test(l.face) ? `<path fill="${h}" d="M62 100c0 30 14 42 38 42s38-12 38-42c-4 10-10 13-18 11-8-3-32-3-40 0-8 2-14-1-18-11z"/>` : '';
  const freckles = l.face === 'freckles' ? `<g fill="${ink}" opacity=".35">${[[76, 108], [82, 111], [87, 107], [113, 107], [118, 111], [124, 108]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.600"/>`).join('')}</g>` : '';
  const cups = l.gear === 'on' ? `<path d="M56 98C50 44 72 26 100 26s50 18 44 72" fill="none" stroke="#ededed" stroke-width="6"/><rect x="48" y="84" width="15" height="32" rx="7" fill="#ededed"/><rect x="137" y="84" width="15" height="32" rx="7" fill="#ededed"/>` : '';
  const id = 'av' + Math.random().toString(36).slice(2, 8);
  return `<svg class="ava" width="${size}" height="${size}" viewBox="0 0 200 200" role="img" aria-label="Аватар"><defs><clipPath id="${id}"><circle cx="100" cy="100" r="98"/></clipPath></defs><g clip-path="url(#${id})"><rect width="200" height="200" fill="#242424"/><circle cx="100" cy="112" r="76" fill="#2e2e2e"/>
    ${back}<path fill="${top}" d="M22 204c2-36 34-50 78-50s76 14 78 50z"/><path fill="${shade}" d="M72 157c4 16 14 24 28 24s24-8 28-24l-8-4H80z"/>
    <path fill="${l.skin}" d="M85 126h30v32c0 8-7 13-15 13s-15-5-15-13z"/><path fill="#000" opacity=".16" d="M85 138c9 8 21 8 30 0v8c-9 7-21 7-30 0z"/>
    <circle cx="62" cy="98" r="8" fill="${l.skin}"/><circle cx="138" cy="98" r="8" fill="${l.skin}"/><rect x="62" y="44" width="76" height="98" rx="38" fill="${l.skin}"/>
    ${beard}${front}<g fill="none" stroke="${ink}" stroke-width="3.500" stroke-linecap="round">${brow.map(d => `<path d="${d}"/>`).join('')}</g>${eye(83, false)}${eye(117, mood === 5)}${freckles}
    <path d="${mouth}" fill="${mood === 5 ? '#fff' : 'none'}" stroke="${ink}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>${glasses}${cups}</g></svg>`;
}
