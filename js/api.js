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
// comics = about comic books, screen = films, series and events. Rumours and fan talk are left out of the second one, and games and toys out of both.
export function kindOf(title, cats, from) {
  const t = title + ' ' + cats; if (/video games|gaming|\bgames?\b|toys|collectibles|podcast|action figure|cosplay guide/i.test(cats)) return '';
  const screen = from === 'screen' || /television|\bmovies?\b|\bfilms?\b|\btv\b|streaming|trailer/i.test(cats) || /trailer|season \d|disney\+|disney plus|hbo|box office|comic.?con\b|wondercon|\bd23\b|dcu\b|\bmcu\b/i.test(title);
  return !screen ? 'comics' : /rumou?r|reportedly|leak|fan.?(art|theor|cast)|theory|ranked|\d+ (best|worst|things|reasons)|explained|nsfw/i.test(title) ? '' : 'screen';
}
const plain = t => new DOMParser().parseFromString(t || '', 'text/html').body.textContent; // twice, because some news sites write & as &amp;#038;
export function sortNews(source, it) {
  const cats = (it.categories || []).join(' '), all = it.title + ' ' + cats;
  const kind = kindOf(it.title, cats); if (!kind) return null;
  const m = MARVEL.test(all), d = DC.test(all); if (!m && !d) return null;
  const doc = new DOMParser().parseFromString(it.description || it.content || '', 'text/html');
  const img = it.enclosure?.link || it.thumbnail || doc.querySelector('img')?.getAttribute('src') || '';
  return { title: plain(plain(it.title)), link: it.link, date: it.pubDate.replace(' ', 'T') + 'Z', source, img, pub: m && d ? 'both' : m ? 'Marvel' : 'DC', review: kind === 'comics' && /\breviews?\b|round-up/i.test(all), kind };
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
