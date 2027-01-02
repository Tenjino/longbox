// Copyright (c) 2026-2027 Matan Adler. All rights reserved.
// The account: everything the user owns is kept on the phone AND in their own locked place online (Supabase).
// The phone always comes first: the app works without internet, and every change goes up as soon as it can.
// The key below is public on purpose. What protects the data are the rules in the database: an account can only touch its own rows and photos (docs: setup in cloud/setup.sql).
// Nothing is ever removed online because it is missing on a phone. Only the user's own "Remove" does that, and even then the comic can be brought back.
import * as db from './store.js';
const URL_ = 'https://evfezroatqlhzlvbvbom.supabase.co', PUB = 'sb_publishable_y3KsgQjoeCrcq15H7YXFgA_8SNvUtCg', { kv, raw, watch } = db;
const KEYS = ['set', 'hist', 'upc', 'wish', 'boxes', 'badges', 'daily', 'checked', 'recent', 'postage', 'newsby', 'fast', 'lastbox', 'twins', 'learned', 'v20', 'terms'], SECRET = ['gkey', 'cvkey'];
// One fixed spelling for a value, so the same comic always gives the same fingerprint, also after a trip through the database
const canon = v => Array.isArray(v) ? '[' + v.map(x => canon(x === undefined ? null : x)).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join() + '}' : JSON.stringify(v ?? null);
const clean = v => JSON.parse(canon(v).replace(/\\u0000/g, ''));
export function hash(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
const H = v => hash(canon(clean(v))), b64 = u => btoa(String.fromCharCode(...u)), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/* ---------- signing in ---------- */
let me = kv.get('acct', null); export const user = () => me; const keep = a => { me = a; raw.kv('acct', a); };
const fail = (c, m) => Object.assign(Error(m || c), { code: c });
async function call(path, { method = 'POST', body, headers = {}, token, type = 'application/json' } = {}) {
  let r; try { r = await fetch(URL_ + path, { method, headers: { apikey: PUB, ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body == null ? {} : { 'Content-Type': type }), ...headers }, body: body == null ? undefined : type === 'application/json' ? JSON.stringify(body) : body, signal: AbortSignal.timeout(45000) }); } catch { throw fail('offline'); }
  if (r.ok) return r; const j = await r.json().catch(() => ({})); throw Object.assign(fail(j.error_code || j.code || j.error || 'http', j.msg || j.message || j.error_description || ''), { status: r.status });
}
const session = j => ({ a: j.access_token, r: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, id: j.user.id, email: j.user.email });
const locked = fn => navigator.locks ? navigator.locks.request('boxdive-auth', fn) : fn();
// A fresh ticket for every question. When the account says no for good, the user has to sign in again; the comics on the phone stay.
const ticket = () => locked(async () => {
  const a = kv.get('acct', null); if (!a) throw fail('out'); me = a; if (a.exp - Date.now() > 90000) return a.a;
  try { keep({ ...a, ...session(await (await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: a.r } })).json()) }); return me.a; } catch (e) { if (e.status === 400 || e.status === 401 || e.status === 403) { keep(null); kv.set('acctwas', a.email); throw fail('out'); } throw e; }
});
// The user's own Google and Comic Vine keys are locked with their password before they leave the phone, so online nobody can read them, not even the owner of the database
async function lockFor(pass, id) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('boxdive:' + id), iterations: 310000 }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
const seal = async (k, v) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(v))))); };
const unseal = async (k, s) => { const [iv, d] = s.split('.').map(un64); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, k, d))); };
export async function signIn(email, pass) { const a = session(await (await call('/auth/v1/token?grant_type=password', { body: { email, password: pass } })).json()); keep(a); await db.cachePut('ck:' + a.id, await lockFor(pass, a.id)).catch(() => {}); return a; }
const HOME = () => encodeURIComponent(location.origin + location.pathname);
export async function signUp(email, pass, data) { const j = await (await call('/auth/v1/signup?redirect_to=' + HOME(), { body: { email, password: pass, ...(data ? { data } : {}) } })).json(); if (j.access_token) { await signIn(email, pass); return 'in'; } return j.identities && !j.identities.length ? 'exists' : 'mail'; }
export const needMail = async () => !(await (await call('/auth/v1/settings', { method: 'GET' })).json()).mailer_autoconfirm;
export const forgot = email => call('/auth/v1/recover?redirect_to=' + HOME(), { body: { email } });
export async function newPass(token, pass) { await call('/auth/v1/user', { method: 'PUT', body: { password: pass }, token }); }
export async function signOut() { const a = me; keep(null); clearTimeout(timer); if (a) call('/auth/v1/logout?scope=local', { token: a.a }).catch(() => {}); }

/* ---------- saving and bringing back ---------- */
let x, timer, busy = null, again = false, st = { s: '', n: 0, of: 0, err: '' }; export const status = () => ({ ...st, last: kv.get('synced', 0), dirty: !!kv.get('unsaved', 0) });
const say = o => { st = { ...st, ...o }; x?.changed?.(); };
export function setup(hooks) {
  x = hooks;
  watch.fn = (kind, id) => { if (!me) return; if (kind === 'kv' && !KEYS.includes(id) && !SECRET.includes(id)) return; if (kind === 'photo' && /^tray-/.test(id)) return;
    if (kind === 'gone') raw.kv('gone', [...new Set([...kv.get('gone', []), id])]); else if (kind === 'item' && kv.get('gone', []).includes(id)) raw.kv('gone', kv.get('gone', []).filter(g => g !== id)); else if (kind === 'photo') raw.kv('newphotos', [...new Set([...kv.get('newphotos', []), id])]);
    raw.kv('unsaved', 1); clearTimeout(timer); timer = setTimeout(sync, kind === 'kv' ? 12000 : 4000); };
  document.addEventListener('visibilitychange', () => { if (!me) return; if (document.hidden ? kv.get('unsaved', 0) : Date.now() - kv.get('synced', 0) > 60000) sync(); }); addEventListener('online', () => me && sync()); setInterval(() => { if (me && !document.hidden) sync(); }, 3e5); if (me) setTimeout(sync, 2500);
}
export function sync() { if (!me) return Promise.resolve(false); if (busy) { again = true; return busy; } busy = round().finally(() => { busy = null; if (again) { again = false; clearTimeout(timer); timer = setTimeout(sync, 1500); } }); return busy; }
async function round() {
  const id = me.id, box = 'sync:' + id; say({ s: 'run', n: 0, of: 0, err: '' });
  try {
    await x.ready; const mem = await db.cacheGet(box).catch(() => null) || { cur: '', m: {} }, m = mem.m, first = !mem.cur, lock = await db.cacheGet('ck:' + id).catch(() => null), store = () => db.cachePut(box, mem).catch(() => {}); raw.kv('unsaved', 0);
    const items = () => x.items().filter(i => !i.sample), rest = async (q, o = {}) => call('/rest/v1/things' + q, { ...o, token: await ticket() });
    // 1. What is new online comes down
    // Something that was saved before is missing on this phone, and the user did not remove it: ask for the whole list again
    const has = k => { const [kind, ...r] = k.split(':'), t = r.join(':'); return kind === 'item' ? x.items().some(i => i.id === t) : kind === 'photo' ? x.hasPhoto(t) : kv.get(t, null) != null; }, lost = () => Object.keys(m).filter(k => !has(k) && !kv.get('gone', []).includes(k.split(':').slice(1).join(':')));
    if (lost().length) mem.cur = '';
    let at = mem.cur ? new Date(new Date(mem.cur) - 15000).toISOString() : '', seen = new Set(), touched = 0, settings = 0; const pics = [];
    for (;;) {
      const l = await (await rest(`?select=kind,id,data,gone,at${at ? '&at=gte.' + encodeURIComponent(at) : ''}&order=at.asc&limit=400`, { method: 'GET' })).json(), todo = l.filter(r => !seen.has(r.kind + r.id + r.at));
      for (const r of todo) {
        seen.add(r.kind + r.id + r.at); const k = r.kind + ':' + r.id, dead = kv.get('gone', []).includes(r.id);
        if (r.kind === 'item') {
          const mine = x.items().find(i => i.id === r.id), lh = mine && H(mine);
          if (r.gone) { if (mine && m[k] && lh === m[k]) { await raw.del(r.id); x.drop(r.id); touched++; } delete m[k]; continue; }
          if (!r.data?.series) continue; const rh = H(r.data); if (dead) continue; if (mine && (lh === rh || m[k] && lh !== m[k])) { if (lh === rh) m[k] = rh; continue; }
          await raw.item(r.data); x.put(r.data); m[k] = H(r.data); touched++;
        } else if (r.kind === 'photo') { if (!r.gone && !dead && r.data?.h && (m[k] !== r.data.h || !x.hasPhoto(r.id)) && !kv.get('newphotos', []).includes(r.id)) pics.push([r.id, r.data.h]); }
        else if (KEYS.includes(r.id) || SECRET.includes(r.id)) {
          let v; if (SECRET.includes(r.id)) { if (!lock || !r.data?.e) continue; try { v = await unseal(lock, r.data.e); } catch { continue; } } else v = r.data?.v; if (v == null) continue;
          const mine = kv.get(r.id, null), lh = mine == null || mine === '' ? null : H(mine), rh = H(v); if (lh === rh) m[k] = rh; else if (!lh || !m[k] || lh === m[k]) { raw.kv(r.id, v); m[k] = rh; settings++; }
        }
      }
      if (l.length) mem.cur = at = l.at(-1).at; if (l.length < 400 || !todo.length) break; await store(); if (first) say({ n: touched });
    }
    for (const [n, [pid, h]] of pics.entries()) { say({ s: 'down', n, of: pics.length }); const r = await call(`/storage/v1/object/authenticated/photos/${id}/${encodeURIComponent(pid)}`, { method: 'GET', token: await ticket() }).catch(e => { if (e.code === 'offline') throw e; return null; }); if (!r) continue; const f = await r.blob(), d = await new Promise(ok => { const q = new FileReader(); q.onload = () => ok(q.result); q.readAsDataURL(f); }); await raw.photo(pid, d); x.photo(pid, d); m['photo:' + pid] = h; touched++; if (n % 10 === 9) await store(); }
    for (const k of lost()) delete m[k];
    await store(); if (touched) x.redraw();
    // 2. What is new here goes up
    const up = async rows => { for (let i = 0; i < rows.length; i += 40) { const part = rows.slice(i, i + 40); say({ s: 'up', n: i, of: rows.length }); await rest('?on_conflict=user_id,kind,id', { body: part.map(({ h, ...r }) => r), headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }); for (const r of part) { const k = r.kind + ':' + r.id; if (r.gone) delete m[k]; else m[k] = r.h; } await store(); } };
    const gone = kv.get('gone', []); if (gone.length) { await up(gone.flatMap(g => ['item', 'photo'].map(kind => ({ kind, id: g, gone: true })))); raw.kv('gone', kv.get('gone', []).filter(g => !gone.includes(g))); }
    const rows = []; for (const i of items()) { const h = H(i); if (m['item:' + i.id] !== h) rows.push({ kind: 'item', id: i.id, data: clean(i), gone: false, h }); }
    for (const k of KEYS) { const v = kv.get(k, null); if (v != null) { const h = H(v); if (m['kv:' + k] !== h) rows.push({ kind: 'kv', id: k, data: { v: clean(v) }, gone: false, h }); } }
    if (lock) for (const k of SECRET) { const v = kv.get(k, ''); if (v) { const h = H(v); if (m['kv:' + k] !== h) rows.push({ kind: 'kv', id: k, data: { e: await seal(lock, v) }, gone: false, h }); } }
    await up(rows);
    const fresh = kv.get('newphotos', []), own = new Set(items().map(i => i.id)), send = (await db.photoKeys()).filter(p => !/^tray-/.test(p) && own.has(p) && (!m['photo:' + p] || fresh.includes(p)));
    for (const [n, p] of send.entries()) { say({ s: 'photos', n, of: send.length }); const d = await db.getPhoto(p), f = typeof d === 'string' && d.startsWith('data:image/') ? await (await fetch(d)).blob() : null; if (!f || f.size > 5e6) continue; const h = hash(d); await call(`/storage/v1/object/photos/${id}/${encodeURIComponent(p)}`, { body: f, type: f.type, headers: { 'x-upsert': 'true' }, token: await ticket() }); await up([{ kind: 'photo', id: p, data: { h, n: f.size }, gone: false, h }]); raw.kv('newphotos', kv.get('newphotos', []).filter(q => q !== p)); }
    await store(); raw.kv('synced', Date.now()); raw.kv('backupAt', Date.now()); say({ s: 'ok', err: '' }); if (settings && first) x.reload(); return true;
  } catch (e) { raw.kv('unsaved', 1); if (e.code !== 'out' && e.code !== 'offline') console.warn('account', e.code, e.message); say({ s: e.code === 'out' ? 'out' : e.code === 'offline' ? 'off' : 'bad', err: `${e.code || ''} ${e.message || ''}`.trim().slice(0, 140) }); return false; }
}
export async function removed() { return (await (await call('/rest/v1/things?select=id,data,at&kind=eq.item&gone=is.true&data=not.is.null&order=at.desc&limit=100', { method: 'GET', token: await ticket() })).json()); }
export async function bringBack(r) { for (const kind of ['item', 'photo']) await call(`/rest/v1/things?kind=eq.${kind}&id=eq.${encodeURIComponent(r.id)}`, { method: 'PATCH', body: { gone: false }, token: await ticket() }); await sync(); }
export async function deleteAccount() {
  const t = await ticket(), id = me.id; for (;;) { const l = await (await call('/storage/v1/object/list/photos', { body: { prefix: id, limit: 500 }, token: t })).json(); if (!l.length) break; await call('/storage/v1/object/photos', { method: 'DELETE', body: { prefixes: l.map(f => id + '/' + f.name) }, token: t }); if (l.length < 500) break; }
  await call('/rest/v1/rpc/delete_me', { body: {}, token: t }); keep(null); await db.cachePut('sync:' + id, null); await db.cachePut('ck:' + id, null);
}

/* ---------- the administrator and the released version ---------- */
// The database decides who is the administrator, not the app: only that account can change the number of the released version
export async function isAdmin() { return (await (await call('/rest/v1/admins?select=user_id', { method: 'GET', token: await ticket() })).json()).length > 0; }
export async function released() { return (await (await call('/rest/v1/release?select=v&id=eq.1', { method: 'GET' })).json())[0]?.v || 0; }
export async function release(v) { const l = await (await call('/rest/v1/release?id=eq.1', { method: 'PATCH', body: { v }, token: await ticket(), headers: { Prefer: 'return=representation' } })).json(); if (!l.length) throw fail('admin'); return l[0].v; }
