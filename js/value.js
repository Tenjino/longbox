// Turning sale records into a value.
export const gradeKey = g => { const m = /(\d{1,2}(?:\.\d)?)/.exec(g || ''); return /raw/i.test(g || 'Raw') || !m ? 'Raw' : String(+m[1]); };
const byDate = (a, b) => (b.date || '').localeCompare(a.date || '');
export function valueOf(item, method = 'last') {
  const sales = [...(item.sales || [])].sort(byDate);
  const same = sales.filter(s => gradeKey(s.grade) === gradeKey(item.grade));
  if (!same.length) return { usd: null, near: sales[0] || null, used: [] };
  const used = method === 'avg' ? same.slice(0, 3) : same.slice(0, 1);
  return { usd: used.reduce((t, s) => t + s.usd, 0) / used.length, sale: same[0], used };
}
export const decade = y => y ? Math.floor(y / 10) * 10 : 0;

export function saleLinks(o) {
  const g = o.grade && !/raw/i.test(o.grade) ? ' ' + o.grade : '';
  const base = `${o.series.replace(/^The /, '')} ${o.num}`.trim(), q = encodeURIComponent(base + g), b = encodeURIComponent(base);
  return [
    ['eBay sold', `https://www.ebay.com/sch/i.html?_nkw=${q}&_sacat=63&LH_Sold=1&LH_Complete=1&_sop=13`],
    ['PriceCharting', `https://www.pricecharting.com/search-products?type=prices&q=${b}`],
    ['Heritage Auctions', `https://comics.ha.com/c/search/results.zx?term=${b}&si=2&dept=1938&archive_state=5327&sold_status=1526&mode=archive`],
    ['MyComicShop', `https://www.mycomicshop.com/search?q=${b}`],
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
