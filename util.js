// Дати й робота з текстом нотаток
export const pad = n => String(n).padStart(2, '0');
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const shift = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };

// Формат дат Obsidian. null, якщо у форматі є назви місяців чи інше, що залежить від мови
export function formatDate(d, fmt) {
  let ok = true;
  const out = fmt.replace(/\[([^\]]*)\]|[A-Za-z]+/g, (tok, lit) => {
    if (lit !== undefined) return lit;
    let rest = tok, s = '';
    while (rest) {
      const m = rest.match(/^(YYYY|YY|MM(?!M)|M(?!M)|DD(?!D)|D(?!D|o)|HH|mm)/);
      if (!m) { ok = false; return tok; }
      s += { YYYY: d.getFullYear(), YY: pad(d.getFullYear() % 100), MM: pad(d.getMonth() + 1), M: d.getMonth() + 1,
        DD: pad(d.getDate()), D: d.getDate(), HH: pad(d.getHours()), mm: pad(d.getMinutes()) }[m[0]];
      rest = rest.slice(m[0].length);
    }
    return s;
  });
  return ok ? out : null;
}

// Межі розділу: [рядок заголовка, рядок після розділу] або null
export function section(lines, heading) {
  let start = -1, level = 0, fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) fence = !fence;
    if (fence) continue;
    const h = /^(#{1,6})\s+(.*?)\s*$/.exec(lines[i]);
    if (!h) continue;
    if (start < 0) { if (h[2] === heading) { start = i; level = h[1].length; } }
    else if (h[1].length <= level) return [start, i];
  }
  return start < 0 ? null : [start, lines.length];
}
// Дописує пункти в кінець розділу, а якщо його немає, створює внизу. Порожня задача "- [ ]" замінюється
export function addTo(text, heading, items) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n', lines = text.split(/\r?\n/), block = items.flatMap(i => i.split('\n'));
  if (!block.length) return text;
  const s = section(lines, heading);
  if (!s) {
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    if (lines.length) lines.push('');
    lines.push(`## ${heading}`, ...block, '');
    return lines.join(eol);
  }
  let [start, at] = s;
  const end = at;
  while (at > start + 1 && !lines[at - 1].trim()) at--;
  const blank = lines.findIndex((l, i) => i > start && i < end && /^\s*[-*+]\s*(\[ \]\s*)?$/.test(l));
  if (blank > 0) lines.splice(blank, 1, ...block);
  else {
    lines.splice(at, 0, ...block);
    if (at + block.length === lines.length) lines.push('');
  }
  return lines.join(eol);
}
export const item = (prefix, value) => `- ${prefix}${value.trim().replace(/\r?\n+/g, '\n  ')}`;

export function frontmatter(text) {
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/.exec(text), out = {};
  for (const l of m ? m[1].split(/\r?\n/) : []) { const x = /^([^\s:#-][^:]*):\s*(.*)$/.exec(l); if (x) out[x[1].trim()] = x[2].trim().replace(/^(["'])(.*)\1$/, '$2'); }
  return out;
}
// Міняє поля на початку нотатки, решту тексту не чіпає
export function setFront(text, values) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n', m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/.exec(text), lines = m ? m[1].split(/\r?\n/) : [];
  for (const [k, v] of Object.entries(values)) { const i = lines.findIndex(l => l.startsWith(k + ':')); if (i < 0) lines.push(`${k}: ${v}`); else lines[i] = `${k}: ${v}`; }
  return `---${eol}${lines.join(eol)}${eol}---` + (m ? text.slice(m[0].length) : eol + text);
}
// Задачі у форматі плагіна Tasks: "- [ ] текст 📅 2026-12-30"
export function tasks(text) {
  const out = [];
  let fence = false;
  text.split(/\r?\n/).forEach((l, line) => {
    if (/^\s*(>\s*)*(```|~~~)/.test(l)) fence = !fence;
    const m = !fence && /^\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[(.)\]\s+(.*\S)/.exec(l);
    if (!m) return;
    const due = /📅\uFE0F?\s*(\d{4}-\d{2}-\d{2})/u.exec(m[2])?.[1] || null;
    const clean = m[2].replace(/(📅|✅|⏳|🛫|➕|❌)\uFE0F?\s*\d{4}-\d{2}-\d{2}/gu, '').replace(/[🔺⏫🔼🔽⏬]\uFE0F?/gu, '').replace(/🔁[^📅✅⏳🛫➕]*/gu, '').trim();
    out.push({ line, done: !/[ /]/.test(m[1]), dropped: m[1] === '-', text: clean, due, repeat: m[2].includes('🔁'), hot: /[🔺⏫]/u.test(m[2]) });
  });
  return out;
}
export const plain = t => t.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/, '').replace(/```[\s\S]*?```/g, ' ').replace(/%%.*?%%/g, ' ').replace(/^(\s*>\s*)+\[![\w-]+\][+-]?/gm, ' ').replace(/!\[\[[^\]]*\]\]/g, ' ')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*((>\s*)*([-*+]( \[.\])?|\d+\.)(\s|$)|#{1,6}\s|>+\s?)/gm, '')
  .replace(/^\s*[|:-]+\s*$/gm, '').replace(/[*_`~=]{1,3}/g, '').replace(/\s+/g, ' ').trim();
export const moodOf = t => { const m = /^\s*- \*\*Настрій:\*\*\s*([1-5])(?!\d)/m.exec(t) || /^\s*- \*\*Настрій увечері:\*\*\s*([1-5])(?!\d)/m.exec(t); return m ? +m[1] : null; };
export const title = p => p.replace(/\.md$/, '').split('/').pop();
export const folder = p => p.split('/').slice(0, -1).join('/');

// Номер тижня за ISO: тиждень належить року, у якому його четвер
export const monday = k => shift(k, -((fromKey(k).getDay() + 6) % 7));
export function weekId(k) { const t = fromKey(shift(monday(k), 3)), first = new Date(t.getFullYear(), 0, 1, 12); return `${t.getFullYear()}-W${pad(1 + Math.floor(Math.round((t - first) / 864e5) / 7))}`; }
