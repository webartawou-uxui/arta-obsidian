// Властивості нотатки (рядки між --- на початку). Рядок, якого не торкались, записується назад без жодної зміни
const LIST = /^\s*-\s+(.*)$/, clean = v => v.trim().replace(/^(["'])(.*)\1$/, '$2');
const split = v => v.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(clean).filter(Boolean);
export function parseProps(text) {
  const m = /^\uFEFF?---\n([\s\S]*?)\n?---(?:\n|$)/.exec(text), items = [];
  if (!m) return { items, body: text };
  for (const l of m[1].split('\n')) {
    const x = /^([^\s:#-][^:]*):(?:\s+(.*)|\s*)$/.exec(l), last = items[items.length - 1];
    if (x) items.push({ key: x[1].trim(), raw: [l] });
    else if (last) last.raw.push(l);
    else if (l.trim()) items.push({ key: '', raw: [l] });
  }
  for (const it of items) {
    const v = (it.raw[0].slice(it.raw[0].indexOf(':') + 1)).trim(), rest = it.raw.slice(1).filter(l => l.trim());
    if (!it.key) it.kind = 'raw';
    else if (rest.length) { if (!v && rest.every(l => LIST.test(l) && !/^\s*-\s+[^"'\s][^"']*:\s/.test(l))) { it.kind = 'list'; it.value = rest.map(l => clean(LIST.exec(l)[1])); } else it.kind = 'raw'; }
    else if (/^\[(?!\[).*\]$/.test(v)) { it.kind = 'list'; it.value = split(v.slice(1, -1)); }
    else if (/^[{|>&*!]/.test(v) || /\s#/.test(v)) it.kind = 'raw';
    else { it.kind = /^(true|false)$/.test(v) ? 'bool' : 'text'; it.value = it.kind === 'bool' ? v === 'true' : clean(v); }
  }
  return { items, body: text.slice(m[0].length) };
}
const quote = (v, inList) => v === '' ? '' : /^[\s\-?:,[\]{}#&*!|>'"%@`]|:\s|:$|\s#|\s$/.test(v) || (inList && /[,\]]/.test(v)) ? `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"` : v;
export function setProp(it, value) {
  it.value = value;
  it.raw = Array.isArray(value) ? (it.raw?.length > 1 && value.length ? [`${it.key}:`, ...value.map(v => `  - ${quote(v)}`)] : [`${it.key}: [${value.map(v => quote(v, true)).join(', ')}]`]) : [`${it.key}: ${quote(String(value).replace(/\s*\n\s*/g, ' '))}`];
  return it;
}
export const buildText = (items, body) => items.length ? `---\n${items.flatMap(i => i.raw).join('\n')}\n---\n${body}` : body;
export const goodKey = k => /^[\p{L}\p{N}_][\p{L}\p{N}_ -]*$/u.test(k);

export const LABELS = { type: 'Тип', status: 'Статус', project: 'Проєкт', area: 'Сфера', date: 'Дата', started: 'Початок', finished: 'Завершено', deadline: 'Дедлайн', topics: 'Теми', tags: 'Теги', aliases: 'Інші назви', source: 'Джерело', subject: 'Предмет', number: 'Номер', grade: 'Оцінка', url: 'Посилання', duration: 'Тривалість', theme: 'Рубрика', focus: 'Фокус', rating: 'Як пройшло', sport: 'Спорт', author: 'Автор', kind: 'Вид', role: 'Роль', period: 'Період', tools: 'Інструменти', figma: 'Figma', published: 'Опубліковано', contact: 'Контакт', price: 'Ціна, ₴', paid: 'Сплачено, ₴', hours: 'Години', orders: 'Замовлення', km: 'Кілометри', income: 'Дохід, ₴', tips: 'Чайові, ₴', bonus: 'Бонуси, ₴', expenses: 'Витрати, ₴', respondent: 'Респондент', segment: 'Сегмент', format: 'Формат', consent: 'Є згода', week: 'Тиждень', name: 'Ім\'я' };
const DATES = /^(date|deadline|started|finished|due|дата|дедлайн)$/i, NUMS = /^(hours|orders|km|income|tips|bonus|expenses|price|paid|number)$/;
// Яким полем зручно редагувати властивість
export function widget(it, options) {
  if (it.kind === 'raw' || it.kind === 'list' || it.kind === 'bool') return it.kind;
  if (DATES.test(it.key) ? !it.value || /^\d{4}-\d{2}-\d{2}$/.test(it.value) : /^\d{4}-\d{2}-\d{2}$/.test(it.value)) return 'date';
  if (it.key === 'type') return 'select';
  if (it.key === 'rating') return 'rating';
  if (/^(status|theme|kind|area)$/.test(it.key) && options.length) return 'pills';
  return NUMS.test(it.key) ? 'number' : 'text';
}
