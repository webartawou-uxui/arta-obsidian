// Захист і зв'язок із GitHub.
// Нотаток і ключів у коді сайту немає. Токен лежить лише в цьому браузері, зашифрований паролем (PBKDF2 + AES-GCM),
// а копія нотаток для швидкого відкриття зашифрована тим самим ключем.
const API = 'https://api.github.com';
const ROUNDS = 600000;
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { ignoreBOM: true });
export class ApiError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

// ---------- Сховище браузера ----------
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('arta-obsidian', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('blobs'); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(new ApiError(0, 'Браузер не дає зберігати дані. Вимкни приватний режим.'));
});
let db;
async function idb(store, mode, fn) {
  db ??= await open();
  return new Promise((ok, no) => { const t = db.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
}
const get = (s, k) => idb(s, 'readonly', o => o.get(k)), put = (s, k, v) => idb(s, 'readwrite', o => o.put(v, k)), del = (s, k) => idb(s, 'readwrite', o => o.delete(k));

// ---------- Шифрування ----------
async function derive(password, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(key, value) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv, ct: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value))) }; }
const unseal = async (key, b) => JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.iv }, key, b.ct)));

export function b64(text) { const b = enc.encode(text); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }
const bytes = s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0));
export const unb64 = s => dec.decode(bytes(s));

export class Session {
  constructor(key, conf) { this.key = key; this.conf = conf; }
  static hasDevice = async () => !!await get('kv', 'device');
  // Перше підключення: перевіряємо токен і те, що репозиторій справді приватний
  static async connect({ repo, token, password }) {
    const m = /^(?:https?:\/\/github\.com\/)?([\w-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(repo.trim());
    if (!m) throw new ApiError(400, 'Репозиторій має бути як ім\'я/назва');
    token = token.trim();
    if (!/^github_pat_\w+$/.test(token)) throw new ApiError(400, 'Потрібен токен, що починається з github_pat_. Старі токени ghp_ відкривають забагато.');
    const s = new Session(null, { owner: m[1], repo: m[2], token });
    const info = await s.req('');
    if (!info.private) throw new ApiError(400, 'Цей репозиторій публічний, твої нотатки побачить будь-хто. Зроби його приватним і спробуй ще раз.');
    s.conf.branch = info.default_branch;
    const salt = crypto.getRandomValues(new Uint8Array(16));
    s.key = await derive(password, salt);
    await Session.forget();
    await put('kv', 'device', { salt, ...await seal(s.key, s.conf) });
    return s;
  }
  static async unlock(password) {
    const d = await get('kv', 'device'), key = await derive(password, d.salt);
    try { return new Session(key, await unseal(key, d)); } catch { throw new ApiError(401, 'Пароль не підходить'); }
  }
  static async resume() {
    const r = await get('kv', 'key'), d = r && await get('kv', 'device');
    if (!r || !d) return null;
    if (r.until < Date.now()) { await del('kv', 'key'); return null; }
    try { return new Session(r.key, await unseal(r.key, d)); } catch { return null; }
  }
  // Ключ неможливо прочитати з браузера як текст, ним можна лише користуватися
  remember(days) { return put('kv', 'key', { key: this.key, until: Date.now() + days * 864e5 }); }
  static lock = () => del('kv', 'key');
  static async forget() { await idb('kv', 'readwrite', o => o.clear()); await idb('blobs', 'readwrite', o => o.clear()); }
  async cacheGet(k) { try { const b = await get('blobs', k); return b && await unseal(this.key, b); } catch { return undefined; } }
  async cachePut(k, v) { try { await put('blobs', k, await seal(this.key, v)); } catch {} }
  // Назви нотаток у браузері теж не лишаємо відкритим текстом
  async draftName(path) { return 'draft:' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(this.conf.repo + '/' + path)))].map(b => b.toString(16).padStart(2, '0')).join(''); }
  async draftGet(path) { return this.cacheGet(await this.draftName(path)); }
  async draftPut(path, v) { return this.cachePut(await this.draftName(path), v); }
  async draftDel(path) { return this.cacheDel(await this.draftName(path)); }
  cacheDel(k) { return del('blobs', k).catch(() => {}); }
  async cacheKeep(keys) {
    try { const all = await idb('blobs', 'readonly', o => o.getAllKeys()), keep = new Set(keys); await idb('blobs', 'readwrite', o => { for (const k of all) if (/^b:/.test(k) && !keep.has(k)) o.delete(k); }); } catch {}
  }

  async req(path, { method = 'GET', body, accept = 'application/vnd.github+json' } = {}) {
    const { owner, repo, token } = this.conf;
    let r;
    try {
      r = await fetch(`${API}/repos/${owner}/${repo}${path}`, { method, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { authorization: `Bearer ${token}`, accept, 'x-github-api-version': '2022-11-28', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    } catch { throw new ApiError(0, 'Немає зв\'язку з GitHub. Перевір інтернет.'); }
    if (r.ok) return accept.endsWith('.sha') ? r.text() : r.json();
    const msg = (await r.json().catch(() => ({}))).message || '';
    if (r.status === 401) throw new ApiError(401, 'GitHub не приймає токен. Можливо, він закінчився: створи новий і підключи пристрій заново.');
    if (r.status === 429 || (r.status === 403 && /rate limit/i.test(msg))) throw new ApiError(429, 'GitHub просить зачекати. Спробуй за кілька хвилин.');
    if (r.status === 403) throw new ApiError(403, 'Токен не має права на запис. Потрібен дозвіл Contents: Read and write.');
    if (r.status === 404) throw new ApiError(404, path ? 'Такої нотатки немає' : 'Не бачу такого репозиторію. Перевір назву й чи додано його до токена.');
    if (r.status === 409 && /empty/i.test(msg)) throw new ApiError(410, 'Репозиторій порожній. Спершу завантаж у нього сховище.');
    if (r.status === 409 || r.status === 422) throw new ApiError(409, 'Нотатку тим часом змінено в іншому місці');
    throw new ApiError(r.status, `GitHub відповів помилкою ${r.status}`);
  }
}
