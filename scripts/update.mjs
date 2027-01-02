// Runs on GitHub, free, on a schedule. Uses no AI and no Claude credits.
// Writes: data/news.json, data/new.json, data/catalog.json, data/series/*.json, data/vault-covers.json
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { VAULT, SERIES, slug } from '../js/data.js';
const KEY = process.env.COMICVINE_KEY || '', UA = 'Longbox personal collection app';
const PER = +(process.env.REQUESTS || 30), used = {}; // Comic Vine allows 200 an hour for each kind of request; the rest is for scripts/covers.mjs and the phone
const read = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return d; } };
const write = (f, j) => writeFile(f, JSON.stringify(j));
const wait = ms => new Promise(r => setTimeout(r, ms)), now = new Date().toISOString();
await mkdir('data/series', { recursive: true });

// Runs that start close together share one hourly allowance, so live search on the phone keeps working
const book = await read('data/usage.json', []), recent = kind => book.filter(b => Date.now() - b.at < 62 * 6e4).reduce((t, b) => t + (b.used[kind] || 0), 0);
const left = kind => (kind === 'volumes' ? 180 : PER) - // the phone never asks for lists of series, so that one can run fuller
  (used[kind] || 0) - recent(kind);
async function cv(path, q) {
  const kind = path.split('/')[0]; if (left(kind) <= 0) throw Error('budget'); used[kind] = (used[kind] || 0) + 1; await wait(1800);
  const r = await fetch(`https://comicvine.gamespot.com/api/${path}/?${new URLSearchParams({ api_key: KEY, format: 'json', ...q })}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw Error(`Comic Vine answered ${r.status}`); const j = await r.json(); if (j.status_code !== 1) throw Error('Comic Vine: ' + j.error); return j;
}
const span = l => { const n = l.map(i => parseInt(i[1])).filter(Number.isFinite); return n.length ? { low: Math.min(...n), top: Math.max(...n) } : {}; };
const stop = e => /budget| 4\d\d|Key|limit/i.test(e.message);
// Comic Vine sometimes chokes on one big question. Then it is split in half, and a part that still fails waits for the next run.
let bad = 0;
async function split(list, ask, min = 5) {
  try { const x = await ask(list); bad = 0; return x; } catch (e) {
    if (stop(e) || ++bad > 8) throw e; console.log('Slow answer for', list.length, 'series:', e.message);
    if (list.length <= min) return null; const m = list.length >> 1; await wait(3000); await split(list.slice(0, m), ask, min); await split(list.slice(m), ask, min);
  }
}
const PUB = n => /marvel|timely|^atlas|^epic|^icon$|^max$/i.test(n || '') ? 'Marvel' : /^dc|vertigo|national|wildstorm|milestone|all-american/i.test(n || '') ? 'DC' : (n || 'Other').replace(/ (Comics|Publishing|Entertainment|Studios|Productions|Press)$/, '');
const plain = h => un((h || '').replace(/<(figure|table|h\d)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const brief = (h, n = 420) => { const s = plain(h); if (s.length <= n) return s; const c = s.slice(0, n), e = c.lastIndexOf('. '); return e > 120 ? c.slice(0, e + 1) : c.replace(/\s\S*$/, '') + '...'; };
const BASE = 'https://comicvine.gamespot.com/a/uploads/', cut = u => u.startsWith(BASE) ? u.slice(BASE.length) : '';
const issueRow = i => [i.id, String(i.issue_number), i.name || '', i.cover_date || '', cut(pic(i.image))];
const order = (a, b) => parseFloat(a[1]) - parseFloat(b[1]) || a[3].localeCompare(b[3]);
const norm = t => t.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, '');
const pic = i => { const u = i?.medium_url || i?.small_url || i?.original_url || ''; return /default|blank|no_image/i.test(u) ? '' : u; };
const iso = d => d.toISOString().slice(0, 10);

/* news */
const un = t => t.replace(/&amp;(?=#?\w+;)/g, '&').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
const MARVEL = /marvel|spider-?man|x-men|avengers|wolverine|venom|hulk|deadpool|fantastic four|daredevil|punisher|captain america|iron man|\bthor\b|moon knight/i, DC = /\bdc\b|batman|superman|wonder woman|justice league|harley quinn|green lantern|\bflash\b|absolute|nightwing|supergirl|gotham/i;
// comics = about comic books, screen = films, series and events. Rumours and fan talk are left out of the second one, and games and toys out of both.
function kindOf(title, cats, from) {
  const t = title + ' ' + cats; if (/video games|gaming|\bgames?\b|toys|collectibles|podcast|action figure|cosplay guide/i.test(cats)) return '';
  const screen = from === 'screen' || /television|\bmovies?\b|\bfilms?\b|\btv\b|streaming|trailer/i.test(cats) || /trailer|season \d|disney\+|disney plus|hbo|box office|comic.?con\b|wondercon|\bd23\b|dcu\b|\bmcu\b/i.test(title);
  return !screen ? 'comics' : /rumou?r|reportedly|leak|fan.?(art|theor|cast)|theory|ranked|\d+ (best|worst|things|reasons)|explained|nsfw/i.test(title) ? '' : 'screen';
}
export function parseFeed(xml, source, from) {
  return [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/g)].map(([, b]) => {
    const tag = t => un((new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`).exec(b) || [])[1] || ''), cats = [...b.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map(m => un(m[1])).join(' '), title = tag('title').replace(/<[^>]+>/g, ''), all = title + ' ' + cats, d = new Date(tag('pubDate'));
    const kind = kindOf(title, cats, from); if (!kind) return null; const m = MARVEL.test(all), c = DC.test(all); if (!m && !c || isNaN(d)) return null;
    return { title, link: tag('link'), date: d.toISOString().slice(0, 19) + 'Z', source, img: (/<(?:media:content|media:thumbnail|enclosure)[^>]*url="([^"]+)"/.exec(b) || /<img[^>]+src="([^"]+)"/.exec(un(b)) || [])[1]?.replace(/&amp;/g, '&') || '', pub: m && c ? 'both' : m ? 'Marvel' : 'DC', review: kind === 'comics' && /\breviews?\b|round-up/i.test(all), kind };
  }).filter(n => n && /^https:/.test(n.link));
}
async function news() {
  const old = await read('data/news.json', { items: [] }), got = [];
  for (const [n, u, from] of [['AIPT', 'https://aiptcomics.com/feed/'], ['Bleeding Cool', 'https://bleedingcool.com/comics/feed/'], ['The Beat', 'https://www.comicsbeat.com/feed/'], ['SuperHeroHype', 'https://www.superherohype.com/feed', 'screen'], ['Bleeding Cool', 'https://bleedingcool.com/tv/feed/', 'screen'], ['Bleeding Cool', 'https://bleedingcool.com/movies/feed/', 'screen']]) try { const r = await fetch(u, { headers: { 'User-Agent': UA } }); if (!r.ok) throw Error(r.status); const l = parseFeed(await r.text(), n, from); console.log('News from', u, l.length); got.push(...l); } catch (e) { console.log('News skipped:', n, e.message); }
  if (!got.length) return; const seen = new Set(); await write('data/news.json', { updated: now, items: [...got, ...old.items].map(n => /\bpreview\b/i.test(n.title) && !/\breviews?\b/i.test(n.title) ? { ...n, review: false } : n).filter(n => !seen.has(n.link) && seen.add(n.link)).sort((a, b) => b.date.localeCompare(a.date)).filter((c => n => (c[n.kind || 'comics'] = (c[n.kind || 'comics'] || 0) + 1) <= 60)({})) }); console.log('News:', got.length);
}
// Release dates move a lot. Once a day the dates of the films in data/coming.json are compared with Wikidata, and changed when they moved.
async function coming() {
  const c = await read('data/coming.json', null), today = now.slice(0, 10); if (!c || c.checked === today) return; const l = c.items.filter(i => i.wiki && i.date >= today.slice(0, 7)); if (!l.length) return;
  const r = await fetch('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|sitelinks&sites=enwiki&sitefilter=enwiki&titles=' + encodeURIComponent(l.map(i => i.wiki).join('|')), { headers: { 'User-Agent': UA } }); if (!r.ok) throw Error(r.status);
  for (const e of Object.values((await r.json()).entities || {})) { const i = l.find(i => i.wiki === e.sitelinks?.enwiki?.title), d = (e.claims?.P577 || []).filter(x => x.rank !== 'deprecated').map(x => x.mainsnak?.datavalue?.value).filter(v => v?.precision === 11).map(v => v.time.slice(1, 11)).filter(d => d >= today).sort()[0]; if (i && d && Math.abs(new Date(d) - new Date(i.date)) > 8 * 864e5) { console.log('New date:', i.t, i.date, '->', d); i.date = d; i.src = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(i.wiki.replace(/ /g, '_')); } }
  c.checked = today; await write('data/coming.json', c);
}
async function detail(id) {
  const r = (await cv('issue/4000-' + id, { field_list: 'id,name,deck,description,character_credits,person_credits,story_arc_credits,cover_date,store_date' })).results;
  return { name: r.name || '', about: brief(r.deck || r.description), chars: (r.character_credits || []).slice(0, 14).map(c => c.name), by: (r.person_credits || []).filter(p => /writer|artist|penc|cover|ink/i.test(p.role)).slice(0, 8).map(p => [p.name, p.role]), arcs: (r.story_arc_credits || []).slice(0, 3).map(a => a.name) };
}
/* new issues from the last two weeks */
async function fresh() {
  const t = new Date(), from = new Date(t - 10 * 864e5), to = new Date(+t + 1 * 864e5), all = [];
  for (let o = 0; o < 300; o += 100) { const j = await cv('issues', { filter: `store_date:${iso(from)}|${iso(to)}`, sort: 'store_date:desc', limit: 100, offset: o, field_list: 'id,issue_number,name,store_date,image,volume,site_detail_url' }); all.push(...j.results); if (o + 100 >= j.number_of_total_results) break; }
  const ids = [...new Set(all.map(i => i.volume?.id).filter(Boolean))], pub = {};
  for (let k = 0; k < ids.length; k += 80) for (const v of (await cv('volumes', { filter: 'id:' + ids.slice(k, k + 80).join('|'), limit: 100, field_list: 'id,publisher' })).results) pub[v.id] = PUB(v.publisher?.name);
  const list = all.filter(i => ['Marvel', 'DC'].includes(pub[i.volume?.id])).map(i => ({ series: i.volume.name, num: String(i.issue_number), pub: pub[i.volume.id], img: pic(i.image), id: i.id, url: i.site_detail_url, date: i.store_date, chars: [] }));
  const before = new Map((await read('data/new.json', { issues: [] })).issues.map(i => [i.id, i]));
  for (const i of list) { const b = before.get(i.id); if (b?.by) { Object.assign(i, { name: b.name, about: b.about, chars: b.chars, by: b.by, arcs: b.arcs }); continue; } try { Object.assign(i, await detail(i.id)); } catch (e) { if (stop(e)) break; } }
  if (list.length) { const week = list.map(i => i.date).filter(d => d <= iso(t)).sort().at(-1) || list[0].date; await write('data/new.json', { updated: now, week, issues: list.filter(i => i.date === week || i.date > iso(new Date(+new Date(week) - 6 * 864e5))) }); console.log('New issues:', list.length); }
}
/* full issue lists, a few series per run, oldest first */
async function catalog() {
  const extra = (await readFile('data/my-series.txt', 'utf8').catch(() => '')).split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean).map(l => { const [name, year, pub = 'Marvel', chars = ''] = l.split('|').map(x => x.trim()); return { name, year: +year, pub, chars: chars.split(',').filter(Boolean) }; }).filter(s => s.name && s.year);
  const cat = await read('data/catalog.json', { series: [] }), by = new Map(cat.series.map(s => [s.slug, s])), covers = await read('data/vault-covers.json', {});
  for (const x of cat.series) if (!/^v\d+$/.test(x.slug)) x.core = 1; // series from the built-in list
  const want = [...extra, ...SERIES].map(s => ({ ...s, slug: slug(s.name, s.year) })).sort((a, b) => (by.get(a.slug)?.at || '').localeCompare(by.get(b.slug)?.at || ''));
  const save = async () => { await write('data/catalog.json', { updated: now, series: [...by.values()] }); await write('data/vault-covers.json', covers); };
  for (const s of want) {
    const have = by.get(s.slug); if (have && Date.now() - new Date(have.at) < (have.skip ? 1 : have.end >= new Date().getFullYear() - 1 ? 6 : 60) * 864e5) continue;
    try {
      let vol = have?.vol;
      if (!vol) { const found = []; for (const n of new Set([s.name, s.name.replace(/^The /, '')])) { const ok = () => found.some(v => norm(v.name) === norm(s.name) && Math.abs(v.start_year - s.year) <= 1 && PUB(v.publisher?.name) === PUB(s.pub)); for (let p = 0; p < 1500 && !ok(); p += 100) { const j = await cv('volumes', { filter: 'name:' + n, limit: 100, offset: p, field_list: 'id,name,start_year,publisher,count_of_issues' }); found.push(...j.results); if (p + 100 >= j.number_of_total_results) break; } if (ok()) break; }
        const c = found.filter(v => norm(v.name) === norm(s.name) && Math.abs(v.start_year - s.year) <= 1 && PUB(v.publisher?.name) === PUB(s.pub)).sort((a, b) => Math.abs(a.start_year - s.year) - Math.abs(b.start_year - s.year) || b.count_of_issues - a.count_of_issues); if (!c.length) { console.log('No match for', s.name, s.year); by.set(s.slug, { ...(have || {}), slug: s.slug, skip: 1, at: now }); continue; } vol = c[0].id; }
      const rows = []; for (let o = 0; ; o += 100) { const j = await cv('issues', { filter: 'volume:' + vol, sort: 'cover_date:asc', limit: 100, offset: o, field_list: 'id,issue_number,name,cover_date,image' }); rows.push(...j.results); if (!j.results.length || rows.length >= j.number_of_total_results) break; }
      const base = BASE, issues = rows.map(issueRow).sort(order);
      if (!issues.length) continue; const oldFile = await read(`data/series/${s.slug}.json`, {}); await write(`data/series/${s.slug}.json`, { name: s.name, year: s.year, vol, base, info: oldFile.info, issues });
      by.set(s.slug, { slug: s.slug, name: s.name, year: s.year, end: +(rows.at(-1).cover_date || '').slice(0, 4) || undefined, pub: s.pub, chars: s.chars, vol, count: issues.length, ...span(issues), img: issues[0][4] ? base + issues[0][4] : '', core: 1, info: have?.info, at: now });
      for (const v of VAULT.filter(v => norm(v.series) === norm(s.name))) { const h = issues.find(i => i[1] === v.num && Math.abs(+i[3].slice(0, 4) - v.year) <= 1); if (h?.[4]) covers[slug(v.series, v.year) + '-' + v.num] = base + h[4]; }
      console.log('Series:', s.name, s.year, issues.length); await save();
    } catch (e) { if (e.message === 'budget') { console.log('Request budget used. The next run continues.'); break; } console.log('Skipped', s.name, e.message); if (stop(e)) break; }
  }
  await save();
}

/* a searchable list of every series from the main publishers */
const HOUSES = ['Marvel', 'DC Comics', 'Image', 'Dark Horse Comics', 'IDW Publishing', 'Boom! Studios', 'Dynamite Entertainment', 'Valiant', 'Vertigo', 'WildStorm', 'Archie Comics', 'Oni Press', 'Titan Comics', 'Top Cow Productions', 'Mirage', 'AfterShock Comics', 'Icon', 'Epic', 'Marvel Knights', 'Max', 'Milestone', 'Timely', 'Skybound', 'Charlton', 'EC', 'Dell', 'Gold Key', 'Eclipse', 'First Comics', 'Malibu', 'Vault Comics', 'Mad Cave Studios', 'DSTLRY', 'Ghost Machine', 'Zenescope Entertainment', 'Avatar Press', 'Fawcett Publications', 'Quality Comics', 'Harvey', 'Warren', 'Comico', 'Now Comics', 'Topps', 'Chaos! Comics', 'CrossGen', 'Aspen MLT', 'Action Lab', 'Scout Comics', 'Black Mask', 'Ablaze', 'Humanoids', 'Fantagraphics', "Devil's Due", 'Rebellion', 'Fleetway', 'Viz', 'Kodansha', 'Yen Press', 'Tokyopop', 'Awesome', 'Defiant', 'Broadway', 'Continuity', 'Pacific Comics', 'Kitchen Sink', 'Slave Labor', 'Cartoon Books', 'Abstract Studio', 'Marvel UK', 'Atlas'];
async function index() {
  const st = await read('data/state.json', { houses: {} }), idx = await read('data/index.json', { pubs: [], base: BASE + 'scale_small/', rows: [] });
  const rows = new Map(idx.rows.map(r => [r[0], r])), save = async () => { await write('data/state.json', st); await write('data/index.json', { ...idx, updated: now, rows: [...rows.values()] }); };
  try {
    for (const h of HOUSES) {
      const s = st.houses[h] ||= {}, thin = s.at && !s.wide && (s.ids || []).length < 30; if (!thin && s.at && Date.now() - new Date(s.at) < 7 * 864e5) continue; if (left('publisher') <= 0) break;
      if (s.id === undefined) { const r = (await cv('publishers', { filter: 'name:' + h, limit: 100, field_list: 'id,name' })).results, want = h.toLowerCase(), hit = r.find(x => x.name.toLowerCase() === want) || r.find(x => x.name.toLowerCase().startsWith(want)); s.id = hit?.id || 0; if (!hit) console.log('No publisher called', h); }
      if (thin || (!s.id && !s.wide)) { // small or no match: the publisher may go by several similar names
        const want = h.toLowerCase().replace(/ (comics|publications|studios|entertainment)$/, ''), like = (await cv('publishers', { filter: 'name:' + want, limit: 100, field_list: 'id,name' })).results.filter(x => x.name.toLowerCase().startsWith(want)).slice(0, 5), ids = new Set(s.ids);
        for (const x of like) if (left('publisher') > 0) for (const v of (await cv('publisher/4010-' + x.id, { field_list: 'id,volumes' })).results.volumes || []) ids.add(v.id);
        s.ids = [...ids]; s.wide = 1; console.log('Publisher:', h, 'as', like.map(x => x.name).join(', ') || 'nobody', s.ids.length);
      } else if (s.id) { s.ids = ((await cv('publisher/4010-' + s.id, { field_list: 'id,volumes' })).results.volumes || []).map(v => v.id); console.log('Publisher:', h, s.ids.length); } s.at = now;
    }
    const y = new Date().getFullYear(), all = [...new Set(Object.values(st.houses).flatMap(h => h.ids || []))], dead = new Set(st.dead || []);
    const todo = [...all.filter(id => !rows.has(id) && !dead.has(id)), ...[...rows.values()].filter(r => r[2] >= y - 2 && Date.now() - (st.recent || 0) > 6 * 864e5).map(r => r[0])];
    if (todo.length && all.every(id => rows.has(id) || dead.has(id))) st.recent = Date.now();
    for (let k = 0; k < todo.length && left('volumes') > 10; k += 100) await split(todo.slice(k, k + 100), async part => {
      const r = (await cv('volumes', { filter: 'id:' + part.join('|'), limit: 100, field_list: 'id,name,start_year,publisher,count_of_issues,image' })).results, seen = new Set();
      for (const v of r) { seen.add(v.id); if (!v.count_of_issues) { dead.add(v.id); continue; } const p = PUB(v.publisher?.name); let n = idx.pubs.indexOf(p); if (n < 0) n = idx.pubs.push(p) - 1; rows.set(v.id, [v.id, v.name.trim(), +v.start_year || 0, v.count_of_issues, n, cut(pic(v.image)).replace(/^scale_\w+\//, '')]); }
      for (const id of part) if (!seen.has(id) && !rows.has(id)) dead.add(id);
    });
    st.dead = [...dead]; console.log('Series in the search list:', rows.size, 'of', all.length);
  } catch (e) { console.log('Search list paused:', e.message); }
  await save(); return { rows: [...rows.values()], pubs: idx.pubs };
}
/* full issue lists for the most collected series, many series in each request */
const HERO = /spider|x-men|batman|superman|avengers|wolverine|venom|hulk|iron man|captain america|thor|deadpool|daredevil|punisher|flash|green lantern|wonder woman|justice league|titans|harley|joker|spawn|robin|nightwing|catwoman|fantastic four|ghost rider|star wars|turtles|walking dead|invincible|absolute|ultimate|moon knight|black panther|supergirl|aquaman|sandman|hellboy|conan|transformers|joe|guardians|marvel|detective|action/i;
const score = r => (r[2] >= 2010 && r[3] >= 4 && HERO.test(r[1]) ? 90 : 0) + Math.min(r[3], 120) + (r[2] >= 2015 ? 30 : r[2] >= 1960 ? 15 : 0) + (HERO.test(r[1]) ? 45 : 0) - (r[3] < 3 ? 60 : 0);
const GOAL = +(process.env.SERIES_GOAL || 8000);
async function deep({ rows, pubs }) {
  const cat = await read('data/catalog.json', { series: [] }), have = new Map(cat.series.filter(s => s.vol).map(s => [s.vol, s])), y = new Date().getFullYear();
  const stale = r => { const h = have.get(r[0]); return !h || !h.core && (r[3] > h.count && Date.now() - new Date(h.at) > 864e5 || h.end >= y - 1 && Date.now() - new Date(h.at) > 10 * 864e5); };
  const want = rows.filter(r => r[3] <= 1500).sort((a, b) => score(b) - score(a)).slice(0, GOAL).filter(stale); let n = 0;
  try {
    while (want.length && left('issues') > 12) {
      const part = []; let sum = 0; while (want.length && part.length < 20 && (!part.length || sum + want[0][3] <= 400)) { sum += want[0][3]; part.push(want.shift()); }
      await split(part, async part => {
      const got = new Map(part.map(r => [r[0], []])); let done = false;
      for (let o = 0; left('issues') > 0; o += 100) { const j = await cv('issues', { filter: 'volume:' + part.map(r => r[0]).join('|'), sort: 'id:asc', limit: 100, offset: o, field_list: 'id,issue_number,name,cover_date,image,volume' }); for (const i of j.results) got.get(i.volume?.id)?.push(i); if (!j.results.length || o + 100 >= j.number_of_total_results) { done = true; break; } }
      if (!done) throw Error('budget');
      for (const r of part) { const issues = got.get(r[0]).map(issueRow).sort(order); if (!issues.length) continue; const slugv = 'v' + r[0], old = await read(`data/series/${slugv}.json`, {}), ends = issues.map(i => +i[3].slice(0, 4)).filter(Boolean);
        await write(`data/series/${slugv}.json`, { name: r[1], year: r[2], vol: r[0], base: BASE, info: old.info, issues });
        const h = have.get(r[0]); have.set(r[0], { slug: slugv, name: r[1], year: r[2], end: ends.length ? Math.max(...ends) : undefined, pub: pubs[r[4]], chars: h?.chars || [], vol: r[0], count: issues.length, ...span(issues), img: r[5] ? BASE + 'scale_small/' + r[5] : '', info: h?.info, at: now }); n++; }
      }, 1);
      await write('data/catalog.json', { updated: now, series: [...cat.series.filter(s => !s.vol), ...have.values()] }); // keep what is done if the run is cut off
    }
  } catch (e) { console.log('Issue lists paused:', e.message); }
  const core = cat.series.filter(s => !s.vol); await write('data/catalog.json', { updated: now, series: [...core, ...have.values()] }); console.log('Issue lists added:', n, 'still to do:', want.length);
}
/* the story of each series: what it is, who is in it, who made it */
async function about() {
  const cat = await read('data/catalog.json', { series: [] }); let n = 0;
  const todo = cat.series.filter(s => s.vol && s.count && !s.info).sort((a, b) => (b.core || 0) - (a.core || 0) || Math.min(b.count, 150) + (HERO.test(b.name) ? 60 : 0) - Math.min(a.count, 150) - (HERO.test(a.name) ? 60 : 0));
  try {
    for (const s of todo) {
      const r = (await cv('volume/4050-' + s.vol, { field_list: 'id,deck,description,characters,people' })).results, top = (l, k) => (l || []).sort((a, b) => b.count - a.count).slice(0, k).map(c => c.name), f = `data/series/${s.slug}.json`, d = await read(f, null); if (!d) continue;
      d.info = { about: brief(r.description || r.deck, 520), chars: top(r.characters, 12), people: top(r.people, 6) }; await write(f, d); if (!s.chars?.length) s.chars = d.info.chars.slice(0, 3); s.info = 1; n++;
    }
  } catch (e) { console.log('Series stories paused:', e.message); }
  await write('data/catalog.json', { ...cat, updated: now }); console.log('Series stories added:', n);
}
/* full details for the grails */
async function grails() {
  const g = await read('data/grails.json', {}), cat = await read('data/catalog.json', { series: [] });
  for (const v of VAULT) { const k = slug(v.series, v.year) + '-' + v.num; if (g[k]) continue; const s = cat.series.find(s => s.core && norm(s.name) === norm(v.series) && s.year <= v.year && (s.end || 9999) >= v.year), d = s && await read(`data/series/${s.slug}.json`, null), i = d?.issues.find(i => i[1] === v.num); if (!i) continue; try { g[k] = { cid: i[0], ...await detail(i[0]) }; } catch (e) { if (stop(e)) break; } }
  await write('data/grails.json', g); console.log('Grail details:', Object.keys(g).length);
}
await news();
await coming().catch(e => console.log('Dates not checked:', e.message));
// One full fetch an hour at most, however often this runs, so the phone always has requests left
const lately = book.some(b => Date.now() - b.at < 50 * 6e4);
if (KEY && lately) console.log('Comic Vine was read less than an hour ago, so only news was updated.');
else if (KEY) {
  try { await fresh(); } catch (e) { console.log('New issues skipped:', e.message); }
  await catalog(); await grails(); await deep(await index()); await about(); await write('data/usage.json', [...book.filter(b => Date.now() - b.at < 62 * 6e4), { at: Date.now(), used }]); console.log('Requests used:', JSON.stringify(used));
} else console.log('No COMICVINE_KEY yet, so only news was updated.');
