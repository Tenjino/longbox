// Joins the two series lists, Comic Vine (has covers) and Grand Comics Database (has nearly everything), into one file for the phone.
// Runs just before publishing. usage: node scripts/library.mjs <site folder>
import { readFile, writeFile, rm } from 'node:fs/promises';
const out = process.argv[2] || '.', J = async f => JSON.parse(await readFile(f, 'utf8'));
const PUB = p => /marvel|timely|^atlas|^epic|^icon$|^max$/i.test(p || '') ? 'Marvel' : /^dc|vertigo|national|wildstorm|milestone|all-american/i.test(p || '') ? 'DC' : (p || 'Other').replace(/ (Comics|Publishing|Publications|Entertainment|Studios|Productions|Press)$/, '');
const key = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9\u05d0-\u05ea]+/g, '').replace(/^the(?=.{3})/, '');
const cv = await J('data/index.json'), cat = (await J('data/catalog.json')).series, gcd = await J('data/gcd/series.json').catch(() => ({ pubs: [], rows: [] }));
const pubs = [], pub = p => { const n = pubs.indexOf(p); return n < 0 ? pubs.push(p) - 1 : n; };
const rows = cv.rows.map(r => [r[0], r[1], r[2], r[3], pub(PUB(cv.pubs[r[4]])), r[5] || '', 0, 0, 0]), have = new Set(rows.map(r => r[0]));
for (const s of cat) if (s.vol && !have.has(s.vol) && have.add(s.vol)) rows.push([s.vol, s.name, s.year, s.count || 0, pub(PUB(s.pub)), '', 0, 0, 0]);
// Series from smaller publishers, found while collecting covers
for (const [id, v] of Object.entries((await J('covers/state.json').catch(() => ({}))).vols || {})) if (v && v[2] && !have.has(+id)) { have.add(+id); rows.push([+id, v[0], v[1], v[2], pub(PUB(v[3])), '', 0, 0, 0]); }
const by = new Map(); for (const g of gcd.rows) { const k = key(g[1]); if (k) by.set(k, [...(by.get(k) || []), g]); }
const taken = new Set();
// Long runs choose first, so a one-shot reprint never takes the place of the main series
for (const r of [...rows].sort((a, b) => b[3] - a[3])) {
  let best = null, top = 0;
  for (const g of by.get(key(r[1])) || []) {
    if (taken.has(g[0])) continue; const dy = g[2] ? Math.abs(g[2] - r[2]) : r[2] > 2025 ? 0 : 9, same = PUB(gcd.pubs[g[4]]) === pubs[r[4]]; if (dy > 1 || (!same && dy)) continue;
    const v = 10 - dy * 3 + (same ? 6 : 0) + 6 * Math.min(g[3], r[3]) / Math.max(g[3], r[3], 1); if (v > top) { top = v; best = g; }
  }
  if (best && top > 9) { taken.add(best[0]); r[6] = best[0]; r[7] = best[5]; r[8] = best[6]; r[3] = Math.max(r[3], best[3]); }
}
const joined = taken.size;
for (const g of gcd.rows) if (!taken.has(g[0])) rows.push([0, g[1], g[2], g[3], pub(PUB(gcd.pubs[g[4]])), '', g[0], g[5], g[6]]);
await writeFile(out + '/data/library.json', JSON.stringify({ base: cv.base, pubs, rows }));
if (out !== '.') { await rm(out + '/data/index.json', { force: true }); await rm(out + '/data/gcd/series.json', { force: true }); }
console.log(rows.length, 'series,', rows.reduce((t, r) => t + r[3], 0), 'issues,', joined, 'in both lists');
