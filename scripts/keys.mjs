// Builds data/keys.json: which issues are the first appearance of a well-known character, team or object. Comic Vine knows this per character.
// usage: COMICVINE_KEY=... node scripts/keys.mjs
import { writeFile } from 'node:fs/promises';
const KEY = process.env.COMICVINE_KEY, API = 'https://comicvine.gamespot.com/api/', wait = ms => new Promise(r => setTimeout(r, ms));
async function cv(path, q) {
  const u = API + path + '/?' + new URLSearchParams({ api_key: KEY, format: 'json', ...q });
  for (let n = 0; n < 4; n++) {
    try { const r = await fetch(u, { headers: { 'User-Agent': 'Longbox personal comic app' }, signal: AbortSignal.timeout(90000) }); if (r.ok) { const j = await r.json(); if (j.status_code === 1) return j; console.log(path, j.status_code, j.error); if (j.status_code === 107) await wait(6e5); } else { console.log(path, r.status); if (r.status === 420 || r.status === 429) await wait(6e5); } } catch (e) { console.log(path, e.message); }
    await wait(5000 * (n + 1));
  } throw Error('no answer from ' + path);
}
const found = [];
for (const [path, pages, least] of [['characters', 60, 40], ['teams', 14, 60], ['objects', 4, 120]]) {
  let kept = 0; for (let p = 0; p < pages; p++) {
    const j = await cv(path, { sort: 'count_of_issue_appearances:desc', limit: 100, offset: p * 100, field_list: 'id,name,count_of_issue_appearances,first_appeared_in_issue,publisher' }).catch(e => (console.log(e.message), null)); if (!j) break;
    if (!p) console.log(path, j.number_of_total_results, JSON.stringify(j.results.slice(0, 3)));
    for (const c of j.results) if (c.first_appeared_in_issue?.id && (c.count_of_issue_appearances || 0) >= least) { found.push([c.first_appeared_in_issue.id, c.name, c.count_of_issue_appearances, path]); kept++; }
    if ((j.results.at(-1)?.count_of_issue_appearances || 0) < least && p > 3) break; await wait(1500);
  } console.log(path, 'kept', kept);
}
const by = new Map(); for (const [id, name, n] of found.sort((a, b) => b[2] - a[2])) by.set(id, [...(by.get(id) || []), [name, n]]);
const ids = [...by.keys()], rows = [];
for (let i = 0; i < ids.length; i += 100) {
  const j = await cv('issues', { filter: 'id:' + ids.slice(i, i + 100).join('|'), limit: 100, field_list: 'id,issue_number,cover_date,volume' }).catch(() => null);
  for (const x of j?.results || []) if (x.volume) rows.push([x.id, x.volume.name, String(x.issue_number || ''), +(x.cover_date || '').slice(0, 4) || 0, by.get(x.id).slice(0, 4).map(c => c[0]), by.get(x.id)[0][1]]);
  await wait(1500);
}
rows.sort((a, b) => b[5] - a[5]); console.log(rows.length, 'key issues'); for (const r of rows.slice(0, 40)) console.log(JSON.stringify(r));
for (const t of ['Guy Gardner', 'Hawk', 'Punisher', 'Venom', 'Toxin', "B'wana Beast"]) console.log(t, JSON.stringify(rows.filter(r => r[4].includes(t))));
if (rows.length > 500) await writeFile('data/keys.json', JSON.stringify({ updated: new Date().toISOString(), rows })); else process.exit(1);
