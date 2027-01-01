// Дві міні-гри на перерву. У приватні налаштування пишеться лише новий рекорд
import { dayKey } from './util.js';

export function games(c) {
  const { icon, btn, act, card, modal, close, show, vault } = c;
  const V = () => vault(), $ = s => document.querySelector(s), best = k => V()?.settings.games?.[k]?.n || 0, rnd = (a, b) => a + Math.random() * (b - a);
  const NAMES = { ray: ['Промінь', 'sparkle', 'Повертай дзеркала й доведи світло до цілі'], ball: ['Не впусти', 'volleyball', 'Тримай м\'яч у повітрі й лови кільця'] };
  const told = k => !best(k) ? 'Грати' : k === 'ray' ? `Рівень ${best(k) + 1}` : `Рекорд ${best(k)}`;
  function homeCard() {
    return card('game-controller', 'Міні-ігри', `<div class="rows">${Object.entries(NAMES).map(([k, [n, i, t]]) => `<button type="button" class="item thing playrow" ${act('play', k)}>${icon(i, 24)}<span class="col f" style="gap:0"><span class="strong">${n}</span><span class="small t2">${t}</span></span><span class="small t2">${told(k)}</span></button>`).join('')}</div>`);
  }
  async function finish(k, n, why) {
    const old = best(k), up = n > old;
    modal(`<span class="t2">${NAMES[k][0]}. ${why}</span><div class="row g24" style="align-items:flex-end"><span class="score">${n}</span><span class="col" style="gap:0"><span class="h3">${up ? old ? 'Новий рекорд!' : 'Перший рекорд!' : n === old && n ? 'Рівно рекорд' : 'Непогано'}</span><span class="t2">${up ? old ? `Було ${old}` : 'Є що побивати' : `Рекорд ${old}`}</span></span></div><div class="row g8" style="justify-content:flex-end">${btn('Досить', '', 'secondary', 'close')}${btn('Ще раз', 'shuffle', 'accent', 'play', k)}</div>`);
    if (up) { await V().saveSettings({ games: { ...V().settings.games, [k]: { n, day: dayKey(new Date()) } } }); const r = $('#main .playrow'); if (r) await show(); }
  }
  const head = (k, left, right) => `<div class="row between"><span class="row g8">${icon(NAMES[k][1])}<span class="h3">${NAMES[k][0]}</span></span><span class="row g12"><span class="hud">${left}</span>${right}<button type="button" class="iconbtn" aria-label="Закрити" ${act('close')}>${icon('x', 18)}</button></span></div>`;

  // ---------- Промінь ----------
  // Рівень виростає з номера, тож він однаковий на всіх пристроях і завжди має розв'язок: спершу малюється шлях, а тоді дзеркала збиваються
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], turn = (d, m) => (m ? [1, 0, 3, 2] : [3, 2, 1, 0])[d];
  function seed(n) { let h = Math.imul(n + 11, 2654435761); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
  function level(n) {
    const r = seed(n), N = Math.min(8, 5 + Math.floor(n / 6)), K = Math.min(9, 2 + Math.floor(n / 2.5)), pick = k => Math.floor(r() * k);
    for (let attempt = 0; ; attempt++) {
      const turns = Math.max(2, K - Math.floor(attempt / 60)), start = pick(N), cells = new Map(), path = []; let x = -1, y = start, d = 0, ok = true; const used = new Set();
      for (let k = 0; k <= turns && ok; k++) {
        let room = 0; while (true) { const a = x + DX[d] * (room + 1), b = y + DY[d] * (room + 1); if (a < 0 || b < 0 || a >= N || b >= N || cells.has(a + ',' + b)) break; room++; }
        const go = []; for (let s = 1; s <= room; s++) if (!used.has(`${x + DX[d] * s},${y + DY[d] * s}`)) go.push(s); if (!go.length) { ok = false; break; }
        const step = go[pick(go.length)]; for (let s = 1; s <= step; s++) { const key = `${x + DX[d] * s},${y + DY[d] * s}`; used.add(key); path.push(key); } x += DX[d] * step; y += DY[d] * step;
        if (k === turns) cells.set(x + ',' + y, { kind: 'end' }); else { const m = pick(2); cells.set(x + ',' + y, { kind: 'glass', right: m, m }); d = turn(d, m); }
      }
      if (!ok) continue;
      const clear = [...new Set(path)].filter(k => !cells.has(k)), gems = n < 3 ? 0 : Math.min(3, 1 + Math.floor(n / 8)); for (let g = 0; g < gems && clear.length; g++) cells.set(clear.splice(pick(clear.length), 1)[0], { kind: 'gem' });
      const free = []; for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (!used.has(a + ',' + b)) free.push(a + ',' + b); for (let g = 0; g < Math.min(10, 1 + n) && free.length; g++) cells.set(free.splice(pick(free.length), 1)[0], { kind: 'glass', m: pick(2) });
      const need = [...cells.values()].filter(c => 'right' in c); need.forEach(c => { if (r() < .6) c.m ^= 1; }); const lv = { N, start, cells }; if (trace(lv).won) need[pick(need.length)].m ^= 1; if (!trace(lv).won) return lv;
    }
  }
  function trace({ N, start, cells }) {
    let x = -1, y = start, d = 0, end = false; const dots = [[-.5, y]], lit = new Set();
    for (let i = 0; i < 400; i++) { x += DX[d]; y += DY[d]; if (x < 0 || y < 0 || x >= N || y >= N) { dots.push([x - DX[d] * .5, y - DY[d] * .5]); break; } const c = cells.get(x + ',' + y); if (!c) continue; if (c.kind === 'gem') lit.add(x + ',' + y); else { dots.push([x, y]); if (c.kind === 'end') { end = true; break; } d = turn(d, c.m); } }
    return { dots, lit, end, won: end && [...cells].every(([k, c]) => c.kind !== 'gem' || lit.has(k)) };
  }
  function ray() {
    let n = best('ray') + 1, lv = level(n), busy = false;
    modal(`${head('ray', 'Рівень <b id="gscore"></b>', '')}<div class="beam" id="beam"></div><div class="row between"><span class="small t2 f" id="ghint"></span>${btn('Підказка', 'lightbulb', 'secondary', 'rayhint')}</div>`, 'play');
    const box = $('#beam'), say = (won, t) => { const all = [...lv.cells.values()].filter(c => c.kind === 'gem').length; $('#ghint').textContent = won ? 'Є! Світло дійшло' : all ? `Запали кристали: ${t.lit.size} із ${all}, і доведи промінь до кола` : 'Натискай на дзеркала й доведи промінь до кола'; };
    function draw(focus) {
      const { N, cells } = lv, t = trace(lv), P = v => (v + .5) * 10; $('#gscore').textContent = n; box.style.gridTemplateColumns = `repeat(${N}, minmax(0, 1fr))`; box.classList.toggle('won', t.won); let html = '';
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = x + ',' + y, c = cells.get(k); html += c?.kind === 'glass' ? `<button type="button" class="spot" data-spot="${k}" aria-label="Дзеркало, ряд ${y + 1}, стовпець ${x + 1}"><svg viewBox="0 0 10 10"><path class="mir" d="${c.m ? 'M2 2 8 8' : 'M2 8 8 2'}"/></svg></button>` : `<span class="spot">${c ? `<svg viewBox="0 0 10 10">${c.kind === 'gem' ? `<path class="gem${t.lit.has(k) ? ' lit' : ''}" d="M5 1.6 7.8 4.6 5 8.6 2.2 4.6z"/>` : `<circle class="goalring${t.end ? ' lit' : ''}" cx="5" cy="5" r="2.7"/>`}</svg>` : ''}</span>`; }
      box.innerHTML = `${html}<svg class="light" viewBox="0 0 ${N * 10} ${N * 10}"><polyline points="${t.dots.map(([x, y]) => `${P(x)},${P(y)}`).join(' ')}"/></svg>`; say(t.won, t); if (focus) box.querySelector(`[data-spot="${focus}"]`)?.focus();
      if (t.won && !busy) { busy = true; if (n > best('ray')) V().saveSettings({ games: { ...V().settings.games, ray: { n, day: dayKey(new Date()) } } }).then(() => { const r = $('#main .playrow .small:last-child'); if (r) r.textContent = told('ray'); }).catch(() => {}); setTimeout(() => { if (!box.isConnected) return; n++; lv = level(n); busy = false; draw(); }, 1100); }
    }
    box.onclick = e => { const b = e.target.closest('[data-spot]'); if (!b || busy) return; lv.cells.get(b.dataset.spot).m ^= 1; draw(b.dataset.spot); };
    hint = () => { if (busy || !box.isConnected) return; const k = [...lv.cells].find(([, c]) => 'right' in c && c.m !== c.right); if (k) { k[1].m = k[1].right; draw(k[0]); } };
    draw();
  }
  let hint = () => {};

  // ---------- Не впусти ----------
  function ball() {
    modal(`${head('ball', '<b id="gscore">0</b>', '')}<canvas id="court" tabindex="0" aria-label="Майданчик. Веди руки мишкою, пальцем або стрілками"></canvas><span class="small t2">Веди руки мишкою чи пальцем. Кільце дає +5, а край рук відбиває м'яч убік</span>`, 'play');
    const cv = $('#court'), g = cv.getContext('2d'), W = 360, H = 440, R = 17, dpr = Math.min(2, devicePixelRatio || 1), accent = getComputedStyle(document.documentElement).getPropertyValue('--wink').trim() || '#b7ff5a', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    cv.width = W * dpr; cv.height = H * dpr; g.scale(dpr, dpr);
    let px = W / 2, aim = W / 2, keys = 0, bx = W / 2, by = 90, vx = 35, vy = 0, spin = 0, hits = 0, rings = 0, last = 0, flash = 0, pops = [], over = false, ring = { x: 90, y: 130, a: 0 }; const floor = H - 52, half = () => Math.max(30, 48 - hits * .5), score = () => hits + rings * 5;
    const key = down => e => { if (!cv.isConnected) return; const d = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code]; if (!d) return; e.preventDefault(); e.stopPropagation(); if (down) keys = d; else if (keys === d) keys = 0; }, kd = key(true), ku = key(false);
    addEventListener('keydown', kd, true); addEventListener('keyup', ku, true); const stop = () => { removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); };
    cv.onpointermove = cv.onpointerdown = e => { const r = cv.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H); aim = clamp((e.clientX - r.left - (r.width - W * k) / 2) / k, 20, W - 20); };
    const place = () => { ring = { x: rnd(50, W - 50), y: rnd(80, 210), a: 0 }; };
    function draw() {
      g.fillStyle = '#101010'; g.fillRect(0, 0, W, H); g.strokeStyle = '#242424'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, floor + 22); g.lineTo(W, floor + 22); g.stroke();
      g.globalAlpha = Math.min(1, ring.a); g.strokeStyle = '#ffc247'; g.lineWidth = 5; g.beginPath(); g.arc(ring.x, ring.y, 29, 0, 7); g.stroke(); g.globalAlpha = 1;
      const h = half(); g.strokeStyle = flash > 0 ? '#fff' : accent; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(px - h, floor - 5); g.quadraticCurveTo(px, floor + 9, px + h, floor - 5); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(bx, floor + 22, clamp(R * (by / floor), 5, R), 3, 0, 0, 7); g.fill();
      g.save(); g.translate(bx, by); g.rotate(spin); g.fillStyle = '#ededed'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.strokeStyle = '#6ea8ff'; g.lineWidth = 2.5; for (let i = 0; i < 3; i++) { g.rotate(Math.PI * 2 / 3); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(R * .75, -R * .1, R * .62, -R * .76); g.stroke(); } g.restore();
      g.textAlign = 'center'; g.font = '700 18px system-ui'; for (const p of pops) { g.globalAlpha = clamp(p.t * 2, 0, 1); g.fillStyle = '#ffc247'; g.fillText('+5', p.x, p.y - (1 - p.t) * 34); } g.globalAlpha = 1;
      if (!hits && !over) { g.fillStyle = '#a2a2a2'; g.font = '500 15px system-ui'; g.fillText('Тримай м\'яч у повітрі', W / 2, 250); }
    }
    function step(dt) {
      if (keys) aim = clamp(aim + keys * 460 * dt, 20, W - 20); px += (aim - px) * Math.min(1, dt * 22); const G = Math.min(1150, 620 + hits * 11); vy += G * dt; bx += vx * dt; by += vy * dt; spin += vx * dt / R * .6; flash -= dt; ring.a += dt * 3; pops = pops.filter(p => (p.t -= dt) > 0);
      if (bx < R) { bx = R; vx = Math.abs(vx) * .9; } if (bx > W - R) { bx = W - R; vx = -Math.abs(vx) * .9; }
      if (ring.a > 1 && Math.hypot(bx - ring.x, by - ring.y) < 30) { rings++; pops.push({ x: ring.x, y: ring.y, t: 1 }); place(); }
      const off = bx - px, h = half(); if (vy > 0 && by + R > floor - 6 && by < floor + 6 && Math.abs(off) < h + 10) { by = floor - 6 - R; vy = -Math.sqrt(2 * G * rnd(255, 290)); vx = clamp(vx * .35 + off / h * 190, -260, 260); hits++; flash = .1; }
      if (by > floor + 12) over = true;
    }
    function frame(ts) {
      if (!cv.isConnected) return stop(); const dt = Math.min(.05, (ts - (last || ts)) / 1000); last = ts; for (let i = 0; i < 3 && !over; i++) step(dt / 3); $('#gscore').textContent = score(); draw();
      if (over) { stop(); return setTimeout(() => cv.isConnected && finish('ball', score(), `Торкань: ${hits}, кілець: ${rings}`), 600); } requestAnimationFrame(frame);
    }
    cv.focus({ preventScroll: true }); draw(); requestAnimationFrame(frame);
  }
  return { homeCard, actions: { play: k => (k === 'ray' ? ray : ball)(), rayhint: () => hint() } };
}
