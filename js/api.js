// Fresh data. The daily GitHub job writes /data; exchange rates and news also load straight from the web.
import { kv } from './store.js';
const get = async (u, ms = 12000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(t); } };
export const local = async (f, d) => { try { return await get('data/' + f); } catch { return d; } };

export async function rates() {
  const old = kv.get('fx', { rates: { USD: 1, ILS: 3.3028, EUR: .87, GBP: .75 }, date: '2026-12-24' });
  if (old.at && Date.now() - old.at < 6 * 36e5) return old;
  for (const [u, f] of [['https://api.frankfurter.dev/v1/latest?base=USD&symbols=ILS,EUR,GBP', j => [j.rates, j.date]], ['https://open.er-api.com/v6/latest/USD', j => [{ ILS: j.rates.ILS, EUR: j.rates.EUR, GBP: j.rates.GBP }, new Date(j.time_last_update_unix * 1e3).toISOString().slice(0, 10)]]]) {
    try { const [r, date] = f(await get(u)); if (!(r.ILS > 0)) continue; const n = { rates: { USD: 1, ...r }, date, at: Date.now() }; kv.set('fx', n); return n; } catch { /* try the next source */ }
  }
  return old;
}

const FEEDS = [['AIPT', 'https://aiptcomics.com/feed/'], ['Bleeding Cool', 'https://bleedingcool.com/comics/feed/'], ['The Beat', 'https://www.comicsbeat.com/feed/']];
const MARVEL = /marvel|spider-?man|x-men|avengers|wolverine|venom|hulk|deadpool|fantastic four|daredevil|punisher|captain america|iron man|\bthor\b|moon knight/i;
const DC = /\bdc\b|batman|superman|wonder woman|justice league|harley quinn|green lantern|\bflash\b|absolute|nightwing|supergirl|gotham/i;
export function sortNews(source, it) {
  const cats = (it.categories || []).join(' '), all = it.title + ' ' + cats;
  if (/television|movies|video games|gaming|cartoons|podcast/i.test(cats)) return null;
  const m = MARVEL.test(all), d = DC.test(all); if (!m && !d) return null;
  const doc = new DOMParser().parseFromString(it.description || it.content || '', 'text/html');
  const img = it.enclosure?.link || it.thumbnail || doc.querySelector('img')?.getAttribute('src') || '';
  return { title: new DOMParser().parseFromString(it.title, 'text/html').body.textContent, link: it.link, date: it.pubDate.replace(' ', 'T') + 'Z', source, img, pub: m && d ? 'both' : m ? 'Marvel' : 'DC', review: /\breviews?\b|round-up/i.test(all) };
}
export async function news() {
  const base = await local('news.json', { items: [] });
  const old = kv.get('news', null);
  let live = old?.items || [];
  if (!old || Date.now() - old.at > 30 * 6e4) {
    const got = (await Promise.all(FEEDS.map(([n, u]) => get('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(u)).then(j => j.items.map(i => sortNews(n, i)).filter(Boolean)).catch(() => [])))).flat();
    if (got.length) { live = got; kv.set('news', { items: got, at: Date.now() }); }
  }
  const seen = new Set();
  return [...live, ...base.items].filter(n => /^https:/.test(n.link) && !seen.has(n.link) && seen.add(n.link)).sort((a, b) => b.date.localeCompare(a.date));
}

const seriesCache = new Map();
export const seriesFile = slug => { if (!seriesCache.has(slug)) seriesCache.set(slug, local(`series/${slug}.json`, null)); return seriesCache.get(slug); };
