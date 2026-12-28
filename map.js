// Мапа сховища: папка — це коло, нотатка — крапка в ньому. Клік по колу наближає його.
import { esc, noteHref } from './md.js';
import { folder } from './util.js';

const NS = 'http://www.w3.org/2000/svg', cmp = (a, b) => a.localeCompare(b, 'uk', { numeric: true });

// Розкладає кола якнайближче до центра. wide розтягує розкладку під широкий екран
function pack(list, gap, wide = 1) {
  const done = [];
  for (const c of [...list].sort((a, b) => b.r - a.r)) {
    for (let i = 0; ; i++) {
      const a = i * 2.399963, d = 1.1 * Math.sqrt(i), x = Math.cos(a) * d * wide, y = Math.sin(a) * d;
      if (done.every(o => Math.hypot(o.x - x, o.y - y) >= o.r + c.r + gap)) { c.x = x; c.y = y; done.push(c); break; }
    }
  }
  return done;
}
// Коло, що вміщує всі інші: крок за кроком зсуваємо центр до найдальшого
function around(list) {
  let x = 0, y = 0;
  const far = () => list.reduce((m, c) => { const d = Math.hypot(c.x - x, c.y - y) + c.r; return d > m.d ? { d, c } : m; }, { d: 0, c: null });
  for (let k = .5; k > .002; k *= .93) { const { c } = far(); if (!c) break; x += (c.x - x) * k * .3; y += (c.y - y) * k * .3; }
  for (const c of list) { c.x -= x; c.y -= y; }
  x = y = 0;
  return far().d;
}

export class Atlas {
  constructor(notes, find) {
    this.dirs = new Map([['', { path: '', name: '', dirs: [], notes: [], total: 0 }]]);
    this.notes = new Map(); this.links = new Map(notes.map(f => [f.path, new Set()]));
    const dir = p => {
      if (!this.dirs.has(p)) { const d = { path: p, name: p.split('/').pop(), dirs: [], notes: [], total: 0 }; this.dirs.set(p, d); dir(folder(p)).dirs.push(d); }
      return this.dirs.get(p);
    };
    for (const f of notes) {
      const n = { path: f.path }; this.notes.set(f.path, n); dir(folder(f.path)).notes.push(n);
      for (let p = folder(f.path); ; p = folder(p)) { dir(p).total++; if (!p) break; }
      for (const m of f.text.matchAll(/\[\[([^\]|#^]+)/g)) {
        const to = find(m[1].replace(/\\$/, ''), f.path);
        if (to && to !== f.path && this.links.has(to)) { this.links.get(f.path).add(to); this.links.get(to).add(f.path); }
      }
    }
    for (const d of this.dirs.values()) d.dirs.sort((a, b) => cmp(a.name, b.name));
  }
  layout(wide) {
    if (this.wide === wide) return;
    this.wide = wide;
    const size = d => {
      for (const n of d.notes) n.r = 5 + Math.min(6, Math.sqrt(this.links.get(n.path).size) * 1.6);
      d.dirs.forEach(size);
      const all = [...d.dirs, ...d.notes];
      pack(all, d.path ? 5 : 12, d.path ? 1 : wide);
      d.r = d.path ? Math.max(16, around(all) + 8) : 0;
    };
    const root = this.dirs.get(''); size(root);
    const place = (d, x, y, depth) => { d.X = x; d.Y = y; d.depth = depth; for (const n of d.notes) { n.X = x + n.x; n.Y = y + n.y; } for (const c of d.dirs) place(c, x + c.x, y + c.y, depth + 1); };
    place(root, 0, 0, 0);
    const all = [...root.dirs, ...root.notes], lim = (k, s) => Math[s > 0 ? 'max' : 'min'](0, ...all.map(c => c[k] + s * c.r));
    this.box = { x: (lim('X', 1) + lim('X', -1)) / 2, y: (lim('Y', 1) + lim('Y', -1)) / 2, w: lim('X', 1) - lim('X', -1) || 1, h: lim('Y', 1) - lim('Y', -1) || 1 };
  }
  camera(at, w, h) {
    const d = this.dirs.get(at);
    if (!d?.path) return { x: this.box.x, y: this.box.y, k: Math.min((w - 32) / this.box.w, (h - 72) / this.box.h, 5) };
    return { x: d.X, y: d.Y, k: Math.min((Math.min(w, h) - 56) / (2 * d.r), 5) };
  }
  // o: { at, from, name, title, hot, href, pick }
  mount(el, o) {
    const w = el.clientWidth, h = el.clientHeight;
    this.layout(Math.max(1, Math.min(1.8, w / h * .85)));
    const dirs = [...this.dirs.values()].filter(d => d.path), notes = [...this.notes.values()], up = o.at ? folder(o.at) : '';
    const inAt = p => !o.at || p.startsWith(o.at + '/'), named = d => folder(d.path) === o.at;
    el.innerHTML = `<svg width="${w}" height="${h}" role="group" aria-label="Мапа папок"><rect class="sky" width="${w}" height="${h}"/>
      ${dirs.sort((a, b) => a.depth - b.depth).map(d => `<a href="${o.href(d.path === o.at ? up : d.path)}" ${named(d) ? `aria-label="${esc(o.name(d.name))}"` : 'tabindex="-1" aria-hidden="true"'} data-d="${esc(d.path)}"><circle class="bub${d.path === o.at ? ' at' : ''}"/></a>`).join('')}<g class="wires"></g>
      ${notes.map(n => `<a href="${noteHref(n.path)}" tabindex="-1" aria-label="${esc(o.title(n.path))}" data-n="${esc(n.path)}"><circle class="star${o.hot(n.path) ? ' hot' : ''}${inAt(n.path) ? '' : ' off'}"/></a>`).join('')}
      <g class="names">${dirs.filter(named).map(d => `<text data-t="${esc(d.path)}">${esc(o.name(d.name))}</text>`).join('')}</g></svg>`;
    const svg = el.firstElementChild, wires = svg.querySelector('.wires'), pairs = [];
    svg.querySelectorAll('[data-d]').forEach(a => pairs.push([a.firstElementChild, this.dirs.get(a.dataset.d)]));
    svg.querySelectorAll('[data-n]').forEach(a => pairs.push([a.firstElementChild, this.notes.get(a.dataset.n)]));
    const texts = [...svg.querySelectorAll('[data-t]')].map(t => [t, this.dirs.get(t.dataset.t)]);
    let cam, still = true;
    const draw = c => {
      cam = c;
      for (const [e, n] of pairs) { e.setAttribute('cx', (n.X - c.x) * c.k + w / 2); e.setAttribute('cy', (n.Y - c.y) * c.k + h / 2); e.setAttribute('r', n.dirs ? n.r * c.k : Math.min(18, n.r * c.k * .8)); }
      for (const [t, d] of texts) {
        const y = (d.Y - d.r - c.y) * c.k + h / 2, wide = d.r * 2 * c.k;
        t.setAttribute('x', (d.X - c.x) * c.k + w / 2); t.setAttribute('y', Math.max(18, y + 5));
        t.style.display = wide > 20 || o.at ? '' : 'none';
      }
    };
    const to = this.camera(o.at, w, h), from = o.from !== undefined && o.from !== o.at && this.dirs.has(o.from) ? this.camera(o.from, w, h) : null;
    if (from && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const start = performance.now(), step = t => {
        if (!svg.isConnected) return;
        const p = Math.min(1, Math.max(0, (t - start) / 520)), e = 1 - (1 - p) ** 3;
        draw({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k * (to.k / from.k) ** e });
        if (p < 1) requestAnimationFrame(step); else still = true;
      };
      still = false; draw(from); requestAnimationFrame(step);
    } else draw(to);

    let on = '';
    const pick = path => {
      if (path === on) return;
      on = path;
      const near = this.links.get(path) || new Set(), n = this.notes.get(path);
      wires.replaceChildren(...[...near].map(p => { const m = this.notes.get(p), l = document.createElementNS(NS, 'line'); for (const [k, v] of [['x1', (n.X - cam.x) * cam.k + w / 2], ['y1', (n.Y - cam.y) * cam.k + h / 2], ['x2', (m.X - cam.x) * cam.k + w / 2], ['y2', (m.Y - cam.y) * cam.k + h / 2]]) l.setAttribute(k, v); return l; }));
      svg.querySelectorAll('[data-n]').forEach(a => { a.firstElementChild.classList.toggle('on', a.dataset.n === path); a.firstElementChild.classList.toggle('near', near.has(a.dataset.n)); });
      o.pick(path);
    };
    // Поки мапа рухається, крапки самі пробігають під курсором, це не наведення
    svg.addEventListener('pointermove', e => { if (!still) return; const a = e.target.closest('[data-n]'); if (a && e.pointerType === 'mouse') pick(a.dataset.n); });
    // На телефоні перший дотик показує нотатку, другий відкриває
    svg.addEventListener('click', e => { const a = e.target.closest('[data-n]'); if (a && e.pointerType !== 'mouse' && e.pointerType && a.dataset.n !== on) { e.preventDefault(); pick(a.dataset.n); } });
  }
}
