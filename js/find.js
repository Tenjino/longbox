// Finding comics: the built-in list first, then all of Comic Vine live (with the user's own free key, kept on this phone).
import { kv, cacheGet, cachePut } from './store.js';
import { local } from './api.js';
import { SERIES, slug } from './data.js';
import { near } from './scan.js';

const IMG = 'https://comicvine.gamespot.com/a/uploads/', HOME = 'https://comicvine.gamespot.com/api/';
export const connected = () => !!kv.get('cvkey', '');
export const disconnect = () => kv.set('cvkey', '');
let last = 0, n = 0, queue = Promise.resolve();
function call(path, params, key) {
  return new Promise((ok, no) => {
    const cb = `lbcv${++n}`, s = document.createElement('script'), end = (f, v) => { clearTimeout(t); delete window[cb]; window[cb] = () => delete window[cb]; s.remove(); f(v); };
    const t = setTimeout(() => end(no, Error('slow')), 20000);
    window[cb] = j => j.status_code === 1 ? end(ok, j) : end(no, Error(j.error || 'refused'));
    s.onerror = () => end(no, Error('refused')); s.referrerPolicy = 'no-referrer';
    s.src = `${HOME}${path}/?${new URLSearchParams({ api_key: key, format: 'jsonp', json_callback: cb, ...params })}`; document.head.append(s);
  });
}
// One request at a time with a short gap, which is what Comic Vine asks for
const cv = (path, params, key = kv.get('cvkey', '')) => { if (!key) return Promise.reject(Error('nokey')); const run = async () => { const w = 350 - (Date.now() - last); if (w > 0) await new Promise(r => setTimeout(r, w)); last = Date.now(); return call(path, params, key); }; const p = queue.then(run, run); queue = p.catch(() => {}); return p; };
export async function connect(key, unchecked) { key = key.trim(); if (!/^[\da-f]{40}$/i.test(key)) throw Error('shape'); if (!unchecked) await cv('types', { limit: 1 }, key); kv.set('cvkey', key); }

const PUB = p => /marvel|timely|^atlas|^epic|^icon$|^max$/i.test(p || '') ? 'Marvel' : /^dc|vertigo|national|wildstorm|milestone|all-american/i.test(p || '') ? 'DC' : (p || 'Other').replace(/ (Comics|Publishing|Entertainment|Studios|Productions|Press)$/, '');
const text = (h, max) => { const d = new DOMParser().parseFromString(h || '', 'text/html'); d.querySelectorAll('figure,table,h1,h2,h3,h4').forEach(x => x.remove()); const s = d.body.textContent.replace(/\s+/g, ' ').trim(); if (s.length <= max) return s; const c = s.slice(0, max), e = c.lastIndexOf('. '); return e > 120 ? c.slice(0, e + 1) : c.replace(/\s\S*$/, '') + '...'; };
const pic = i => { const u = i?.medium_url || ''; return /default|blank|no_image/i.test(u) || !u.startsWith(IMG) ? '' : u.slice(IMG.length); };

/* ---- the list ---- */
const squash = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '');
const words = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
const prep = s => { s.q = squash(s.name).replace(/^the(?=.{3})/, ''); s.w = words(s.name); return s; };
let all = [], building = null;
export const total = () => all.length;
export function build(catalog) {
  return building ??= (async () => {
    const list = catalog.map(s => prep({ ...s })), vols = new Set(list.map(s => s.vol)), slugs = new Set(list.map(s => s.slug));
    for (const s of SERIES) if (!slugs.has(slug(s.name, s.year))) list.push(prep({ ...s, slug: slug(s.name, s.year) }));
    const idx = await local('index.json', null);
    for (const [vol, name, year, count, p, img] of idx?.rows || []) if (!vols.has(vol)) list.push(prep({ slug: 'v' + vol, vol, name, year, count, pub: idx.pubs[p], img: img ? idx.base + img : '' }));
    all = list; if (!idx) building = null; return list;
  })();
}
export const rebuild = () => { building = null; };
export function parse(q) {
  const t = q.trim().split(/\s+/), r = { full: q.trim(), year: 0, num: '' };
  for (let k = 0; k < 2 && t.length > 1; k++) { const m = /^(#?)\(?(\d{1,4}(?:\.\d)?)\)?$/.exec(t.at(-1)); if (!m) break; const v = +m[2]; if (!m[1] && v >= 1930 && v <= new Date().getFullYear() + 1 && !r.year) r.year = v; else if (!r.num) r.num = String(v); else break; t.pop(); }
  r.name = t.join(' '); return r;
}
export function search(q, max = 60) {
  const p = parse(q), out = []; if (squash(p.name).length < 1) return out;
  const tries = [[squash(p.name).replace(/^the(?=.{3})/, ''), words(p.name).filter(w => w !== 'the' || p.name.length < 5), 0]]; if (p.full !== p.name) tries.push([squash(p.full).replace(/^the(?=.{3})/, ''), words(p.full), 25]);
  for (const s of all) {
    let b = 0; for (const [sq, ws, plus] of tries) { if (!sq) continue; let v = s.q === sq ? 100 : s.q.startsWith(sq) ? 66 : ws.every(w => s.w.some(x => x.startsWith(w))) ? 52 : sq.length > 3 && s.q.includes(sq) ? 40 : 0; if (v) b = Math.max(b, v + plus); }
    if (!b) continue;
    if (p.year) b += s.year === p.year ? 45 : s.year < p.year && (s.end || s.year + (s.count || 1) / 11) >= p.year ? 22 : -15;
    if (p.num && s.count && +p.num > (s.top || s.count * 1.3 + 5)) b -= s.top ? 60 : 35; else if (p.num && +p.num > 99 && s.top) b += 25;
    out.push([b + Math.log2((s.count || 1) + 1) * 5 + (s.core ? 12 : 0), s]);
  }
  if (!out.length) { const ws = words(p.name).filter(w => w.length > 2); if (ws.length) for (const s of all) { let h = 0; for (const w of ws) h += Math.max(0, ...s.w.map(x => near(w, x))); if (h >= ws.length * .75) out.push([h * 20 + Math.log2((s.count || 1) + 1) * 3, s]); } }
  return out.sort((a, b) => b[0] - a[0]).slice(0, max).map(x => x[1]);
}
export async function searchLive(q) {
  const p = parse(q), have = new Set(all.map(s => s.vol)), out = [];
  const j = await cv('search', { resources: 'volume', query: p.name, limit: 50, field_list: 'id,name,start_year,publisher,count_of_issues,image' });
  for (const v of j.results) { if (!v.name || have.has(v.id)) continue; const s = prep({ slug: 'v' + v.id, vol: v.id, name: v.name.trim(), year: +v.start_year || 0, count: v.count_of_issues, pub: PUB(v.publisher?.name), img: pic(v.image) ? IMG + pic(v.image) : '' }); all.push(s); out.push(s); }
  return out;
}
// Read a cover: score every series name against the words found on it
export function fromCover(textOnCover) {
  const seen = [...new Set(words(textOnCover).filter(w => w.length > 1))].slice(0, 80), memo = new Map(), skip = new Set(['the', 'of', 'and', 'in', 'on', 'a', 'to']); if (!seen.length) return [];
  const hit = w => { if (!memo.has(w)) memo.set(w, Math.max(0, ...seen.map(x => near(x, w)))); return memo.get(w); };
  const out = []; for (const s of all) { const ws = [...new Set(s.w)].filter(w => !skip.has(w)); if (!ws.length || ws.length === 1 && ws[0].length < 4) continue; if (ws.length === 1 && (ws[0].length < 6 || hit(ws[0]) < 1)) continue; // one short word matches by accident too often
    const h = ws.reduce((t, w) => t + hit(w), 0), v = h / ws.length + h * .12; if (h / ws.length >= .6) out.push([v + Math.log2((s.count || 1) + 1) * .025 + (s.core ? .05 : 0), s]); }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 14).map(x => x[1]);
}
export const bySlug = k => all.find(s => s.slug === k);
// Series that go up to a high issue number are few, so the number alone narrows the choice
export const canHave = (s, num) => !num || (s.top ? s.top >= +num && s.low <= +num : !s.count || s.count * 1.3 + 5 >= +num);
export function withNumber(num, pub, text = '') {
  const seen = words(text), said = s => s.w.filter(w => w.length > 3 && seen.some(x => near(x, w) > .7)).length;
  return all.filter(s => s.top && canHave(s, num) && (!pub || s.pub === pub)).map(s => [said(s), s]).sort((a, b) => b[0] - a[0] || a[1].count - b[1].count).map(x => x[1]);
}
export const sameName = name => { const q = squash(name).replace(/^the(?=.{3})/, ''); return all.filter(s => s.q === q).sort((a, b) => b.year - a.year); };
export function resolve(name, year) { const q = squash(name).replace(/^the(?=.{3})/, ''), c = all.filter(s => s.q === q && (!year || s.year <= year && (s.end || s.year + (s.count || 1) / 6 + 2) >= year)); return c.sort((a, b) => year ? b.year - a.year || (b.count || 0) - (a.count || 0) : (b.count || 0) - (a.count || 0))[0]; }

/* ---- issues and stories ---- */
const mem = new Map();
export function seriesFile(k) { if (!mem.has(k)) mem.set(k, get(k).then(d => { if (!d) mem.delete(k); return d; })); return mem.get(k); }
async function get(k) {
  if (!/^v\d+$/.test(k) || bySlug(k)?.at) { const d = await local(`series/${k}.json`, null); if (d) return d; }
  const vol = +(/^v(\d+)$/.exec(k)?.[1] || bySlug(k)?.vol || 0); if (!vol) return null;
  const old = await cacheGet('s' + vol).catch(() => null); if (old && (Date.now() - old.at < 7 * 864e5 || !connected())) return old;
  if (!connected()) return null;
  try {
    const rows = []; let s = bySlug(k);
    for (let o = 0; o < 3000; o += 100) { const j = await cv('issues', { filter: 'volume:' + vol, sort: 'id:asc', limit: 100, offset: o, field_list: 'id,issue_number,name,cover_date,image,volume' }); rows.push(...j.results); if (rows.length >= j.number_of_total_results || !j.results.length) break; }
    const d = { name: s?.name || rows[0]?.volume?.name || '', year: s?.year || +(rows[0]?.cover_date || '').slice(0, 4), vol, base: IMG, at: Date.now(), issues: rows.map(i => [i.id, String(i.issue_number), i.name || '', i.cover_date || '', pic(i.image)]).sort((a, b) => parseFloat(a[1]) - parseFloat(b[1]) || a[3].localeCompare(b[3])) };
    if (!rows.length) return null; await cachePut('s' + vol, d).catch(() => {}); return d;
  } catch { return old || null; }
}
export async function seriesInfo(d) {
  if (d.info || !d.vol) return d.info || null; const c = await cacheGet('i' + d.vol).catch(() => null); if (c) return d.info = c; if (!connected()) return null;
  try { const r = (await cv('volume/4050-' + d.vol, { field_list: 'id,deck,description,characters,people' })).results, top = (l, k) => (l || []).sort((a, b) => b.count - a.count).slice(0, k).map(x => x.name); d.info = { about: text(r.description || r.deck, 520), chars: top(r.characters, 12), people: top(r.people, 6) }; await cachePut('i' + d.vol, d.info).catch(() => {}); return d.info; } catch { return null; }
}
export async function issueInfo(cid) {
  const c = await cacheGet('d' + cid).catch(() => null); if (c) return c; if (!connected()) return null;
  try { const r = (await cv('issue/4000-' + cid, { field_list: 'id,name,deck,description,character_credits,person_credits,story_arc_credits,cover_date,store_date' })).results, d = { name: r.name || '', about: text(r.deck || r.description, 420), chars: (r.character_credits || []).slice(0, 14).map(x => x.name), by: (r.person_credits || []).filter(p => /writer|artist|penc|cover|ink/i.test(p.role)).slice(0, 8).map(p => [p.name, p.role]), arcs: (r.story_arc_credits || []).slice(0, 3).map(a => a.name) }; await cachePut('d' + cid, d).catch(() => {}); return d; } catch { return null; }
}
