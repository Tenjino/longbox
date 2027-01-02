// Turning sale records into a value.
export const gradeKey = g => { const m = /(\d{1,2}(?:\.\d)?)/.exec(g || ''); return /raw/i.test(g || 'Raw') || !m ? 'Raw' : String(+m[1]); };
const byDate = (a, b) => (b.date || '').localeCompare(a.date || '');
// A rough guess in dollars for a comic without a price. Ungraded: the same rule as the live camera (ballpark.js), for an average copy, so both always say the same.
let rough = null; export const setRough = f => { rough = f; };
const SLAB = [[9.8, 60], [9.6, 38], [9.4, 28], [9.2, 25], [0, 18]], RAW = { NM: 1.4, VF: 1, FN: .75, VG: .5, G: .35, Fair: .25, Poor: .2 };
export function guess(i) {
  const g = gradeKey(i.grade); if (g !== 'Raw') return !(i.year >= 1992) || i.key || i.book || String(i.num) === '1' ? null : SLAB.find(x => +g >= x[0])[1];
  const u = rough?.(i); return u == null ? null : Math.max(1, Math.round(u * (RAW[/Raw (\w+)/.exec(i.grade || '')?.[1]] || 1)));
}
// In order: what the user set or looked up, then sales of the same grade, then a rough guess
export function valueOf(item, known = false) {
  if (item.mine?.usd > 0) return { kind: 'set', own: 1, ...item.mine };
  return appValue(item, known);
}
// What the app itself says, even when the user has set another price
export function appValue(item, known = false) {
  const w = item.worth; if (w?.usd > 0 && !w.rough) return { kind: 'set', ...w };
  const same = [...(item.sales || [])].sort(byDate).filter(s => gradeKey(s.grade) === gradeKey(item.grade)).slice(0, 3);
  if (same.length) return { usd: same.reduce((t, s) => t + s.usd, 0) / same.length, kind: 'sales', n: same.length, src: same[0].venue, date: same[0].date };
  if (w?.usd > 0) return known ? { usd: null, kind: '' } : { kind: 'guess', ...w }; // a guess from a price file: still marked as unchecked
  const g = known ? null : guess(item); return { usd: g, kind: g ? 'guess' : '', ...(g && item.variant ? { note: 'A guess for the normal cover. Yours is a special one and can be worth much more or less, so check it.' } : {}) };
}
export const median = l => { const a = [...l].sort((x, y) => x - y), n = a.length; return n ? n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2 : 0; };
export const decade = y => y ? Math.floor(y / 10) * 10 : 0;

export function worthLinks(o) {
  const g = o.grade && !/raw/i.test(o.grade) ? ' ' + o.grade : '', name = `${o.series.replace(/^The /, '')} ${o.num}`.trim(), yr = o.syear || o.year || '', e = encodeURIComponent;
  return [
    ['PriceCharting', `https://www.pricecharting.com/search-products?type=prices&q=${e(`${name} ${o.year || ''}`.trim())}`],
    ['eBay sold', `https://www.ebay.com/sch/i.html?_nkw=${e(name + g)}&_sacat=63&LH_Sold=1&LH_Complete=1&_sop=13`],
    ['Google', `https://www.google.com/search?q=${e(`${name} ${yr} comic${g} value`)}`],
    ['MyComicShop', `https://www.mycomicshop.com/search?q=${e(name)}`],
  ];
}

const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function readDate(t) {
  let m = /\b([A-Z][a-z]{2})[a-z]*\.? (\d{1,2}),? (\d{4})/.exec(t); let d, mo, y;
  if (m && MON[m[1].toLowerCase()]) [mo, d, y] = [MON[m[1].toLowerCase()], +m[2], m[3]];
  else if ((m = /\b(\d{1,2}) ([A-Z][a-z]{2})[a-z]*\.?,? (\d{4})/.exec(t)) && MON[m[2].toLowerCase()]) [d, mo, y] = [+m[1], MON[m[2].toLowerCase()], m[3]];
  else return (/\b(\d{4}-\d{2}-\d{2})\b/.exec(t) || [])[1] || '';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const CUR = [[/(?:US ?\$|\$|USD)\s?([\d,]+(?:\.\d+)?)/, 'USD'], [/(?:₪|ILS|NIS)\s?([\d,]+(?:\.\d+)?)/, 'ILS'], [/([\d,]+(?:\.\d+)?)\s?(?:₪|ILS|NIS)/, 'ILS'], [/(?:€|EUR)\s?([\d,]+(?:\.\d+)?)/, 'EUR'], [/(?:£|GBP)\s?([\d,]+(?:\.\d+)?)/, 'GBP']];
const readPrice = (t, rates) => { for (const [re, c] of CUR) { const m = re.exec(t); if (m) return +m[1].replace(/,/g, '') / (rates[c] || 1); } return null; };
export const readGrade = t => { const m = /\b(CGC|CBCS|PGX)\b[^\d]{0,22}?(10(?:\.0)?|\d(?:\.\d)?)\b/i.exec(t); return m ? `${m[1].toUpperCase()} ${(+m[2]).toFixed(1)}` : 'Raw'; };

// Reads text copied from an eBay sold page, or a single line someone typed.
export function parseSales(text, item, rates) {
  const lines = text.split(/\n+/).map(x => x.trim()).filter(Boolean), out = []; let cur = null;
  const flush = () => { if (cur?.usd) out.push(cur); cur = null; };
  for (const l of lines) {
    if (/^sold\b/i.test(l) && readDate(l)) { flush(); cur = { date: readDate(l), title: '' }; const rest = l.replace(/^sold.*?\d{4}/i, '').trim(); if (rest) cur.title = rest; }
    else if (cur && !cur.usd) {
      const p = /shipping|delivery|was:/i.test(l) ? null : readPrice(l, rates);
      if (p) cur.usd = p; else if (l.length > cur.title.length && !/^(pre-owned|brand new|new|opens in)/i.test(l)) cur.title = l;
    }
  }
  flush();
  if (!out.length) for (const l of lines) { const usd = readPrice(l, rates); if (usd) out.push({ usd, date: readDate(l), title: l }); }
  const num = new RegExp(`(^|[^\\d.])${String(item.num).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\d]|$)`);
  return out.slice(0, 60).map(x => ({ usd: x.usd, date: x.date, title: x.title.replace(/opens in a new.*$/i, ''), grade: readGrade(x.title), venue: 'eBay', likely: out.length === 1 || num.test(x.title) && !/facsimile|reprint|lot of|\blot\b|homage/i.test(x.title) }));
}
