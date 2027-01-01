// Collects covers for the live camera: every series the app knows by name but has no issues for, and the variant covers of all series.
// Runs on GitHub, free. Slow on purpose: Comic Vine allows 200 requests an hour, and part of that is kept for the phone and the daily update.
// usage: node scripts/covers.mjs <folder of the "covers" branch> <minutes>
// Writes more/N.json {series id: {n, y, p, i: [[issue id, number, title, date, cover]]}}, var/N.json {issue id: [cover, ...]} and state.json
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execSync } from 'node:child_process';
const [, , out = 'covers', minutes = '330'] = process.argv, KEY = process.env.COMICVINE_KEY, end = Date.now() + minutes * 6e4, GAP = { issues: 22500, other: 20000 };
const read = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return d; } }, wait = ms => new Promise(r => setTimeout(r, ms));
const BASE = 'https://comicvine.gamespot.com/a/uploads/', cut = u => (u || '').startsWith(BASE) ? u.slice(BASE.length).replace(/^\w+\//, '') : '';
const pic = i => { const u = i?.medium_url || i?.small_url || i?.original_url || ''; return /default|blank|no_image/i.test(u) ? '' : cut(u); };
const EXTRA = `Bongo|Antarctic Press|AWA Studios|Ahoy Comics|Bad Idea|Caliber|Top Shelf|Drawn & Quarterly|Cinebook|NBM|Lion Forge|Magnetic Press|American Mythology|Moonstone|Alterna|Albatross Funnybooks|Keenspot|Behemoth|Sumerian|Opus|Massive|Whatnot|Red 5|Arcana|Digital Webbing|Radical|Event Comics|London Night|Lightning Comics|Verotik|Crusade|Blackthorne|Renegade Press|Aardvark-Vanaheim|WaRP Graphics|Eternity|Innovation|Personality|Revolutionary|FantaCo|Last Gasp|Rip Off Press|Gladstone|Disney|Gemstone|Western Publishing|Whitman|Gilberton|American Comics Group|Ace Magazines|Avon|Nedor|Standard Comics|Better Publications|Fox|Fiction House|Lev Gleason|MLJ|Hillman|Prize|St. John|Ziff-Davis|Toby|Star Publications|Novelty Press|Holyoke|Eastern Color|Street & Smith|Columbia Comics|Centaur|Ajax|Youthful|Superior|Story Comics|Key Publications|Skywald|Tower|King Comics|Magazine Enterprises|Spark Publications|Simon & Schuster|Papercutz|Graphix|Scholastic|D.C. Thomson|IPC|Ape Entertainment|Udon|Seven Seas|Vertical|Square Enix|Del Rey|CMX|Penny-Farthing|Image Comics|Bliss on Tap|Heavy Metal|Clover Press|Source Point Press|Storm King|Vault|Band of Bards|Dead Sky|Second Sight|Blood Moon|Floating World|Silver Sprocket|A Wave Blue World|Black Caravan|T Pub|It's Alive|Archaia|Amaze Ink|Cosmic|Mirage Studios|Tundra|Palliard|Majestic|Parody Press|Entity|Hero Comics|Triumphant|Ultimate Sports|Sirius|Harris|Chanting Monks|Apple Comics|Fantagor|Kitchen Sink|Millennium|Northstar|Rebel Studios|Trident|Quality Periodicals|Fleetway Quality|Deluxe|Lodestone|Solson|Spectrum|Vortex|Wonder Color|Elite Comics|Adventure Publications|Aircel|Malibu Graphics`.split('|');
await mkdir(out + '/more', { recursive: true }); await mkdir(out + '/var', { recursive: true });
const st = await read(out + '/state.json', { done: {}, names: {}, vols: {}, fail: {}, req: 0 }), idx = await read('data/index.json', { rows: [], pubs: [] }), cat = await read('data/catalog.json', { series: [] });
// A short logbook in state.json, so it can be read while this runs
const note = t => { console.log(t); (st.log ||= []).push(new Date().toISOString().slice(5, 16) + ' ' + t); st.log = st.log.slice(-80); };
const last = {}; let saving = Promise.resolve();
async function cv(path, q) {
  const k = path.split('/')[0], gap = k === 'issues' ? GAP.issues : GAP.other, w = (last[k] || 0) + gap - Date.now(); if (w > 0) await wait(w); last[k] = Date.now(); st.req++;
  for (let a = 0; ; a++) {
    const r = await fetch(`https://comicvine.gamespot.com/api/${path}/?${new URLSearchParams({ api_key: KEY, format: 'json', ...q })}`, { headers: { 'User-Agent': 'Longbox personal collection app' }, signal: AbortSignal.timeout(90000) });
    if (r.status === 420 || r.status === 429) { note(`${k}: refused ${r.status} ${(await r.text()).replace(/\s+/g, ' ').slice(0, 120)}`); if (a > 11 || Date.now() + 6.5e5 > end) throw Error('limit'); await save(); await wait(6e5); continue; }
    if (!r.ok) throw Error('answer ' + r.status); const j = await r.json(); if (j.status_code === 107) { note(`${k}: refused 107 ${j.error}`); if (a > 11 || Date.now() + 6.5e5 > end) throw Error('limit'); await save(); await wait(6e5); continue; } if (j.status_code !== 1) throw Error(j.error); return j;
  }
}
const more = {}, vary = {}, dirty = new Set();
const shard = async (kind, n) => { const box = kind === 'more' ? more : vary, f = `${kind}/${n}.json`; dirty.add(f); return box[n] ||= await read(`${out}/${f}`, {}); };
async function save(final) {
  for (const f of dirty) { const [k, n] = f.split(/[/.]/); await writeFile(`${out}/${f}`, JSON.stringify((k === 'more' ? more : vary)[n])); } dirty.clear(); st.at = new Date().toISOString(); await writeFile(out + '/state.json', JSON.stringify(st));
  try { execSync('git add -A && git commit -q --amend --allow-empty -m "Covers for the live camera" && git push -q -f origin HEAD:covers', { cwd: out, stdio: 'inherit' }); } catch (e) { console.log('Saving failed, next time again'); if (final) throw e; }
}
// 1. More publishers: which series do they have? This runs beside the collecting, because Comic Vine counts each kind of question separately.
async function publishers() {
if (!st.extra) {
  for (const h of EXTRA) { if (st.names[h]) continue; try {
    const l = (await cv('publishers', { filter: 'name:' + h, limit: 100, field_list: 'id,name' })).results, w = h.toLowerCase(), hit = l.filter(x => { const n = x.name.toLowerCase(); return n === w || n.replace(/[ ,]*(comics|publications|publishing|press|studios|entertainment|group|graphics|inc\.?|llc|magazines|books)+$/g, '').trim() === w.replace(/ (comics|publications|publishing|press|studios|entertainment|graphics|magazines)$/, ''); }).slice(0, 3), ids = [];
    for (const x of hit) for (const v of (await cv('publisher/4010-' + x.id, { field_list: 'id,volumes' })).results.volumes || []) ids.push(v.id);
    st.names[h] = hit.map(x => x.name).join(', ') || '-'; for (const i of ids) st.vols[i] ||= 0; console.log(h, '=', st.names[h], ids.length);
  } catch (e) { console.log('Publisher skipped:', h, e.message); } }
  const known = new Set(idx.rows.map(r => r[0])); for (const i of Object.keys(st.vols)) if (known.has(+i)) delete st.vols[i];
  const todo = Object.keys(st.vols).filter(i => !st.vols[i]);
  for (let k = 0; k < todo.length; k += 100) try { for (const v of (await cv('volumes', { filter: 'id:' + todo.slice(k, k + 100).join('|'), limit: 100, field_list: 'id,name,start_year,publisher,count_of_issues' })).results) st.vols[v.id] = [v.name.trim(), +v.start_year || 0, v.count_of_issues || 0, v.publisher?.name || '']; } catch (e) { console.log('Series info skipped:', e.message); }
  st.extra = 1; console.log('Extra series:', Object.keys(st.vols).length); await save();
}
// Publishers that go by a slightly longer name
if (!st.extra2) {
  const fresh = []; for (const h of EXTRA) if (st.names[h] === '-') try {
    const w = h.toLowerCase().replace(/ (comics|publications|publishing|press)$/, ''), hit = (await cv('publishers', { filter: 'name:' + w, limit: 100, field_list: 'id,name' })).results.filter(x => new RegExp('^' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(x.name)).slice(0, 3);
    for (const x of hit) for (const v of (await cv('publisher/4010-' + x.id, { field_list: 'id,volumes' })).results.volumes || []) if (!st.vols[v.id]) fresh.push(v.id); st.names[h] = hit.map(x => x.name).join(', ') || '--'; console.log(h, '=', st.names[h]);
  } catch (e) { console.log('Publisher skipped:', h, e.message); }
  const known = new Set(idx.rows.map(r => r[0])), todo = [...new Set(fresh)].filter(i => !known.has(i));
  for (let k = 0; k < todo.length; k += 100) try { for (const v of (await cv('volumes', { filter: 'id:' + todo.slice(k, k + 100).join('|'), limit: 100, field_list: 'id,name,start_year,publisher,count_of_issues' })).results) st.vols[v.id] = [v.name.trim(), +v.start_year || 0, v.count_of_issues || 0, v.publisher?.name || '']; } catch (e) { console.log('Series info skipped:', e.message); }
  st.extra2 = 1; console.log('Extra series now:', Object.keys(st.vols).length); await save();
}
}
// 2. The queue: famous and modern series first
const HERO = /spider|x-men|batman|superman|avengers|wolverine|venom|hulk|iron man|captain america|thor|deadpool|daredevil|punisher|flash|green lantern|wonder woman|justice league|titans|harley|joker|spawn|robin|nightwing|catwoman|fantastic four|ghost rider|star wars|turtles|walking dead|invincible|absolute|ultimate|moon knight|black panther|supergirl|aquaman|sandman|hellboy|transformers|joe|guardians|marvel|detective|action comics|carnage|gwen|miles|noir/i;
const have = new Set(cat.series.filter(s => s.vol).map(s => s.vol)), MAIN = /^(marvel|dc|image)$/i;
st.told = st.extra2 ? 1 : 0;
const all = [...idx.rows.map(r => [r[0], r[1], r[2], r[3], idx.pubs[r[4]]]), ...Object.entries(st.vols).filter(([, v]) => v).map(([i, v]) => [+i, ...v])].filter(r => r[3] && r[3] <= 3000);
const score = r => (have.has(r[0]) ? 0 : 90) /* comics the camera does not know at all come before extra covers of known ones */ + (HERO.test(r[1]) ? 60 : 0) + (MAIN.test(r[4]) ? 40 : 0) + (r[2] >= 2010 ? 45 : r[2] >= 1985 ? 20 : r[2] >= 1938 ? 15 : 0) + Math.min(30, r[3] / 4);
st.seen ||= {}; // how many issues a series had when it was collected: when it grows, it is collected again
const todo = all.filter(r => !(r[0] in st.done) || st.done[r[0]] >= 0 && r[3] > (st.seen[r[0]] ?? r[3])).sort((a, b) => score(b) - score(a)); let left = todo.reduce((t, r) => t + r[3], 0), saved = Date.now(), n = 0, vs = 0;
console.log('Series to do:', todo.length, 'of', all.length, 'with', left, 'issues');
async function take(part) {
  const got = new Map(part.map(r => [r[0], []])); let o = 0;
  try { for (; ; o += 100) { const j = await cv('issues', { filter: 'volume:' + part.map(r => r[0]).join('|'), sort: 'id:asc', limit: 100, offset: o, field_list: 'id,issue_number,name,cover_date,image,associated_images,volume' }); for (const i of j.results) got.get(i.volume?.id)?.push(i); if (!j.results.length || o + 100 >= j.number_of_total_results) break; } }
  catch (e) { if (e.message === 'limit') throw e; note(`trouble with ${part.length} series: ${e.message}`); if (part.length > 1) { const m = part.length >> 1; await take(part.slice(0, m)); await take(part.slice(m)); } else { const id = part[0][0]; st.fail[id] = (st.fail[id] || 0) + 1; if (st.fail[id] > 2) st.done[id] = -1; } return; }
  for (const r of part) {
    const l = got.get(r[0]); st.done[r[0]] = l.length; st.seen[r[0]] = r[3]; n += l.length; if (!l.length) continue;
    if (!have.has(r[0])) (await shard('more', r[0] % 512))[r[0]] = { n: r[1], y: r[2], p: r[4], i: l.map(i => [i.id, String(i.issue_number ?? ''), i.name || '', i.cover_date || '', pic(i.image)]).sort((a, b) => parseFloat(a[1]) - parseFloat(b[1]) || a[3].localeCompare(b[3])) };
    for (const i of l) { const main = pic(i.image).split('/').pop(), v = [...new Set((i.associated_images || []).map(a => cut(a.original_url)).filter(u => u && !/back|interior|page|sketch-?book|promo/i.test(u.split('/').pop()) && u.split('/').pop() !== main))].slice(0, 30); if (v.length) { (await shard('var', i.id % 1024))[i.id] = v; vs += v.length; } }
  }
}
try {
  while (todo.length && Date.now() < end) {
    const part = []; let sum = 0; while (todo.length && part.length < 60 && (!part.length || sum + todo[0][3] <= 600)) { sum += todo[0][3]; part.push(todo.shift()); }
    await take(part); left -= sum;
    if (Date.now() - saved > 12 * 6e4) { note(`${st.req} questions so far, ${n} issues and ${vs} variants this time, ${left} left`); await save(); saved = Date.now(); }
  }
} catch (e) { console.log('Stopped:', e.message); }
if (!todo.length) await publishers().catch(e => note('Publishers stopped: ' + e.message)); st.left = left; await save(true); console.log('Done for now:', n, 'issues,', vs, 'variants. Left:', todo.length, 'series,', left, 'issues'); await writeFile('left.txt', String(todo.length + (st.extra2 ? 0 : 1) + (st.told ? 0 : 1))); process.exit(0);
