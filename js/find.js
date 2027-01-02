// Finding comics: the built-in list first, then all of Comic Vine live (with the user's own free key, kept on this phone).
import { kv, cacheGet, cachePut } from './store.js';
import { local } from './api.js';
import { SERIES, slug } from './data.js';
import { near, decodeUPC } from './scan.js';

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
export async function connect(key, unchecked) { key = key.trim(); if (!/^[\da-f]{40}$/i.test(key)) throw Error('shape'); if (!unchecked) await cv('types', { limit: 1 }, key); kv.set('cvkey', key); mem.clear(); }

const PUB = p => /marvel|timely|^atlas|^epic|^icon$|^max$/i.test(p || '') ? 'Marvel' : /^dc|vertigo|national|wildstorm|milestone|all-american/i.test(p || '') ? 'DC' : (p || 'Other').replace(/ (Comics|Publishing|Entertainment|Studios|Productions|Press)$/, '');
const text = (h, max) => { const d = new DOMParser().parseFromString(h || '', 'text/html'); d.querySelectorAll('figure,table,h1,h2,h3,h4').forEach(x => x.remove()); const s = d.body.textContent.replace(/\s+/g, ' ').trim(); if (s.length <= max) return s; const c = s.slice(0, max), e = c.lastIndexOf('. '); return e > 120 ? c.slice(0, e + 1) : c.replace(/\s\S*$/, '') + '...'; };
const pic = i => { const u = i?.medium_url || ''; return /default|blank|no_image/i.test(u) || !u.startsWith(IMG) ? '' : u.slice(IMG.length); };

/* ---- the list ---- */
const squash = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9\u05d0-\u05ea]+/g, '');
const words = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9\u05d0-\u05ea]+/g, ' ').trim().split(' ').filter(Boolean);
const prep = s => { s.q = squash(s.name).replace(/^the(?=.{3})/, ''); s.w = words(s.name); return s; };
let all = [], building = null; const slugs = new Map(), gids = new Map();
const add = s => { all.push(s); slugs.set(s.slug, s); if (s.gid) gids.set(s.gid, s); return s; };
export const total = () => all.length;
export function build(catalog) {
  return building ??= (async () => {
    const lib = await local('library.json', null) || await local('index.json', null), vols = new Map(); all = []; slugs.clear(); gids.clear();
    for (const s of catalog) { const x = add(prep({ ...s })); vols.set(x.vol, x); }
    for (const s of SERIES) if (!slugs.has(slug(s.name, s.year))) add(prep({ ...s, slug: slug(s.name, s.year) }));
    for (const [vol, name, year, count, p, img, gid, low, top] of lib?.rows || []) {
      const x = vol && vols.get(vol); if (x) { if (gid) { x.gid = gid; gids.set(gid, x); x.top = Math.max(x.top || 0, top); x.low = Math.min(x.low ?? low, low); } continue; }
      add(prep({ slug: vol ? 'v' + vol : 'g' + gid, vol, gid, name, year, count, pub: lib.pubs[p], img: img ? lib.base + img : '', ...(gid ? { low, top } : {}) }));
    }
    if (!lib) building = null; return all;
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
  for (const v of j.results) { if (!v.name || have.has(v.id)) continue; const s = prep({ slug: 'v' + v.id, vol: v.id, name: v.name.trim(), year: +v.start_year || 0, count: v.count_of_issues, pub: PUB(v.publisher?.name), img: pic(v.image) ? IMG + pic(v.image) : '' }); add(s); out.push(s); }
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
export const bySlug = k => slugs.get(k) || gids.get(+(/^g(\d+)$/.exec(k)?.[1] || 0));
// Series that go up to a high issue number are few, so the number alone narrows the choice
export const canHave = (s, num) => !num || (s.top ? s.top >= +num && s.low <= +num : !s.count || s.count * 1.3 + 5 >= +num);
export function withNumber(num, pub, text = '') {
  const seen = words(text), said = s => s.w.filter(w => w.length > 3 && seen.some(x => near(x, w) > .7)).length;
  return all.filter(s => s.top && canHave(s, num) && (!pub || s.pub === pub)).map(s => [said(s), s]).sort((a, b) => b[0] - a[0] || a[1].count - b[1].count).map(x => x[1]);
}
export const sameName = name => { const q = squash(name).replace(/^the(?=.{3})/, ''); return all.filter(s => s.q === q).sort((a, b) => b.year - a.year); };
export function resolve(name, year) { const q = squash(name).replace(/^the(?=.{3})/, ''), c = all.filter(s => s.q === q && (!year || s.year <= year && (s.end || s.year + (s.count || 1) / 6 + 2) >= year)); return c.sort((a, b) => year ? b.year - a.year || (b.count || 0) - (a.count || 0) : (b.count || 0) - (a.count || 0))[0]; }
// The only series with this name in the whole library, whatever year was typed
export const onlyOne = (name, num) => { const l = sameName(name).filter(s => canHave(s, num)); return l.length === 1 ? l[0] : null; };

/* ---- issues and stories ---- */
const mem = new Map();
// Every other cover this issue was sold with
export const otherCovers = async cid => ((await local(`var/${cid % 1024}.json`, null))?.[cid] || []).map(u => IMG + 'scale_medium/' + u);
export function seriesFile(k) { if (!mem.has(k)) mem.set(k, get(k).then(d => { if (!d) mem.delete(k); return d; })); return mem.get(k); }
async function get(k) {
  if (!/^v\d+$/.test(k) || bySlug(k)?.at) { const d = await local(`series/${k}.json`, null); if (d) return d; }
  const me = bySlug(k); if (me && !me.vol && connected()) await adopt(me);
  const vol = +(/^v(\d+)$/.exec(k)?.[1] || me?.vol || 0), plain = () => numbers(+(me?.gid || /^g(\d+)$/.exec(k)?.[1] || 0), me); if (!vol) return plain();
  const more = (await local(`more/${vol % 512}.json`, null))?.[vol]; if (more) return { name: more.n, year: more.y, vol, base: IMG + 'scale_medium/', issues: more.i };
  const old = await cacheGet('s' + vol).catch(() => null); if (old && (Date.now() - old.at < 7 * 864e5 || !connected())) return old;
  if (!connected()) return plain();
  try {
    const rows = []; let s = bySlug(k);
    for (let o = 0; o < 3000; o += 100) { const j = await cv('issues', { filter: 'volume:' + vol, sort: 'id:asc', limit: 100, offset: o, field_list: 'id,issue_number,name,cover_date,image,volume' }); rows.push(...j.results); if (rows.length >= j.number_of_total_results || !j.results.length) break; }
    const d = { name: s?.name || rows[0]?.volume?.name || '', year: s?.year || +(rows[0]?.cover_date || '').slice(0, 4), vol, base: IMG, at: Date.now(), issues: rows.map(i => [i.id, String(i.issue_number), i.name || '', i.cover_date || '', pic(i.image)]).sort((a, b) => parseFloat(a[1]) - parseFloat(b[1]) || a[3].localeCompare(b[3])) };
    if (!rows.length) return plain(); await cachePut('s' + vol, d).catch(() => {}); return d;
  } catch { return old || plain(); }
}
// Issue numbers and dates without covers, from the Grand Comics Database files
async function numbers(gid, s) {
  const l = gid && (await local(`gcd/i/${gid % 1024}.json`, null))?.[gid]; if (!l) return null;
  return { name: s?.name || '', year: s?.year || 0, vol: s?.vol || 0, gid, base: IMG, issues: l.map(([n, d]) => [0, n, '', d, '']).sort((a, b) => parseFloat(a[1]) - parseFloat(b[1]) || a[3].localeCompare(b[3])) };
}
// With a key, look for the same series on Comic Vine so its covers can be used
async function adopt(s) {
  const tried = kv.get('twins', {}), t = tried[s.gid]; if (t?.vol) { s.vol = t.vol; return; } if (t && Date.now() - t.at < 14 * 864e5) return;
  try { const r = (await cv('search', { resources: 'volume', query: s.name, limit: 50, field_list: 'id,name,start_year,publisher,count_of_issues,image' })).results.filter(v => v.name && squash(v.name).replace(/^the(?=.{3})/, '') === s.q && Math.abs((+v.start_year || 0) - s.year) < 2).sort((a, b) => Math.abs(a.count_of_issues - s.count) - Math.abs(b.count_of_issues - s.count))[0]; if (r) s.vol = r.id; tried[s.gid] = { vol: r?.id || 0, at: Date.now() }; kv.set('twins', tried); } catch { /* stay without covers */ }
}
// The barcode list: which comic carries this code. b comes from decodeUPC.
export async function byBarcode(b) {
  const code = b.upc.replace(/^0+/, ''), f = await local(`gcd/b/${Number(code.slice(0, -1)) % 1024}.json`, null), l = f?.c?.[code]; if (!l) return [];
  const exact = b.add ? l.filter(e => e[0] === b.add) : [], num = b.num ? l.filter(e => e[2] === b.num) : [];
  let hit = exact.length ? exact : num.length ? num : l; if (!exact.length && !num.length && b.num) { const one = [...new Set(l.map(e => e[1]))]; hit = one.length === 1 ? [[b.add, one[0], b.num]] : l; }
  const seen = new Set(), out = []; out.exact = !!exact.length;
  for (const [, gid, num] of hit) { if (seen.has(gid + '|' + num)) continue; seen.add(gid + '|' + num); const [name, year, pub] = f.s[gid]; out.push({ num, s: gids.get(gid) || { slug: 'g' + gid, gid, vol: 0, name, year, count: 0, pub: PUB(pub) } }); }
  return out;
}
// Best series for what the photo finder read: same name first, then the closest start year that can hold the issue
export function match(o) {
  const fair = s => canHave(s, o.num) && (!o.year || !s.year || s.year <= o.year + 1), sc = s => (s.year && o.start ? -Math.min(Math.abs(s.year - o.start), 30) : 0) + (PUB(o.pub) === s.pub ? 12 : 0) + (s.vol ? 2 : 0) + Math.log2((s.count || 1) + 1);
  const same = sameName(o.name).filter(fair), pool = same.length ? same : search(o.name).filter(fair).slice(0, 12);
  return { sure: same.length > 0, list: pool.map(s => [sc(s), s]).sort((a, b) => b[0] - a[0]).map(x => x[1]) };
}
// A barcode that was read by eye or by Google can have a wrong digit. The last digit is a checksum over the others.
const codeOk = t => { const d = t.padStart(13, '0'); let s = 0; for (let i = 0; i < 12; i++) s += +d[i] * (i % 2 ? 3 : 1); return (10 - s % 10) % 10 === +d[12]; };
const dollars = p => { const t = String(p || ''), c = /(\d+)\s*(¢|cents?)/i.exec(t), m = /(\d+)[.,](\d\d)/.exec(t); return c ? +c[1] / 100 : m ? +m[1] + +m[2] / 100 : 0; };
// Collected books are kept as series too, with volumes as their numbers
const BOOK = /^(hc|sc|gn|tpb?|ogn|volume|vol\.?|book|collected)\b|\b(tpb|trade paperback|hardcover|softcover|omnibus|graphic novel|collected edition)\b/i;
// A cover price that could not have been on a comic of that year
const odd = (p, y) => !!p && !!y && (p >= 5.5 && y < 2018 || p >= 4.5 && y < 2012 || p >= 3.5 && y < 2006 || p <= .35 && y > 1980 || p <= 1 && y > 1993 || p <= 2.25 && y > 2007 || p <= 2.99 && y > 2020);
// From what Google read to one series. Many series started again from #1, so the name and the number are not enough:
// the barcode decides, then the real date of that issue and the price on the cover. doubt: two of them fit about equally well.
export async function place(o) {
  const b = decodeUPC(String(o.code || '')); if (b && (b.book || b.num) && codeOk(b.upc)) { const l = await byBarcode(b).catch(() => []), me = squash(o.name).replace(/^the(?=.{3})/, ''), hit = (l.exact || b.book) && l.filter(e => { const q = squash(e.s.name).replace(/^the(?=.{3})/, ''); return q === me || q.includes(me) || me.includes(q); }); if (hit?.length === 1) return { sure: true, list: [hit[0].s], num: hit[0].num || o.num, variant: [b.cover > 1 ? `Cover ${b.cover}` : '', b.printing > 1 ? `Printing ${b.printing}` : ''].filter(Boolean).join(', '), upc: b.upc, doubt: false }; }
  const m = match(o), same = sameName(o.name).filter(s => canHave(s, o.num)); if (!o.num || same.length < 2) return { ...m, num: o.num, doubt: false };
  const p = dollars(o.price), US = PUB(o.pub), l = await Promise.all(same.slice(0, 14).map(async s => {
    const d = await seriesFile(s.slug).catch(() => null), i = d?.issues.find(i => String(i[1]) === String(o.num)), y = +(i?.[3] || '').slice(0, 4) || 0;
    return [(o.year && y ? (d => d ? 1 - 2.5 * Math.min(d, 5) : 0)(Math.abs(y - o.year)) : 0) + (o.start && s.year ? -Math.min(Math.abs(s.year - o.start), 12) : 0) + (US === s.pub ? 12 : 0) + (i ? 4 : 0) + (s.vol ? 4 : 0) + Math.min(4, Math.log2((s.count || 1) + 1)) - (odd(p, y || s.year) ? 40 : 0) - (i && BOOK.test(i[2] || '') !== p > 12 ? 9 : 0), s];
  })); l.sort((a, b) => b[0] - a[0]); return { sure: true, list: l.map(e => e[1]), num: o.num, doubt: l[0][0] - l[1][0] < 4 };
}
export async function seriesInfo(d) {
  if (d.info || !d.vol) return d.info || null; const c = await cacheGet('i' + d.vol).catch(() => null); if (c) return d.info = c; if (!connected()) return null;
  try { const r = (await cv('volume/4050-' + d.vol, { field_list: 'id,deck,description,characters,people' })).results, top = (l, k) => (l || []).sort((a, b) => b.count - a.count).slice(0, k).map(x => x.name); d.info = { about: text(r.description || r.deck, 520), chars: top(r.characters, 12), people: top(r.people, 6) }; await cachePut('i' + d.vol, d.info).catch(() => {}); return d.info; } catch { return null; }
}
export async function issueInfo(cid) {
  const c = await cacheGet('e' + cid).catch(() => null); if (c) return c; if (!connected()) return await cacheGet('d' + cid).catch(() => null);
  try { const r = (await cv('issue/4000-' + cid, { field_list: 'id,name,deck,description,character_credits,team_credits,person_credits,story_arc_credits,cover_date,store_date' })).results, d = { name: r.name || '', about: text(r.deck || r.description, 420), full: 1, chars: (r.character_credits || []).slice(0, 250).map(x => x.name), teams: (r.team_credits || []).slice(0, 40).map(x => x.name), by: (r.person_credits || []).filter(p => /writer|artist|penc|cover|ink/i.test(p.role)).slice(0, 8).map(p => [p.name, p.role]), arcs: (r.story_arc_credits || []).slice(0, 3).map(a => a.name) }; await cachePut('e' + cid, d).catch(() => {}); return d; } catch { return null; }
}
