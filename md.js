import { calc } from './calc.js';
import { frontmatter } from './util.js';
// Невеликий Markdown для нотаток Obsidian. Увесь текст екранується, HTML з нотаток не виконується.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const noteHref = p => '#/n/' + encodeURIComponent(p);
const PLUGINS = ['dataview', 'dataviewjs', 'tasks', 'meta-bind', 'meta-bind-button', 'button', 'excalidraw'];
const IMG = /\.(png|jpe?g|gif|webp|svg|avif)$/i;

// tree: { files, images }. Obsidian шукає за повним шляхом або лише за назвою
export function resolver(tree) {
  const full = new Map(), base = new Map();
  for (const p of [...tree.files.map(f => f.path), ...tree.images]) {
    const k = p.toLowerCase().replace(/\.md$/, '');
    full.set(k, p);
    const b = k.split('/').pop();
    if (!base.has(b) || p.length < base.get(b).length) base.set(b, p);
  }
  return (t, from = '') => {
    let k = t.trim().replace(/\\/g, '/').replace(/^\//, '').replace(/\.md$/i, '').toLowerCase();
    if (/^\.\.?\//.test(k)) {
      const out = from.toLowerCase().split('/').slice(0, -1);
      for (const part of k.split('/')) { if (part === '..') out.pop(); else if (part !== '.') out.push(part); }
      k = out.join('/');
    }
    return full.get(k) || base.get(k) || null;
  };
}

// Один рядок, наприклад текст задачі
export const renderLine = (t, find) => render(t.replace(/^([#>\-*+]|\d+[.)])(?=\s|$)/, '\\$1'), { find }).replace(/^<p>|<\/p>$/g, '');

export function render(src, { find = () => null, path = '', tasks = true } = {}) {
  let fm;
  const front = () => fm ??= frontmatter(src);
  const inline = s => {
    const keep = [], hold = h => `\u0000${keep.push(h) - 1}\u0000`;
    s = s.replace(/\u0000/g, '').replace(/(`+)(.+?)\1/g, (_, t, c) => {
      c = c.trim();
      // формули Dataview і поля Meta Bind показуємо готовим значенням
      const sum = /^=\s*(.+)$/.exec(c), input = /^(?:INPUT|VIEW)\[.*?:\s*([\p{L}\w-]+)\]$/u.exec(c), v = sum ? calc(sum[1], front()) : input ? front()[input[1]] ?? '' : null;
      return hold(v === null ? `<code>${esc(c)}</code>` : `<strong>${esc(v === '' ? '—' : v)}</strong>`);
    });
    s = s.replace(/\\([\\`*_{}[\]()#+\-.!|~=>])/g, (_, c) => hold(esc(c)));
    s = s.replace(/(!?)\[\[([^\]|#]*)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g, (_, bang, t, h = '', a) => {
      const hit = t.trim() ? find(t, path) : path;
      if (bang && hit && IMG.test(hit)) return hold(`<img loading="lazy" data-img="${esc(hit)}" alt="${esc(t)}"${/^\d+$/.test(a || '') ? ` width="${a}"` : ''}>`);
      const text = esc(a || (t.trim() ? t.split('/').pop() + h.replace('#', ' › ') : h.slice(1)));
      if (hit && !IMG.test(hit)) return hold(`<a href="${noteHref(hit)}">${text}</a>`);
      return hold(`<a href="#" class="missing" data-act="create" data-id="${esc(t.trim())}" title="Такої нотатки ще немає">${text}</a>`);
    });
    s = s.replace(/(!?)\[([^\]]*)\]\((<[^>]+>|[^)\s]+)(?:\s+"[^"]*")?\)/g, (all, bang, t, u) => {
      u = u.replace(/^<|>$/g, '');
      const web = /^https?:\/\//i.test(u);
      let local = null;
      if (!web && !/^[a-z][a-z\d+.-]*:/i.test(u)) { try { local = find(decodeURIComponent(u.split('#')[0]), path); } catch {} }
      if (bang) return web ? hold(`<img loading="lazy" src="${esc(u)}" alt="${esc(t)}">`) : local && IMG.test(local) ? hold(`<img loading="lazy" data-img="${esc(local)}" alt="${esc(t)}">`) : hold(esc(all));
      if (web || /^mailto:/i.test(u)) return hold(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t || u)}</a>`);
      return local && !IMG.test(local) ? hold(`<a href="${noteHref(local)}">${esc(t)}</a>`) : hold(esc(t || u));
    });
    s = s.replace(/https?:\/\/[^\s<>\u0000]+[^\s<>\u0000.,;:!?)'"»]/g, u => hold(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>`));
    s = s.replace(/(^|\s)#([\p{L}\p{N}_/-]*[\p{L}_][\p{L}\p{N}_/-]*)/gu, (_, sp, t) => sp + hold(`<a href="#" class="tagx" data-act="find" data-id="#${esc(t)}">#${esc(t)}</a>`));
    s = esc(s)
      .replace(/\*\*(?=\S)(.+?)\*\*(?!\*)/g, '<strong>$1</strong>').replace(/(^|[^\p{L}\p{N}])__(?=\S)(.+?)__(?![\p{L}\p{N}])/gu, '$1<strong>$2</strong>')
      .replace(/\*(?=\S)([^*]+?)\*/g, '<em>$1</em>').replace(/(^|[^\p{L}\p{N}])_(?=\S)([^_]+?)_(?![\p{L}\p{N}])/gu, '$1<em>$2</em>')
      .replace(/~~(.+?)~~/g, '<del>$1</del>').replace(/==(.+?)==/g, '<mark>$1</mark>');
    for (let i = 0; i < 4 && s.includes('\u0000'); i++) s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => keep[n]);
    return s;
  };
  const LI = /^(\s*)([-*+]|\d{1,9}[.)])(?:\s+(.*)|$)/, width = s => s.replace(/\t/g, '    ').length;
  const special = l => /^\s*(#{1,6}\s|>|```|~~~)/.test(l) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l) || LI.test(l);

  // lines: [{ t: рядок, n: його номер у файлі }]
  function list(L, i) {
    const first = LI.exec(L[i].t), ind = width(first[1]), ord = /\d/.test(first[2]), out = [];
    while (i < L.length) {
      if (!L[i].t.trim()) { if (L[i + 1] && LI.test(L[i + 1].t) && width(LI.exec(L[i + 1].t)[1]) >= ind) { i++; continue; } break; }
      const m = LI.exec(L[i].t);
      if (!m || width(m[1]) < ind || (width(m[1]) === ind && /\d/.test(m[2]) !== ord)) break;
      const n = L[i].n, task = /^\[(.)\]\s+(.*)$/.exec(m[3] || '');
      const text = [task ? task[2] : m[3] || ''], sub = [];
      i++;
      while (i < L.length && L[i].t.trim() && !(LI.test(L[i].t) && width(LI.exec(L[i].t)[1]) <= ind)) {
        if (LI.test(L[i].t)) { const r = list(L, i); sub.push(r.html); i = r.i; }
        else if (special(L[i].t) && width(/^\s*/.exec(L[i].t)[0]) <= ind) break;
        else { text.push(L[i].t.trim()); i++; }
      }
      const body = text.map(inline).join('<br>');
      if (task) {
        const on = task[1] !== ' ';
        out.push(`<li class="task${on ? ' done' : ''}"><button type="button" class="check" role="checkbox" aria-checked="${on}" aria-label="${esc(task[2])}" ${tasks ? `data-act="task" data-id="${n}"` : 'disabled'}>${on ? '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 6.500 4.800 9 10 3.500"/></svg>' : ''}</button><div class="tx">${body}</div>${sub.join('')}</li>`);
      } else out.push(`<li>${body}${sub.join('')}</li>`);
    }
    const start = ord ? parseInt(first[2], 10) : 1;
    return { html: ord ? `<ol${start !== 1 ? ` start="${start}"` : ''}>${out.join('')}</ol>` : `<ul>${out.join('')}</ul>`, i };
  }
  const cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => inline(c.trim().replace(/\\\|/g, '|')));
  function blocks(L) {
    const out = [];
    for (let i = 0; i < L.length;) {
      const l = L[i].t;
      let m;
      if (!l.trim()) { i++; continue; }
      if ((m = /^\s*(```+|~~~+)/.exec(l))) {
        const code = [];
        i++;
        while (i < L.length && !L[i].t.trim().startsWith(m[1])) code.push(L[i++].t);
        i++;
        const kind = l.trim().slice(m[1].length).trim().split(/\s/)[0].toLowerCase();
        out.push(PLUGINS.includes(kind) ? '<p class="only">Цей блок працює лише в Obsidian</p>' : `<pre><code>${esc(code.join('\n'))}</code></pre>`);
      } else if ((m = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l))) { out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i++; }
      else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push('<hr>'); i++; }
      else if (/^\s*>/.test(l)) {
        const q = [];
        while (i < L.length && /^\s*>/.test(L[i].t)) { q.push({ t: L[i].t.replace(/^\s*>\s?/, ''), n: L[i].n }); i++; }
        const c = /^\[!([\w-]+)\][+-]?\s*(.*)$/.exec(q[0].t);
        out.push(`<blockquote>${c ? `<p class="callt">${inline(c[2] || c[1])}</p>` : ''}${blocks(c ? q.slice(1) : q)}</blockquote>`);
      } else if (LI.test(l)) { const r = list(L, i); out.push(r.html); i = r.i; }
      else if (l.includes('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(L[i + 1]?.t || '') && L[i + 1].t.includes('-')) {
        const head = cells(l), rows = [];
        i += 2;
        while (i < L.length && L[i].t.includes('|')) rows.push(cells(L[i++].t));
        out.push(`<div class="tbl"><table><thead><tr>${head.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      } else {
        const p = [];
        do p.push(inline(L[i++].t.trim())); while (i < L.length && L[i].t.trim() && !special(L[i].t));
        out.push(`<p>${p.join('<br>')}</p>`);
      }
    }
    return out.join('');
  }
  let L = src.replace(/^\uFEFF/, '').split(/\r?\n/).map((t, n) => ({ t: t.replace(/%%.*?%%/g, ''), n })), props = '';
  if (L[0].t.trim() === '---') {
    const end = L.findIndex((l, i) => i && l.t.trim() === '---');
    if (end > 0) {
      const rows = [];
      for (const { t } of L.slice(1, end)) {
        const m = /^([^\s:][^:]*):\s*(.*)$/.exec(t);
        if (m) rows.push([m[1], m[2].replace(/^\[(?!\[)(.*)\]$/, '$1').replace(/^["']|["']$/g, '')]);
        else if (rows.length && /^\s*-\s+/.test(t)) { const r = rows[rows.length - 1]; r[1] += (r[1] ? ', ' : '') + t.replace(/^\s*-\s+/, ''); }
      }
      if (rows.length) props = `<div class="panel props">${rows.map(([k, v]) => `<span class="t2">${esc(k)}</span><span>${inline(v)}</span>`).join('')}</div>`;
      L = L.slice(end + 1);
    }
  }
  return props + blocks(L);
}
