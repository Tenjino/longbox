// Builds data/keys.json: which issues are the first appearance of a well-known character, team or object. Comic Vine knows this per character.
// usage: COMICVINE_KEY=... node scripts/keys.mjs
import { readFile, writeFile } from 'node:fs/promises';
const KEY = process.env.COMICVINE_KEY, API = 'https://comicvine.gamespot.com/api/', wait = ms => new Promise(r => setTimeout(r, ms));
async function cv(path, q, patient = 1) {
  const u = API + path + '/?' + new URLSearchParams({ api_key: KEY, format: 'json', ...q });
  for (let n = 0; n < 4; n++) {
    try { const r = await fetch(u, { headers: { 'User-Agent': 'Longbox personal comic app' }, signal: AbortSignal.timeout(90000) }); if (r.ok) { const j = await r.json(); if (j.status_code === 1) return j; console.log(path, j.status_code, j.error); if (j.status_code === 107) { if (!patient) break; await wait(6e5); } } else { console.log(path, r.status); if (r.status === 420 || r.status === 429) { if (!patient) break; await wait(6e5); } } } catch (e) { console.log(path, e.message); }
    await wait(5000 * (n + 1));
  } throw Error('no answer from ' + path);
}
// Comic Vine sometimes names a fan magazine or a foreign reprint. These well-known first appearances are set by hand.
const SURE = [['The Amazing Spider-Man', '129', 1974, 'Punisher'], ['The Amazing Spider-Man', '300', 1988, 'Venom'], ['The Amazing Spider-Man', '361', 1992, 'Carnage'], ['The New Mutants', '98', 1991, 'Deadpool'], ['The New Mutants', '87', 1990, 'Cable'], ['The Incredible Hulk', '181', 1974, 'Wolverine'], ['The Batman Adventures', '12', 1993, 'Harley Quinn'], ['Iron Man', '55', 1973, 'Thanos'], ['The Savage She-Hulk', '1', 1980, 'She-Hulk'], ['The X-Men', '130', 1980, 'Dazzler'], ['Flash Comics', '86', 1947, 'Black Canary'], ['Marvel Comics', '1', 1939, 'Namor'], ['Ultimate Fallout', '4', 2011, 'Miles Morales'], ['Edge of Spider-Verse', '2', 2014, 'Spider-Gwen'], ['Marvel Spotlight', '5', 1972, 'Ghost Rider'], ['Showcase', '66', 1967, "B'wana Beast"], ['Showcase', '75', 1968, 'Hawk']];
const FAKE = /comic reader|comics journal|foom|previews|handbook|who's who|amazing heroes|marvel age|wizard|motion picture funnies|catalog|sketchbook/i, sure = new Set(SURE.map(x => x[3]));
const found = [], heat = new Map(); // heat: every first appearance, also of lesser-known characters -> how many comics that character is in. The app uses it for its rough prices.
for (const [path, pages, least] of [['characters', 185, 150]]) {
  let kept = 0; for (let p = 0; p < pages; p++) {
    const j = await cv(path, { sort: 'id:asc', limit: 100, offset: p * 100, field_list: 'id,name,count_of_issue_appearances,count_of_isssue_appearances,first_appeared_in_issue,publisher' }).catch(e => (console.log(e.message), null)); if (!j) break;
    if (!p) console.log(path, j.number_of_total_results, JSON.stringify(j.results.slice(0, 3)));
    for (const c of j.results) { const n = c.count_of_issue_appearances || c.count_of_isssue_appearances || 0; if (c.first_appeared_in_issue?.id && n >= 12) heat.set(c.first_appeared_in_issue.id, Math.max(n, heat.get(c.first_appeared_in_issue.id) || 0)); if (c.first_appeared_in_issue?.id && n >= least && !sure.has(c.name)) { found.push([c.first_appeared_in_issue.id, c.name.replace(/ \(.*\)$/, ''), n, path]); kept++; } }
    if (p % 30 === 29) console.log(path, p + 1, 'pages, last id', j.results.at(-1)?.id, 'kept', kept); if (j.results.length < 100) break; await wait(1500);
  } console.log(path, 'kept', kept);
}
const by = new Map(); for (const [id, name, n] of found.sort((a, b) => b[2] - a[2])) by.set(id, [...(by.get(id) || []), [name, n]]);
// Issues that are already in the list don't have to be looked up again, because the collector of covers needs those questions
const rows = [], old = new Map((await readFile('data/keys.json', 'utf8').then(t => JSON.parse(t).rows).catch(() => [])).filter(r => r[0]).map(r => [r[0], r])), line = (id, name, num, year) => rows.push([id, name, num, year, by.get(id).slice(0, 4).map(c => c[0]), by.get(id)[0][1]]);
for (const [id, r] of old) if (by.has(id)) line(id, r[1], r[2], r[3]);
const ids = [...by.keys()].filter(id => !old.has(id)); console.log(rows.length, 'known,', ids.length, 'to look up');
for (let i = 0; i < ids.length; i += 100) {
  const j = await cv('issues', { filter: 'id:' + ids.slice(i, i + 100).join('|'), limit: 100, field_list: 'id,issue_number,cover_date,volume' }, 0).catch(() => null);
  for (const x of j?.results || []) if (x.volume && !FAKE.test(x.volume.name)) line(x.id, x.volume.name, String(x.issue_number || ''), +(x.cover_date || '').slice(0, 4) || 0);
  await wait(1500);
}
for (const [name, num, year, who] of SURE) { const had = rows.find(x => x[1] === name && x[2] === num && Math.abs(x[3] - year) < 2); if (had) had[4] = [who, ...had[4].filter(w => w !== who)].slice(0, 5); else rows.push([0, name, num, year, [who], 9999]); }
rows.sort((a, b) => b[5] - a[5]); console.log(rows.length, 'key issues'); for (const r of rows.slice(0, 40)) console.log(JSON.stringify(r));
for (const t of ['Guy Gardner', 'Hawk', 'Punisher', 'Venom', 'Toxin', "B'wana Beast"]) console.log(t, JSON.stringify(rows.filter(r => r[4].includes(t))));
{ let last = 0; const i = [], n = []; for (const [id, k] of [...heat].sort((a, b) => a[0] - b[0])) { i.push(id - last); last = id; n.push(k); } console.log(i.length, 'first appearances for the rough prices'); if (i.length > 3000) await writeFile('data/heat.json', JSON.stringify({ i, n })); } // i: the ids, each as the step from the one before
if (rows.length > 300) await writeFile('data/keys.json', JSON.stringify({ updated: new Date().toISOString(), rows })); else process.exit(1);
