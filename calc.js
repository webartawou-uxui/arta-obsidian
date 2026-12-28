// Прості формули з нотаток, наприклад `= round(this.income - this.expenses)`. Нічого, крім арифметики, не виконує
export function calc(src, vars) {
  const T = src.match(/\s*(this\.[\p{L}\w-]*[\p{L}\w]|[a-z]+|\d+(?:\.\d+)?|>=|<=|!=|[-+*/(),<>=])/giuy) || [];
  if (T.join('').length !== src.trimEnd().length) return null;
  const t = T.map(x => x.trim());
  let i = 0;
  const eat = x => { if (t[i++] !== x) throw 0; };
  const F = { round: (a, n = 0) => Math.round(a * 10 ** n) / 10 ** n, choice: (c, a, b) => c ? a : b, min: Math.min, max: Math.max, abs: Math.abs };
  const atom = () => {
    const x = t[i++];
    if (x === '-') return -atom();
    if (x === '(') { const v = cmp(); eat(')'); return v; }
    if (/^\d/.test(x)) return +x;
    if (/^this\./.test(x)) { const v = parseFloat(vars[x.slice(5)]); return Number.isFinite(v) ? v : 0; }
    if (!Object.hasOwn(F, x)) throw 0;
    eat('(');
    const a = [cmp()];
    while (t[i] === ',') { i++; a.push(cmp()); }
    eat(')');
    return F[x](...a);
  };
  const mul = () => { let v = atom(); while (/^[*/]$/.test(t[i])) v = t[i++] === '*' ? v * atom() : v / atom(); return v; };
  const add = () => { let v = mul(); while (/^[+-]$/.test(t[i])) v = t[i++] === '+' ? v + mul() : v - mul(); return v; };
  const cmp = () => { const v = add(), o = t[i]; if (!/^([<>]=?|!?=)$/.test(o || '')) return v; i++; const w = add(); return { '>': v > w, '<': v < w, '>=': v >= w, '<=': v <= w, '=': v === w, '!=': v !== w }[o]; };
  try { const v = cmp(); return i === t.length && Number.isFinite(v) ? Math.round(v * 100) / 100 : null; } catch { return null; }
}
