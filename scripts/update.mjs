// Runs on GitHub, free, on a schedule. Uses no AI and no Claude credits.
// Writes: data/news.json, data/new.json, data/catalog.json, data/series/*.json, data/vault-covers.json
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { VAULT, SERIES, slug } from '../js/data.js';
const KEY = process.env.COMICVINE_KEY || '', UA = 'Longbox personal collection app';
const BUDGET = +(process.env.REQUESTS || 160); let used = 0;
const read = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return d; } };
const write = (f, j) => writeFile(f, JSON.stringify(j));
const wait = ms => new Promise(r => setTimeout(r, ms)), now = new Date().toISOString();
await mkdir('data/series', { recursive: true });

async function cv(path, q) {
  if (used >= BUDGET) throw Error('budget'); used++; await wait(1300);
  const r = await fetch(`https://comicvine.gamespot.com/api/${path}/?${new URLSearchParams({ api_key: KEY, format: 'json', ...q })}`, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw Error(`Comic Vine answered ${r.status}`); const j = await r.json(); if (j.status_code !== 1) throw Error('Comic Vine: ' + j.error); return j;
}
const PUB = n => /marvel|timely|atlas/i.test(n || '') ? 'Marvel' : /^dc|vertigo|national/i.test(n || '') ? 'DC' : n || 'Other';
const norm = t => t.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, '');
const pic = i => { const u = i?.medium_url || i?.small_url || i?.original_url || ''; return /default|blank|no_image/i.test(u) ? '' : u; };
const iso = d => d.toISOString().slice(0, 10);

/* news */
const un = t => t.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
const MARVEL = /marvel|spider-?man|x-men|avengers|wolverine|venom|hulk|deadpool|fantastic four|daredevil|punisher|captain america|iron man|\bthor\b|moon knight/i, DC = /\bdc\b|batman|superman|wonder woman|justice league|harley quinn|green lantern|\bflash\b|absolute|nightwing|supergirl|gotham/i;
export function parseFeed(xml, source) {
  return [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/g)].map(([, b]) => {
    const tag = t => un((new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`).exec(b) || [])[1] || ''), cats = [...b.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map(m => un(m[1])).join(' '), title = tag('title').replace(/<[^>]+>/g, ''), all = title + ' ' + cats, d = new Date(tag('pubDate'));
    if (/television|movies|video games|gaming|cartoons|podcast/i.test(cats)) return null; const m = MARVEL.test(all), c = DC.test(all); if (!m && !c || isNaN(d)) return null;
    return { title, link: tag('link'), date: d.toISOString().slice(0, 19) + 'Z', source, img: (/<(?:media:content|media:thumbnail|enclosure)[^>]*url="([^"]+)"/.exec(b) || /<img[^>]+src="([^"]+)"/.exec(un(b)) || [])[1]?.replace(/&amp;/g, '&') || '', pub: m && c ? 'both' : m ? 'Marvel' : 'DC', review: /\breviews?\b|round-up/i.test(all) };
  }).filter(n => n && /^https:/.test(n.link));
}
async function news() {
  const old = await read('data/news.json', { items: [] }), got = [];
  for (const [n, u] of [['AIPT', 'https://aiptcomics.com/feed/'], ['Bleeding Cool', 'https://bleedingcool.com/comics/feed/'], ['The Beat', 'https://www.comicsbeat.com/feed/']]) try { const r = await fetch(u, { headers: { 'User-Agent': UA } }); if (!r.ok) throw Error(r.status); got.push(...parseFeed(await r.text(), n)); } catch (e) { console.log('News skipped:', n, e.message); }
  if (!got.length) return; const seen = new Set(); await write('data/news.json', { updated: now, items: [...got, ...old.items].map(n => /\bpreview\b/i.test(n.title) && !/\breviews?\b/i.test(n.title) ? { ...n, review: false } : n).filter(n => !seen.has(n.link) && seen.add(n.link)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60) }); console.log('News:', got.length);
}
/* new issues from the last two weeks */
async function fresh() {
  const t = new Date(), from = new Date(t - 10 * 864e5), to = new Date(+t + 1 * 864e5), all = [];
  for (let o = 0; o < 300; o += 100) { const j = await cv('issues', { filter: `store_date:${iso(from)}|${iso(to)}`, sort: 'store_date:desc', limit: 100, offset: o, field_list: 'id,issue_number,name,store_date,image,volume,site_detail_url' }); all.push(...j.results); if (o + 100 >= j.number_of_total_results) break; }
  const ids = [...new Set(all.map(i => i.volume?.id).filter(Boolean))], pub = {};
  for (let k = 0; k < ids.length; k += 80) for (const v of (await cv('volumes', { filter: 'id:' + ids.slice(k, k + 80).join('|'), limit: 100, field_list: 'id,publisher' })).results) pub[v.id] = PUB(v.publisher?.name);
  const list = all.filter(i => ['Marvel', 'DC'].includes(pub[i.volume?.id])).map(i => ({ series: i.volume.name, num: String(i.issue_number), pub: pub[i.volume.id], img: pic(i.image), id: i.id, url: i.site_detail_url, date: i.store_date, chars: [] }));
  if (list.length) { const week = list.map(i => i.date).filter(d => d <= iso(t)).sort().at(-1) || list[0].date; await write('data/new.json', { updated: now, week, issues: list.filter(i => i.date === week || i.date > iso(new Date(+new Date(week) - 6 * 864e5))) }); console.log('New issues:', list.length); }
}
/* full issue lists, a few series per run, oldest first */
async function catalog() {
  const extra = (await readFile('data/my-series.txt', 'utf8').catch(() => '')).split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean).map(l => { const [name, year, pub = 'Marvel', chars = ''] = l.split('|').map(x => x.trim()); return { name, year: +year, pub, chars: chars.split(',').filter(Boolean) }; }).filter(s => s.name && s.year);
  const cat = await read('data/catalog.json', { series: [] }), by = new Map(cat.series.map(s => [s.slug, s])), covers = await read('data/vault-covers.json', {});
  const want = [...extra, ...SERIES].map(s => ({ ...s, slug: slug(s.name, s.year) })).sort((a, b) => (by.get(a.slug)?.at || '').localeCompare(by.get(b.slug)?.at || ''));
  const save = async () => { await write('data/catalog.json', { updated: now, series: [...by.values()] }); await write('data/vault-covers.json', covers); };
  for (const s of want) {
    const have = by.get(s.slug); if (have && Date.now() - new Date(have.at) < (have.skip ? 1 : 6) * 864e5) continue;
    try {
      let vol = have?.vol;
      if (!vol) { const found = []; for (const n of new Set([s.name, s.name.replace(/^The /, '')])) { const ok = () => found.some(v => norm(v.name) === norm(s.name) && Math.abs(v.start_year - s.year) <= 1 && PUB(v.publisher?.name) === PUB(s.pub)); for (let p = 0; p < 1500 && !ok(); p += 100) { const j = await cv('volumes', { filter: 'name:' + n, limit: 100, offset: p, field_list: 'id,name,start_year,publisher,count_of_issues' }); found.push(...j.results); if (p + 100 >= j.number_of_total_results) break; } if (ok()) break; }
        const c = found.filter(v => norm(v.name) === norm(s.name) && Math.abs(v.start_year - s.year) <= 1 && PUB(v.publisher?.name) === PUB(s.pub)).sort((a, b) => Math.abs(a.start_year - s.year) - Math.abs(b.start_year - s.year) || b.count_of_issues - a.count_of_issues); if (!c.length) { console.log('No match for', s.name, s.year); by.set(s.slug, { ...(have || {}), slug: s.slug, skip: 1, at: now }); continue; } vol = c[0].id; }
      const rows = []; for (let o = 0; ; o += 100) { const j = await cv('issues', { filter: 'volume:' + vol, sort: 'cover_date:asc', limit: 100, offset: o, field_list: 'id,issue_number,name,cover_date,image' }); rows.push(...j.results); if (!j.results.length || rows.length >= j.number_of_total_results) break; }
      const base = 'https://comicvine.gamespot.com/a/uploads/', issues = rows.map(i => [i.id, String(i.issue_number), i.name || '', i.cover_date || '', pic(i.image).replace(base, '')]).map(r => { if (/^https?:/.test(r[4])) r[4] = ''; return r; }).sort((a, b) => parseFloat(a[1]) - parseFloat(b[1]) || a[3].localeCompare(b[3]));
      if (!issues.length) continue; await write(`data/series/${s.slug}.json`, { name: s.name, year: s.year, base, issues });
      by.set(s.slug, { slug: s.slug, name: s.name, year: s.year, end: +(rows.at(-1).cover_date || '').slice(0, 4) || undefined, pub: s.pub, chars: s.chars, vol, count: issues.length, img: issues[0][4] ? base + issues[0][4] : '', at: now });
      for (const v of VAULT.filter(v => norm(v.series) === norm(s.name))) { const h = issues.find(i => i[1] === v.num && Math.abs(+i[3].slice(0, 4) - v.year) <= 1); if (h?.[4]) covers[slug(v.series, v.year) + '-' + v.num] = base + h[4]; }
      console.log('Series:', s.name, s.year, issues.length); await save();
    } catch (e) { if (e.message === 'budget') { console.log('Request budget used. The next run continues.'); break; } console.log('Skipped', s.name, e.message); if (/ 4\d\d|Key|limit/i.test(e.message)) break; }
  }
  await save();
}
await news();
if (KEY) { try { await fresh(); } catch (e) { console.log('New issues skipped:', e.message); } await catalog(); } else console.log('No COMICVINE_KEY yet, so only news was updated.');
