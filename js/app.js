// Copyright (c) 2026-2027 Matan Adler. All rights reserved.
import { APP, VAULT, TERMS, SERIES, CHAR_HINTS, ALSO, TEAMS, slug } from './data.js';
import * as db from './store.js';
import { setRough, valueOf, appValue, decade, worthLinks, parseSales, gradeKey, median } from './value.js';
import { rates, news, local } from './api.js';
import { seriesFile, seriesInfo, issueInfo, search, searchLive, build, rebuild, parse, resolve, sameName, onlyOne, withNumber, canHave, fromCover, byBarcode, match, place, bySlug, connected, connect, disconnect, otherCovers, total as listed } from './find.js';
import { readBarcode, liveReader, readCover, numberFrom, readSlabCode } from './scan.js';
import { finderOn, finderOff, finderConnect, identify, identifyMany } from './finder.js';
import { more } from './more.js';
import { live } from './live.js';
import { ballpark } from './ballpark.js';
import { check } from './check.js';
import { daily } from './daily.js';
import { account } from './account.js';
import { admin } from './admin.js';
import { howto } from './howto.js';
import { agree } from './agree.js';
import { covers } from './covers.js';

const kv = db.kv, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safe = u => /^https:\/\//.test(u || '') ? esc(u) : '';
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const S = {
  tab: 'home', items: [], fx: { rates: { USD: 1, ILS: 3.3028, EUR: .87, GBP: .75 }, date: '2026-12-24' }, news: [], fresh: { issues: [] }, catalog: { series: [] }, vaultImg: {}, grails: {},
  set: { cur: 'ILS', method: 'last', look: 'newsstand', cols: 3, ...kv.get('set', {}) },
  col: { mode: 'all', q: '', pub: '', dec: 0, chars: [], first: false, variant: false, key: false, graded: false, unpriced: false, worthy: false, year: 0, sort: 'value' }, vaultEra: 'All',
};
const P = {
  home: '<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>', col: '<path d="M4 8h16v12H4zM7 8V4m5 4V4m5 4V4M9 14h6"/>', scan: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 9v6M10.5 9v6M13.5 9v6M17 9v6"/>',
  vault: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3M12 14v3M8 20h8"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', find: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>', filter: '<path d="M4 6h16M7 12h10M10 18h4"/>', bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', cam: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>', pic: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-2 4 4"/>',
};
const I = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

/* money */
const SYM = { ILS: '₪', USD: '$', EUR: '€', GBP: '£' };
const money = (usd, cur = S.set.cur, short) => {
  if (usd == null) return '';
  const v = usd * (S.fx.rates[cur] || 1);
  if (short && v >= 1e6) return SYM[cur] + (v / 1e6).toFixed(v >= 1e8 ? 0 : 1).replace('.0', '') + 'M';
  if (short && v >= 1e4) return SYM[cur] + Math.round(v / 1e3) + 'K';
  return SYM[cur] + v.toLocaleString('en-US', v < 20 && v % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
};
const both = usd => S.set.cur === 'USD' ? '' : money(usd, 'USD');
const day = d => { if (!d) return ''; const [y, m, x] = d.slice(0, 10).split('-'); const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]; return [x && +x, M, y].filter(Boolean).join(' '); };

/* identity: one key per printed issue, so new releases, series files, grails and owned copies line up */
const nkey = t => t.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, '');
const same = (a, b) => (a.cid && b.cid && a.cid === b.cid) || (nkey(a.series) === nkey(b.series) && String(a.num) === String(b.num) && (!a.year || !b.year || Math.abs(a.year - b.year) < 2));
const owned = o => S.items.find(i => same(i, o));
const grailFor = o => VAULT.find(v => same(v, o));
const cls = p => p === 'Marvel' || p === 'DC' ? p : 'Other';
const HUES = { Marvel: ['#b3121d', '#7d1435', '#c2410c', '#1f2937', '#8a1c7c'], DC: ['#0b4fa8', '#123a7a', '#0f6e84', '#312e81', '#1e293b'], Other: ['#4b3f72', '#1f5f4a', '#7a4a12', '#5b2333', '#334155'] };
const hue = o => { const h = HUES[cls(o.pub)]; let n = 0; for (const c of o.series) n = (n * 31 + c.charCodeAt()) >>> 0; return h[n % h.length]; };
const photos = new Map();
// The user's own photos are shown through short links, because long picture texts make every redraw slow
const links = new Map(), photoOf = id => { const p = photos.get(id); if (!p?.startsWith('data:')) return p; let l = links.get(id); if (l?.p !== p) { if (l) URL.revokeObjectURL(l.u); const [h, b] = p.split(','), bin = atob(b), a = new Uint8Array(bin.length); for (let i = 0; i < a.length; i++) a[i] = bin.charCodeAt(i); l = { p, u: URL.createObjectURL(new Blob([a], { type: /:(.*?);/.exec(h)[1] })) }; links.set(id, l); } return l.u; };
const imgOf = o => photoOf(o.id) || o.img || S.vaultImg[slug(o.series, o.year) + '-' + o.num] || '';
function cover(o, x = '') {
  const u = imgOf(o), ok = /^(https:|data:image|blob:)/.test(u);
  return `<span class="cv" style="--c:${hue(o)}"><span class="ph"><b>${esc(o.series)}</b><u>${esc(o.pub || 'Comic')}${o.year ? ' ' + o.year : ''}</u><i>${esc(o.num)}</i></span>${ok ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}${x}</span>`;
}
const nn = o => o.num ? ' #' + esc(o.num) : ''; // collected editions have no issue number
const reg = new Map(); let rid = 0;
const ref = o => { const k = 'r' + ++rid; reg.set(k, o); if (reg.size > 6000) reg.delete(reg.keys().next().value); return k; };
const tile = (o, { label, sticker = true, miss } = {}) => {
  const own = o.sales && o.id ? o : owned(o), v = own && sticker ? valueOf(own) : {};
  return `<button data-act="open" data-ref="${ref(own || o)}" class="${miss ? 'miss' : own ? 'own' : ''}" aria-label="${esc(o.series)} ${esc(o.num)}${miss ? ', missing' : own ? ', in your collection' : ''}">${cover(own || o, (v?.usd != null ? `<span class="sticker num ${v.kind === 'guess' ? 'rough' : ''}">${v.kind === 'guess' ? '~' : ''}${money(v.usd, undefined, 1)}</span>` : '') + (own?.variant ? '<span class="tag">Variant</span>' : '') + (own && M.keyOf(own) ? burst('KEY', 'kt') : '') + (own && S.col.worthy && S.tab === 'collection' ? C.worthyTag(own) : ''))}<span class="lbl">${label ?? `${esc(o.series)}${nn(o)}`}</span></button>`;
};
// Puts new HTML on the page but keeps pictures that were already loaded, so covers don't blink when a page is redrawn
const kept = new Map();
function paint(el, html) {
  for (const i of el.querySelectorAll('img')) if (i.complete && i.naturalWidth > 2) { const u = i.getAttribute('src'), l = kept.get(u) || []; kept.delete(u); if (!l.includes(i)) l.push(i); kept.set(u, l.slice(-4)); }
  while (kept.size > 420) kept.delete(kept.keys().next().value);
  const free = u => kept.get(u)?.find(i => !i.isConnected || el.contains(i));
  el.innerHTML = html.replace(/<img src="([^"]+)"/g, (m, u) => free(u.replace(/&amp;/g, '&')) ? `<img data-kept="${u}"` : m);
  for (const n of el.querySelectorAll('img[data-kept]')) {
    const u = n.dataset.kept, o = kept.get(u)?.find(i => !i.isConnected);
    if (o) { o.className = n.className; o.classList.add('ok', 'was'); o.alt = n.alt; o.removeAttribute('loading'); o.decoding = 'sync'; n.replaceWith(o); }
    else { n.classList.add('ok', 'was'); n.removeAttribute('loading'); n.decoding = 'sync'; n.src = u; delete n.dataset.kept; }
  }
}
const toast = (t, ms = 2800) => { $('#toast').innerHTML = `<div>${esc(t)}</div>`; clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').innerHTML = '', ms); };

/* totals */
const total = () => S.items.reduce((t, i) => t + (valueOf(i).usd || 0), 0);
const checked = () => S.items.filter(i => valueOf(i, true).usd != null).length;
function track() { if (!S.items.length) return; const h = kv.get('hist', []).filter(x => x[0] !== today()); h.push([today(), Math.round(total())]); kv.set('hist', h.slice(-400)); }
function spark() {
  const h = kv.get('hist', []); if (h.length < 2) return '';
  const v = h.map(x => x[1]), lo = Math.min(...v), hi = Math.max(...v), W = 340, H = 48;
  const p = v.map((y, i) => [i / (v.length - 1) * (W - 8) + 4, H - 5 - (hi === lo ? .5 : (y - lo) / (hi - lo)) * (H - 10)]);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Collection value from ${day(h[0][0])} to today"><polyline points="${p.map(q => q.join()).join(' ')}" fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg><span class="small">Since ${day(h[0][0])}</span>`;
}

/* ---------- pages ---------- */
// A wall of covers behind each header: your own comics first, then famous ones, then this week's
let wallKey = '', wallList = [], wallSet = kv.get('wall', null);
function wall(shift = 0, n = 15) {
  if (wallSet?.length > 4) { wallList = wallSet; } const key = S.items.length + '|' + S.fresh.issues.length + '|' + Object.keys(S.vaultImg).length;
  if (key !== wallKey) {
    // Rows of five. The last three in each row show most clearly, so the best known characters go there.
    const rows = ['Flash Comics 1', 'The X-Men 1', 'The Amazing Spider-Man 300', 'The Incredible Hulk 181', 'Action Comics 1', 'Showcase 4', 'Fantastic Four 1', 'Amazing Fantasy 15', 'Batman 1', 'Giant-Size X-Men 1', 'Tales of Suspense 39', 'Journey into Mystery 83', 'Captain America Comics 1', 'The New Mutants 98', 'Superman 1', 'The Amazing Spider-Man 1', 'Detective Comics 27', 'The Incredible Hulk 1', 'The Brave and the Bold 28'];
    const grails = rows.map(r => VAULT.find(v => `${v.series} ${v.num}` === r)).filter(Boolean);
    const urls = [...S.items.slice(-12).reverse(), ...grails, ...S.fresh.issues].map(o => S.vaultImg[slug(o.series, o.year) + '-' + o.num] || o.img).filter(u => /^https:/.test(u || '')).map(u => u.replace('/scale_medium/', '/scale_small/'));
    wallKey = key; const l = [...new Set(urls)]; if (l.length > 9) kv.set('wall', l.slice(0, 30)); if (!(wallSet?.length > 4)) wallList = l; // a new set of covers waits for the next time the app opens
  }
  if (!wallList.length) return '';
  return `<div class="wall" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<img src="${esc(wallList[(i + shift) % wallList.length])}" alt="" decoding="async" referrerpolicy="no-referrer">`).join('')}</div>`;
}
const band = (title, shift, extra = '') => `<div class="top band">${wall(shift, 10)}<h1>${title}</h1>${extra}</div>`;
const stamp = d => d ? `Updated ${day(d)}` : '';
function newsItem(n, lead) {
  return `<a class="news ${lead ? 'lead' : ''} ${safe(n.img) ? '' : 'nopic'}" href="${safe(n.link)}" target="_blank" rel="noopener"><span class="pic" style="display:block">${safe(n.img) ? `<img src="${safe(n.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span><span><h3>${esc(n.title)}</h3><p>${esc(n.source)}, ${day(n.date)}</p></span></a>`;
}
// Two kinds of news, each split into Marvel and DC
const newsBy = kv.get('newsby', { comics: 'Marvel', screen: 'Marvel' }), newsMore = {};
function newsPart(kind, title) {
  const by = newsBy[kind], l = S.news.filter(x => (x.kind || 'comics') === kind && (x.pub === by || x.pub === 'both')), plain = l.filter(x => !x.review), top = plain.slice(0, 6).find(x => safe(x.img)), all = [top, ...plain.filter(x => x !== top)].filter(Boolean), n = newsMore[kind] || 5, revs = l.filter(x => x.review).slice(0, 4), soon = kind === 'screen' ? coming(by) : '';
  return `<section class="npart"><h2>${title}</h2><div class="seg ${by}" role="group" aria-label="${title} from">${['Marvel', 'DC'].map(v => `<button data-act="newsby" data-v="${kind}:${v}" aria-pressed="${by === v}">${v}</button>`).join('')}</div>${soon}${soon && all.length ? '<h3 class="nh">Latest news</h3>' : ''}<div style="margin-top:14px">${all.slice(0, n).map((a, i) => newsItem(a, i === 0)).join('') || `<p class="soft">${S.ready ? `No ${by} stories right now.` : 'Loading stories'}</p>`}</div>${all.length > n ? `<button class="btn alt wide" style="margin-top:12px" data-act="newsmore" data-v="${kind}">More ${by} news</button>` : ''}${revs.length ? `<h3 class="nh">What critics say</h3>${revs.map(r => newsItem(r)).join('')}` : ''}</section>`;
}
// What is on its way: films, series and conventions, the nearest first
function coming(by) {
  const t = today(), end = i => i.to || (i.date.length === 4 ? i.date + '-12-31' : i.date.length === 7 ? i.date + '-31' : i.date), at = i => i.after || (i.date.length === 4 ? i.date + '-12-30' : i.date.length === 7 ? i.date + '-15' : i.date), l = (S.coming?.items || []).filter(i => (i.pub === by || i.pub === 'both') && end(i) >= t).sort((a, b) => at(a).localeCompare(at(b)));
  const month = d => new Date(d + '-15').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), when = i => i.say || (i.date.length === 7 ? month(i.date) : i.to ? `${+i.date.slice(8)} to ${day(i.to)}` : day(i.date)), left = i => { if (i.date.length < 10) return ''; const n = Math.ceil((new Date(i.date) - new Date(t)) / 864e5); return n <= 0 ? 'On now' : n === 1 ? 'Tomorrow' : n < 60 ? `In ${n} days` : `In ${Math.round(n / 30.4)} months`; };
  return l.length ? `<h3 class="nh">Coming up</h3><div class="soon">${l.map(i => `<a href="${safe(i.src)}" target="_blank" rel="noopener" class="${i.k}"><span>${i.k}</span><b>${esc(i.t)}</b><strong>${when(i)}</strong><small>${[left(i), esc(i.where)].filter(Boolean).join(', ')}</small></a>`).join('')}</div>` : '';
}
function home() {
  const t = total(), n = S.items.length, pub = p => S.fresh.issues.filter(i => i.pub === p);
  const rail = p => pub(p).length ? `<div class="pubhead ${p}"><b>${p}</b><span class="soft">${pub(p).length} new ${pub(p).length > 1 ? 'issues' : 'issue'}</span></div><div class="rail">${pub(p).map(i => tile(i, { sticker: false, label: `${esc(i.series)}${nn(i)}${owned(i) ? '<small>You have it</small>' : ''}` })).join('')}</div>` : '';
  return `<div class="hero">${wall()}<div class="row"><span class="brand"><img src="icons/icon-192.png" alt="">${APP}</span><button class="icon" data-act="tab" data-v="settings" aria-label="Settings">${I('gear')}</button></div>
  ${n ? `<button data-act="tab" data-v="collection" style="width:100%"><span class="big num">${checked() < n ? '<small class="abt">about</small> ' : ''}${money(t)}</span><span class="sub">${n} ${n > 1 ? 'comics' : 'comic'}, ${checked()} with a checked price${both(t) ? `. That is ${both(t)}` : ''}</span></button>${spark()}`
    : `<span class="big">What is your box worth?</span><p class="sub" style="margin-bottom:16px">Scan your first comic to start the count.</p><div style="display:flex;flex-wrap:wrap;gap:10px;align-items:stretch"><button class="btn" style="background:#16130f;color:#fff" data-act="tab" data-v="scan">${I('scan')}Scan a comic</button>${U.user() ? '' : '<button class="btn alt" style="background:none;color:inherit;border:2px solid currentColor" data-act="account">' + (kv.get('acctwas', '') ? 'Sign in' : 'Make an account') + '</button>'}</div>`}</div>${D.note()}${M.homeTop()}
  <section><div class="sh"><h2>Out this week</h2><span class="soft small">${S.fresh.week ? 'On sale ' + day(S.fresh.week) : ''}</span></div>${rail('Marvel')}${rail('DC')}${S.fresh.issues.length ? '' : `<p class="soft">${S.ready ? 'New issues appear here after the next update.' : 'Loading new issues'}</p>`}</section>
  ${newsPart('comics', 'Comic books')}${newsPart('screen', 'Movies, series and events')}
  <p class="soft small" style="margin-top:24px">Issue data and covers from <a href="https://comicvine.gamespot.com" target="_blank" rel="noopener">Comic Vine</a>. Series, issue numbers and barcodes from the <a href="https://www.comics.org" target="_blank" rel="noopener">Grand Comics Database</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>. ${stamp(S.fresh.updated)}</p>`;
}

// Who is really in a comic. The list from Comic Vine counts; until it is here, only heroes named in the title or added by hand do.
const inTitle = i => CHAR_HINTS.filter(c => new RegExp('(^|[^a-z])' + c.replace(/[-.]/g, '[- ]?') + '([^a-z]|$)', 'i').test(i.series));
const byRun = i => new Set([...SERIES.filter(s => nkey(s.name) === nkey(i.series)).flatMap(s => s.chars || []), ...(bySlug(i.ss)?.chars || [])]);
const team = n => TEAMS.includes(n) || /^(the )?(x-men|avengers|justice league|teen titans|fantastic four)/i.test(n);
function who(i) {
  const k = [i.full, i.cast?.length, i.teams?.length, i.series, i.chars, i.extra].join('|'); if (i.sig?.k === k) return i.sig.v;
  const t = inTitle(i), run = i.cast?.length ? null : byRun(i), own = i.extra || [];
  const l = i.cast?.length ? [...i.cast, ...own] : [...t, ...(i.chars || []).filter(c => !run.has(c)), ...own];
  const v = { chars: [...new Set(l.filter(n => !team(n)))], teams: [...new Set([...(i.teams || []), ...l.filter(team), ...(i.full ? [] : t.filter(team))].map(n => n.replace(/^The /, '')))] };
  Object.defineProperty(i, 'sig', { value: { k, v }, enumerable: false, configurable: true, writable: true }); return v;
}
const aka = n => ALSO[n] && !n.includes(ALSO[n]) ? `${n} (${ALSO[n]})` : n;
const isFirst = i => i.first || String(i.num) === '1';
// but = the filter to leave out, so each filter can count what choosing it would give
function passes(i, but) {
  const c = S.col, q = c.q.toLowerCase().trim(), w = who(i);
  return ((!q || `${i.series} ${i.num} ${i.name || ''} ${w.chars.map(aka).join(' ')} ${w.teams.join(' ')} ${i.variant || ''} ${i.year || ''} ${i.box || ''}`.toLowerCase().includes(q)) && (but === 'pub' || !c.pub || (i.pub || 'Other') === c.pub) && (but === 'year' || (c.year ? i.year === c.year : !c.dec || (c.dec < 0 ? !i.year : decade(i.year) === c.dec))) && c.chars.every(x => w.chars.includes(x) || w.teams.includes(x)) && (!c.first || isFirst(i)) && (!c.variant || i.variant) && (!c.key || M.keyOf(i) || i.key) && (!c.graded || gradeKey(i.grade) !== 'Raw') && (!c.unpriced || valueOf(i, true).usd == null) && (!c.worthy || C.worthy(i)));
}
function filtered() {
  const c = S.col, r = S.items.filter(i => passes(i));
  const v = i => valueOf(i).usd ?? -1;
  return r.sort({ value: (a, b) => v(b) - v(a), added: (a, b) => b.added - a.added, title: (a, b) => a.series.localeCompare(b.series) || a.num - b.num, old: (a, b) => (a.year || 9999) - (b.year || 9999) }[c.sort]);
}
const activeFilters = () => { const c = S.col; return [c.pub, c.dec || c.year, c.first, c.variant, c.key, c.graded, c.unpriced, c.worthy].filter(Boolean).length + c.chars.length; };
function gridHTML() {
  const c = S.col, r = filtered(), sum = r.reduce((t, i) => t + (valueOf(i).usd || 0), 0);
  return `<p class="soft num" style="margin:14px 0">${r.length} of ${S.items.length} shown, worth about ${money(sum)}</p>${c.worthy ? C.gradeNote() : ''}${r.length ? `<div class="grid" style="--cols:${S.set.cols}">${r.map(i => tile(i, { label: `${esc(i.series)}${nn(i)}<small>${esc(i.grade || 'Raw')}${i.year ? ', ' + i.year : ''}${i.variant ? `<br><b class="rar">${esc(i.variant)}</b>` : ''}</small>` })).join('')}</div>` : `<div class="empty"><h3>No comics match</h3><p>Try fewer filters.</p><button class="btn" data-act="clearf">Clear filters</button></div>`}`;
}
// The ten comics worth the most: first three on a podium, the rest in a list
const burst = (n, c = '', fill = '') => { const len = String(n).length; const p = Array.from({ length: 26 }, (_, k) => { const a = k * Math.PI / 13 - Math.PI / 2, q = k % 2 ? 34 : 47 - (k % 4 ? 5 : 0); return (50 + q * Math.cos(a)).toFixed(1) + ',' + (50 + q * Math.sin(a)).toFixed(1); }).join(' '); return `<svg class="burst ${c}" viewBox="0 0 100 100" aria-hidden="true"><polygon points="${p}" ${fill ? `style="fill:${fill}"` : ''}/><text x="50" y="${[0, 65, 62, 59][len] || 58}" ${len > 1 ? `style="font-size:${len > 2 ? 23 : 34}px"` : ''}>${n}</text></svg>`; };
function topTen() {
  const r = S.items.map(i => ({ i, v: valueOf(i) })).filter(x => x.v.usd > 0).sort((a, b) => b.v.usd - a.v.usd || a.i.series.localeCompare(b.i.series)).slice(0, 10);
  if (!r.length) return '<div class="empty"><h3>No prices yet</h3><p>Open a comic and check what it\'s worth. Your most valuable ones then show up here.</p></div>';
  const price = v => (v.kind === 'guess' ? '~' : '') + money(v.usd), name = i => `${esc(i.series)}${nn(i)}`, sum = r.reduce((t, x) => t + x.v.usd, 0), all = total();
  return `<div class="podium">${r.slice(0, 3).map(({ i, v }, n) => `<button class="p${n + 1}" data-act="open" data-ref="${ref(i)}" aria-label="Number ${n + 1}: ${name(i)}, ${price(v)}"><span class="hold">${cover(i)}</span><span class="step">${burst(n + 1)}<strong class="num">${price(v)}</strong><span>${name(i)}</span></span></button>`).join('')}</div>
  <p class="topsum">${r.length > 9 ? 'Your top 10 are' : r.length > 1 ? `These ${r.length} are` : 'This one is'} worth about <b class="num">${money(sum)}</b>${S.items.length > r.length ? `, ${Math.round(sum / all * 100)}% of your whole collection` : ''}.</p>
  <ol class="toplist" start="4">${r.slice(3).map(({ i, v }, n) => `<li><button data-act="open" data-ref="${ref(i)}">${burst(n + 4, 'sm')}${cover(i)}<span><b>${name(i)}</b><small>${esc([i.grade || 'Raw', i.year].filter(Boolean).join(', '))}</small></span><strong class="num">${price(v)}</strong></button></li>`).join('')}</ol>`;
}
function runGroups() {
  const g = new Map();
  for (const i of S.items) { const k = i.ss || slug(i.series, i.syear || i.year || 0); if (!g.has(k)) g.set(k, { k, series: i.series, pub: i.pub, items: [], year: i.syear || i.year }); g.get(k).items.push(i); }
  return [...g.values()].filter(r => !r.items.every(i => i.book)).map(r => { const c = S.catalog.series.find(s => s.slug === r.k) || bySlug(r.k); const nums = new Set(r.items.map(i => String(i.num))); const max = Math.max(1, ...r.items.map(i => parseInt(i.num) || 1)); return { ...r, have: nums.size, total: c?.count || max, full: !!c, series: c?.name || r.series, syear: c?.year || r.year }; }).sort((a, b) => b.have - a.have || a.series.localeCompare(b.series));
}
function collection() {
  const c = S.col, n = S.items.length, head = band('Collection', 3, `<button class="icon" data-act="addmanual" aria-label="Add a comic">${I('plus')}</button>`);
  if (!n) return head + `<div class="empty"><h3>Your box is empty</h3><p>Scan a comic, or look it up by name. You can also look around with sample comics first and delete them later.</p><div class="stackb"><button class="btn" data-act="tab" data-v="scan">${I('scan')}Scan a comic</button><button class="btn alt" data-act="addmanual">Look it up</button><button class="btn alt" data-act="sample">Try sample comics</button></div></div>`;
  const f = activeFilters();
  return head + `<div class="seg" role="group" aria-label="View">${[['all', 'All comics'], ['top', 'Top 10'], ['runs', 'Missing']].map(([v, l]) => `<button data-act="colmode" data-v="${v}" aria-pressed="${c.mode === v}">${l}</button>`).join('')}</div>
  ${c.mode === 'top' ? topTen() : c.mode === 'all' ? `<div style="display:flex;gap:10px;margin-top:12px"><label class="search" style="flex:1">${I('find')}<input id="colq" type="search" placeholder="Search your comics" aria-label="Search your comics" value="${esc(c.q)}"></label><button class="btn alt" data-act="filters" aria-label="Filters">${I('filter')}${f || ''}</button></div>
  <div class="chips"><button class="chip rb" data-act="tog" data-v="worthy" aria-pressed="${!!c.worthy}">Worth grading</button>${[['first', 'First issues'], ['variant', 'Variants'], ['key', 'Key issues']].map(([k, l]) => `<button class="chip" data-act="tog" data-v="${k}" aria-pressed="${c[k]}">${l}</button>`).join('')}${['Marvel', 'DC'].map(p => `<button class="chip" data-act="pubf" data-v="${p}" aria-pressed="${c.pub === p}">${p}</button>`).join('')}</div><div id="colgrid">${gridHTML()}</div>`
    : `${M.almost()}<div style="margin-top:8px">${runGroups().map(r => `<button class="run ${cls(r.pub)}" data-act="run" data-ref="${ref(r)}"><span class="fan">${r.items.slice(0, 3).map(i => cover(i)).join('')}</span><span><h3>${esc(r.series)}</h3><span class="soft num">${r.full ? `${r.have} of ${r.total} issues` : `${r.have} owned, up to #${r.total}`}</span><span class="bar" style="display:block"><i style="width:${Math.max(3, Math.min(100, r.have / r.total * 100))}%"></i></span></span></button>`).join('')}</div>`}`;
}

const ERAS = ['All', 'Holy grail', 'Golden Age', 'Silver Age', 'Bronze Age', 'Copper Age'];
const best = v => v.sales.reduce((a, b) => b.usd > a.usd ? b : a);
function vault() {
  const list = VAULT.filter(v => S.vaultEra === 'All' || v.tags.includes(S.vaultEra)).sort((a, b) => best(b).usd - best(a).usd), [a, ...rest] = list, A = best(a);
  const line = b => `${esc(b.grade)}, ${esc(b.venue)}${b.date ? ', ' + day(b.date) : ''}`;
  return `${band('Grails', 7)}<p class="soft" style="margin-bottom:14px">The rarest and most valuable comics, ranked by the highest sale on record.</p>
  <div class="chips" style="margin:0 -16px 16px">${ERAS.map(e => `<button class="chip" data-act="era" data-v="${e}" aria-pressed="${S.vaultEra === e}">${e === 'Holy grail' ? 'Holy grails' : e}</button>`).join('')}</div>
  <button class="top1" data-act="open" data-ref="${ref(a)}">${cover(a)}<span><h3 style="font-size:20px">${esc(a.series)} #${a.num}</h3><span class="price num">${money(A.usd, 'USD')}</span><span class="small" style="font-weight:600">${line(A)}</span><p class="small" style="margin-top:8px">${esc(a.why)}</p></span></button>
  ${rest.map(v => { const b = best(v); return `<button class="grail" data-act="open" data-ref="${ref(v)}">${cover(v)}<span style="align-self:center"><h3>${esc(v.series)} #${v.num} <span class="soft" style="font-weight:400">${v.year}</span></h3><span class="price num">${money(b.usd, 'USD')}</span><span class="small soft">${line(b)}</span><p class="small" style="margin-top:4px">${esc(v.why)}</p></span></button>`; }).join('')}
  <section class="terms"><h2>What the words mean</h2><dl>${TERMS.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl></section>`;
}

function settings() {
  const s = S.set, opt = (k, o) => `<select data-set="${k}" id="set-${k}" aria-label="${k}">${o.map(([v, l]) => `<option value="${v}" ${String(s[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  return `${band('Settings', 11)}${U.setting()}${R.setting()}
  <div class="set"><label for="set-cur"><b>Currency</b></label>${opt('cur', [['ILS', 'Shekel ₪'], ['USD', 'Dollar $'], ['EUR', 'Euro €'], ['GBP', 'Pound £']])}</div>
  <p class="soft small">1 dollar is ${SYM[s.cur === 'USD' ? 'ILS' : s.cur]}${S.fx.rates[s.cur === 'USD' ? 'ILS' : s.cur].toFixed(2)} (rate from ${day(S.fx.date)}).</p>
  <div class="set"><label for="set-cols"><b>Covers per row</b></label>${opt('cols', [[2, '2'], [3, '3'], [4, '4']])}</div>
  <section><h2>Look</h2><div class="looks">${[['newsstand', 'Newsstand', '#ffd21f', '#fff'], ['midnight', 'Midnight', '#ffd21f', '#1a1426'], ['pop', 'Pop', '#e4232e', '#e9f7ff']].map(([v, l, h, b]) => `<button data-act="look" data-v="${v}" aria-pressed="${s.look === v}"><i style="--h:${h};--b:${b}"></i>${l}</button>`).join('')}</div></section>
  <section><h2>Backup</h2><p class="soft" style="margin-top:4px">${U.user() ? 'Your account already keeps everything safe. A file is an extra copy, for example once a month.' : 'Your collection is stored only on this phone. Make an account, or save a backup now and then, so you never lose it.'}</p><div class="stackb"><button class="btn" data-act="backup">Save a backup</button><label class="btn alt">Restore a backup<input type="file" id="restore" accept="application/json,.json" hidden></label></div></section>
  <section><div class="hq"><h2>Google key</h2>${qm}</div><div class="set"><span>Photo finder and real prices</span><b>${finderOn() ? 'On' : 'Off'}</b></div><button class="btn ${finderOn() ? 'alt' : ''} wide" style="margin-top:14px" data-act="finder">${finderOn() ? 'Manage' : 'Turn on'}</button></section>
  <section><h2>Comic Vine</h2><div class="set"><span>Live lookup of every comic</span><b>${connected() ? 'On' : 'Off'}</b></div><button class="btn ${connected() ? 'alt' : ''} wide" style="margin-top:14px" data-act="connect">${connected() ? 'Manage' : 'Connect your key'}</button></section>
  <section><h2>Live camera</h2>${L.how() ? `<div class="set"><span>${L.how().split('|')[0]}<small class="soft" style="display:block">${L.how().split('|')[1]}</small></span></div>` : ''}<label class="set" style="cursor:pointer"><span>Ask Google about unknown comics<small class="soft" style="display:block">Happens by itself while the camera is on. Needs the photo finder.</small></span><input type="checkbox" data-set="auto" ${S.set.auto === 0 ? '' : 'checked'} style="width:26px;height:26px"></label></section>
  ${D.setting()}
  <section><h2>Updates</h2><div class="set"><span>New issues</span><span class="soft">${day(S.fresh.updated) || 'Not yet'}</span></div><div class="set"><span>Series with full issue lists</span><span class="soft">${S.catalog.series.length || 'Not yet'}</span></div><button class="btn alt wide" style="margin-top:14px" data-act="refresh">Check for updates</button></section>
  <section>${S.items.some(i => i.sample) ? '<button class="btn alt wide" data-act="unsample">Remove sample comics</button>' : ''}<button class="btn danger wide" data-act="wipe" ${S.items.length ? '' : 'disabled'}>Delete my collection</button></section>
  ${G.setting()}
  <p class="soft small" style="margin-top:20px">Record sales from <a href="https://www.cgcgrading.com" target="_blank" rel="noopener">CGC</a> and the source shown on each sale. Issue data from <a href="https://comicvine.gamespot.com" target="_blank" rel="noopener">Comic Vine</a>. Worth is a guide, not an appraisal.</p>`;
}

/* ---------- sheets ---------- */
const stack = [];
function sheet(render, { full, title = '', cls: c = '' } = {}) {
  const el = document.createElement('div'); el.className = 'scrim';
  el.innerHTML = `<div class="sheet ${full ? 'full' : ''} ${c}" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1"><header><h2></h2><button class="icon" data-act="close" aria-label="Close">${I('x')}</button></header><div class="body"></div></div>`;
  const me = { el, back: document.activeElement, draw() { paint($('.body', el), render()); }, title(t) { $('header h2', el).textContent = t; } };
  me.title(title); me.draw(); $('#sheets').append(el); stack.push(me); document.body.style.overflow = 'hidden'; $('.sheet', el).focus({ preventScroll: true });
  try { history.pushState({ d: stack.length }, ''); } catch { /* framed */ }
  return me;
}
function pop() { const m = stack.pop(); if (!m) return; m.onclose?.(); m.el.remove(); if (!stack.length) document.body.style.overflow = ''; m.back?.isConnected && m.back.focus({ preventScroll: true }); }
const close = () => { let ok = false; try { if (history.state?.d) { history.back(); ok = true; const n = stack.length; setTimeout(() => stack.length === n && pop(), 250); } } catch { /* framed */ } if (!ok) pop(); };
addEventListener('popstate', () => stack.length && pop());
const closeAll = () => { while (stack.length) pop(); try { history.replaceState(null, ''); } catch { /* framed */ } };
const redraw = () => { render(true); stack.forEach(s => s.draw()); };

// What it's worth: the price that counts, the app's own answer, and a way to check it yourself
function priceBox(it, v) {
  const app = appValue(it), src = x => `${x.kind === 'sales' ? (x.n > 1 ? `Average of the last ${x.n} sales` : `One sale on ${esc(x.src)}`) : safe(x.url) ? `<a href="${safe(x.url)}" target="_blank" rel="noopener">${esc(x.src || 'Source')}</a>` : esc(x.src || 'Set by you')}${x.date ? ', ' + day(x.date) : ''}`;
  const said = app.kind === 'guess' ? esc(app.note || 'Guessed from its age, its publisher and who appears in it. The real price can be much higher or lower, so check it.') : src(app);
  return `<div class="worth">${v.usd == null ? '<b style="font-size:19px">Worth not checked yet</b><p style="margin-top:4px">First issues, key issues and older comics vary too much to guess.</p>'
    : `<span>${v.own ? 'My price' : app.kind === 'guess' ? 'The app\'s rough guess' : 'The app says'}</span><span class="price num">${money(v.usd)}</span><span style="font-weight:600">${v.own ? src(v) : said}</span>${!v.own && app.note && app.kind !== 'guess' ? `<p style="margin-top:6px">${esc(app.note)}</p>` : ''}${it.paid != null ? `<p style="margin-top:6px">You paid ${money(it.paid)}, so ${v.usd >= it.paid ? 'up' : 'down'} ${money(Math.abs(v.usd - it.paid))}</p>` : ''}`}
    ${v.own ? `<div class="appsays"><span>The app says <b class="num">${app.usd != null ? (app.kind === 'guess' ? '~' : '') + money(app.usd) : 'nothing yet'}</b></span>${app.usd != null ? `<button class="mini" data-act="usemine" data-ref="${ref(it)}">Use this</button>` : ''}</div>` : ''}</div>
    <section class="check"><h2>Check the price</h2><button class="btn wide" style="margin:8px 0 12px" data-act="pcheck" data-ref="${ref(it)}">Look for real sales now</button><p class="soft" style="margin:2px 0 10px">Or look yourself, in condition <b>${esc(it.grade || 'Raw')}</b>, then decide.</p><div class="shops">${worthLinks(it).map(([n, u]) => `<a class="btn alt" href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join('')}</div><button class="btn wide" style="margin-top:10px" data-act="setworth" data-ref="${ref(it)}">${v.own ? 'Change my price' : 'Set my price'}</button></section>`;
}
// The cover up close: pinch, drag and double tap work here and nowhere else
function zoomView(o) {
  const u = imgOf(o), m = sheet(() => `<div class="zoomer"><img src="${esc(u)}" alt="${esc(o.series)}${nn(o)} cover" referrerpolicy="no-referrer" draggable="false"></div><p class="zhint">Pinch or double tap to zoom</p>`, { full: true, title: '', cls: 'zsheet' });
  const box = $('.zoomer', m.el), img = $('img', box), pts = new Map(); let s = 1, x = 0, y = 0, d0 = 0, s0 = 1, mid = null, tap = 0, moved = 0;
  if (/\/scale_medium\//.test(u)) { const big = new Image(); big.referrerPolicy = 'no-referrer'; big.onload = () => { if (big.naturalWidth > img.naturalWidth) img.src = big.src; }; big.src = u.replace('/scale_medium/', '/original/'); }
  const set = soft => { const w = box.clientWidth, h = box.clientHeight, r = (img.naturalWidth || 2) / (img.naturalHeight || 3), iw = Math.min(w, h * r) * s, ih = Math.min(h, w / r) * s, lx = Math.max(0, (iw - w) / 2), ly = Math.max(0, (ih - h) / 2); x = Math.max(-lx, Math.min(lx, x)); y = Math.max(-ly, Math.min(ly, y)); img.style.transition = soft ? 'transform .2s' : 'none'; img.style.transform = `translate(${x}px,${y}px) scale(${s})`; box.dataset.zoom = s.toFixed(2); $('.zhint', m.el).style.opacity = s > 1 ? 0 : 1; };
  const at = e => { const b = box.getBoundingClientRect(); return [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2]; };
  const to = (n, [cx, cy], soft) => { n = Math.max(1, Math.min(6, n)); x = cx - (cx - x) * n / s; y = cy - (cy - y) * n / s; s = n; set(soft); };
  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; };
  box.addEventListener('pointerdown', e => { e.preventDefault(); try { box.setPointerCapture(e.pointerId); } catch { /* already gone */ } pts.set(e.pointerId, at(e)); moved = pts.size > 1 ? 99 : 0; if (pts.size === 2) { const t = two(); d0 = t.d; s0 = s; mid = t.c; } });
  box.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const q = at(e); pts.set(e.pointerId, q); if (pts.size === 1) { moved += Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]); if (s > 1) { x += q[0] - p[0]; y += q[1] - p[1]; set(); } } else if (pts.size === 2) { const t = two(); x += t.c[0] - mid[0]; y += t.c[1] - mid[1]; mid = t.c; to(s0 * t.d / (d0 || 1), t.c); } });
  const up = e => { if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (e.type === 'pointerup' && !pts.size && moved < 12) { if (Date.now() - tap < 320) { tap = 0; to(s > 1.1 ? 1 : 2.6, p, true); } else tap = Date.now(); } };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up); box.addEventListener('wheel', e => { e.preventDefault(); to(s * (e.deltaY < 0 ? 1.15 : .87), at(e)); }, { passive: false });
}
// A comic that nobody checked yet still gets a ballpark, clearly marked as one
function guessLine(it) {
  const b = ballpark(it, M.rowFor(it)); return b == null ? '' : `<p class="ball"><b class="num">~${money(b)}</b><span>My rough guess for a copy in average condition. It can be far off, so check a real sale before you buy or sell.</span></p>`;
}
// The same, short, for lists: a checked price if there is one, or else a rough guess with a ~
function near(o) { const v = valueOf(o), own = v.usd != null && v.kind !== 'guess', u = own ? v.usd : ballpark(o, M.rowFor(o)) ?? v.usd; if (u == null) return ''; const t = money(u), n = u * (S.fx.rates[S.set.cur] || 1); return (own ? '' : '~') + (n >= 10 ? t.replace(/[\d.,]+/, Math.round(n).toLocaleString('en-US')) : t); }
const wraps = new Map(), codesOf = new Map(); // issue id: all its covers, the main one first. And how many covers the barcodes know
// The user chose another cover of a comic he has. Every cover keeps its own price, so the old one is not lost.
async function newCover(live, to, shot) {
  const k = i => `${i.vn || ''}|${(i.variant || '').toLowerCase()}`, was = k(live), by = { ...(live.byCover || {}) }; if (live.worth && !live.worth.rough) by[was] = live.worth; Object.assign(live, to); const other = k(live) !== was;
  if (other) { live.worth = by[k(live)] || null; live.byCover = by; live.slab = null; live.noslab = 0; live.dc = 0; }
  try { await db.putItem(live); if (shot) { await db.putPhoto(live.id, shot); photos.set(live.id, shot); } } catch { return toast('Could not save. Your phone storage may be full.'); }
  track(); redraw(); if (other && !live.worth) D.fresh(live.id);
  toast(!other ? 'Saved' : live.mine?.usd > 0 ? 'Cover saved. Your own price stays.' : live.worth ? 'Cover saved, with its own price' : finderOn() && S.set.daily !== 0 ? 'Cover saved. Looking for its price now.' : 'Cover saved. Now check its price.', 4000);
}
function openIssue(o) {
  let it = o.sales && o.id ? o : owned(o) || o;
  const many = () => Math.max(codesOf.get(it.ss + it.num) || 0, it.cid && wraps.get(it.cid)?.length || 0), pick = () => it.book ? '' : `<button class="cvbtn" data-act="cover"><span>${esc(it.variant || 'Normal cover')}<small>${many() > 1 ? `${many()} covers, tap to choose yours` : 'Another cover? Tap here'}</small></span></button>`;
  const m = sheet(() => {
    const live = S.items.find(i => i.id === it.id); if (live) it = live;
    const mine = !!live, g = grailFor(it), v = mine ? valueOf(it) : null, sales = [...((mine ? it.sales : g?.sales) || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return `<div class="detail"><div>${imgOf(it) ? `<button class="zoomin" data-act="zoom" data-ref="${ref(it)}" aria-label="Look at the cover up close">${cover(it, `<i class="mag">${I('find')}</i>`)}</button>` : cover(it)}</div><div><h2 style="font-size:24px">${esc(it.series)}${nn(it)}</h2><p class="soft">${esc([it.pub, it.year].filter(Boolean).join(', '))}</p>${it.name ? `<p style="margin-top:6px">${esc(it.name)}</p>` : ''}${M.keyOf(it) ? `<p class="keyline">${burst('KEY', 'kl')}<span>${esc(M.keyOf(it))}</span></p>` : ''}${pick()}</div></div>
    ${mine ? priceBox(it, v) + C.gradeBox(it)
      : `<div class="stackb"><button class="btn" data-act="own" data-ref="${ref(it)}">${I('plus')}Add to my collection</button>${M.wishBtn(it)}</div><section><h2>What it's worth</h2>${guessLine(it)}<button class="btn wide" style="margin:0 0 10px" data-act="pcheck" data-ref="${ref(it)}">Check the price now</button><div class="shops">${worthLinks(it).map(([n, u]) => `<a class="btn alt" href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join('')}</div></section>`}
    ${sales.length ? `<section><h2>${mine ? 'Sales' : 'Sales on record'}</h2>${sales.map((s, n) => `<div class="sale ${mine && gradeKey(s.grade) !== gradeKey(it.grade) ? 'dim' : ''}"><span><b class="num">${money(s.usd)}</b> <span class="soft">${both(s.usd)}</span><br><span class="small">${esc(s.grade)}, ${safe(s.url) ? `<a href="${safe(s.url)}" target="_blank" rel="noopener">${esc(s.venue)}</a>` : esc(s.venue)}${s.date ? ', ' + day(s.date) : ''}</span></span>${mine ? `<button class="icon" data-act="delsale" data-ref="${ref([it.id, s])}" aria-label="Delete this sale">${I('bin')}</button>` : ''}</div>`).join('')}</section>` : ''}
    ${story(it)}
    ${mine ? `<section><h2>Your copy</h2><div class="set"><span>Condition</span><b>${esc(it.grade || 'Raw')}</b></div>${it.cert ? `<div class="set"><span>CGC number</span><a href="https://www.cgccomics.com/certlookup/${esc(it.cert)}/" target="_blank" rel="noopener"><b class="num">${esc(it.cert)}</b></a></div>` : ''}<div class="set"><span>Cover</span><b style="text-align:end">${esc(it.variant || 'Standard')}</b></div><div class="set"><span>Box</span><b style="text-align:end">${esc(it.box || 'No box yet')}</b></div>${it.cast?.length ? '' : `<div class="set"><span>Characters</span><b style="text-align:end">${esc([...who(it).chars, ...who(it).teams].join(', ')) || 'Not known yet'}</b></div>`}${it.notes ? `<p style="padding:12px 0">${esc(it.notes)}</p>` : ''}<div class="stackb"><button class="btn alt" data-act="edit" data-ref="${ref(it)}">Edit details or photo</button><button class="btn alt" data-act="sell" data-ref="${ref(it)}">Sell this comic</button><button class="btn danger" data-act="remove" data-ref="${ref(it)}">Remove from collection</button></div></section>` : ''}${!it.book ? `<button class="btn alt wide" style="margin-top:12px" data-act="toseries">See the whole series</button>` : ''}`;
  }, { full: true });
  if (it.cid) otherCovers(it.cid).then(l => { if (!l.length) return; if (!wraps.has(it.cid)) wraps.set(it.cid, [...new Set([l.includes(it.img) ? it.main : it.img, ...l].filter(Boolean))]); if (stack.includes(m)) m.draw(); });
  m.issue = 1; W.codes(it).then(l => { const n = new Set(l.map(c => c[0])).size; if (n > 1 && codesOf.get(it.ss + it.num) !== n) { codesOf.set(it.ss + it.num, n); if (stack.includes(m)) m.draw(); } }).catch(() => {});
  m.act = { cover: () => W.open(it, async (to, shot) => { const live = S.items.find(i => i.id === it.id); if (live) { await newCover(live, to, shot); } else { it = { ...it, ...to }; m.draw(); } }), toseries: async () => { await build(S.catalog.series); const s = bySlug(it.ss) || resolve(it.series, it.year); s ? openRun({ k: s.slug, series: s.name, pub: s.pub, total: s.count || 1, syear: s.year }) : toast('This series is not in the list yet'); }, connect: connectSheet };
  (async () => {
    if (it.full || it.by && !it.cid) return; const g = grailFor(it), key = g && slug(g.series, g.year) + '-' + g.num, d = (it.cid && await issueInfo(it.cid)) || (key && S.grails[key]); if (!d) return;
    const live = S.items.find(i => i.id && i.id === it.id), to = live || it; to.about = d.about; to.by = d.by; to.arcs = d.arcs; to.name ||= d.name; to.cast = d.chars; to.teams = d.teams || []; if (d.full) to.full = 1;
    if (live) await db.putItem(live).catch(() => {}); if (stack.includes(m)) m.draw();
  })();
}
const story = o => { const cast = o.cast || (o.by ? o.chars : null) || [], by = o.by || []; return (o.about || by.length || cast.length ? `<section><h2>About this issue</h2>${o.about ? `<p style="margin-top:6px">${esc(o.about)}</p>` : ''}${o.arcs?.length ? `<p class="soft" style="margin-top:8px">Part of ${esc(o.arcs.join(', '))}</p>` : ''}${by.length ? `<div class="facts">${by.map(([n, r]) => `<div><b>${esc(n)}</b><span>${esc(cap(r))}</span></div>`).join('')}</div>` : ''}${cast.length ? `<h3 style="margin-top:14px">Characters</h3><div class="names">${cast.slice(0, S.allCast === o.cid ? 999 : 18).map(c => `<span>${esc(aka(c))}</span>`).join('')}</div>${cast.length > 18 && S.allCast !== o.cid ? `<button class="linkb" data-act="morecast" data-ref="${ref(o)}">Show all ${cast.length}</button>` : ''}` : ''}${o.cid ? `<p class="soft small" style="margin-top:12px">From <a href="https://comicvine.gamespot.com" target="_blank" rel="noopener">Comic Vine</a></p>` : ''}</section>` : o.cid && !connected() ? `<section><h2>About this issue</h2><p class="soft" style="margin:4px 0 10px">Connect your Comic Vine key to see the story, characters and creators.</p><button class="btn alt" data-act="connect">Connect</button></section>` : ''); };
const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
const about = i => i ? `<div class="about">${i.about ? `<p>${esc(i.about)}</p>` : ''}${i.chars?.length ? `<h3>Main characters</h3><div class="names">${i.chars.map(c => `<span>${esc(c)}</span>`).join('')}</div>` : ''}${i.people?.length ? `<h3>Made by</h3><p>${esc(i.people.join(', '))}</p>` : ''}</div>` : '';
const years = d => { const y = d.issues.map(i => +i[3].slice(0, 4)).filter(Boolean); if (!y.length) return d.year || ''; const a = Math.min(...y), b = Math.max(...y); return a === b ? a : `${a} to ${b}`; };

// The user's own free key turns on live lookup of everything Comic Vine has. It never leaves the phone except to Comic Vine.
// The round question mark next to "Google key", everywhere the key is mentioned
const qm = '<button class="qm" data-act="keyhelp" aria-label="What is the Google key, and how do I get it?"><i>?</i></button>';
const STUDIO = 'https://aistudio.google.com/apikey';
// One page for everything about the key: what it is for, how to get it step by step, and the place to paste it
const keyGuide = (why, msg, busy) => { const on = finderOn(), li = l => `<ul>${l.map(t => `<li>${t}</li>`).join('')}</ul>`; return `<div class="kg">${on ? '<p class="acok" style="margin:0 0 16px">Your key is on. You don\'t have to do anything.</p>' : why ? '<p class="acbad" style="margin:0 0 16px">This needs your free Google key. Here is how to get it.</p>' : ''}
  <h3>What is it for?</h3><p>It's a free code from Google. With it, ${APP} can ask Google's AI which comic you have and what it sells for.</p>
  <div class="kgtwo"><div class="yes"><b>With the key</b>${li(['Names a comic from a photo', 'Finds real prices', 'Checks your prices every day', 'Reads the label of a graded case'])}</div><div><b>Works without it</b>${li(['Live camera and barcodes', 'Your collection and boxes', 'New comics every week', 'Your account'])}</div></div>
  <h3>How to get it</h3><p class="soft">About 3 minutes. It's free and you don't need a card.</p>
  <ol class="kgs"><li><b>Open Google AI Studio</b><span>That is Google's page for keys.</span><a class="btn ${on ? 'alt' : ''} wide" href="${STUDIO}" target="_blank" rel="noopener">Open Google AI Studio</a></li>
  <li><b>Sign in with your Google account</b><span>The first time, Google asks you to accept its terms.</span></li>
  <li><b>Tap "Create API key"</b><span>If it asks for a name or a project, keep what it suggests and confirm. Is there already a key in the list? Then use that one.</span></li>
  <li><b>Copy the key</b><span>Tap the copy button next to it. The key is a long row of letters and numbers.</span></li>
  <li><b>Come back and paste it here</b>${on ? `<span>In Settings, under "Google key".</span>` : `<span>Close Google's page to return to ${APP}.</span><div class="kgf"><input id="gk" type="password" aria-label="Google key" placeholder="Your key" autocomplete="off" autocapitalize="off" spellcheck="false">${navigator.clipboard?.readText ? '<button class="btn alt" data-act="paste">Paste</button>' : ''}</div>${msg ? `<p class="acbad" role="alert">${esc(msg)}</p>` : ''}<button class="btn wide" data-act="on" ${busy ? 'disabled' : ''}>${busy ? 'Checking the key' : 'Turn on'}</button>`}</li></ol>
  <h3>Keep it safe</h3>${li(['The key is like a password. Never send it to anyone.', "Don't add a payment card on Google's page. Without one, it can't cost you money.", U.user() ? 'Your account saves it, locked with your password. It is left out of backup files.' : 'It is saved only on this phone and left out of backup files.', "Google's terms ask for age 18 or over. On the free plan Google may use the photos to improve its products, so photograph only the comic."])}</div>`; };
function finderSheet(then, help) {
  let msg = '', busy = false; const back = stack.at(-1), full = help || !finderOn();
  const m = sheet(() => finderOn() && !help ? `<p>Your key is on. ${APP} uses it to name comics from a photo, to find real prices and to read the labels of graded cases.</p><button class="btn alt wide" style="margin-top:16px" data-act="keyhelp">About the key</button><button class="btn danger wide" style="margin-top:10px" data-act="off">Turn off</button>` : keyGuide(!!then, msg, busy), { full, title: 'Your Google key' });
  const done = t => { pop(); back?.draw(); if (!stack.length) render(true); toast(t); };
  m.act = { paste: async () => { try { $('#gk', m.el).value = (await navigator.clipboard.readText()).trim(); } catch { $('#gk', m.el).focus(); } }, off: () => { finderOff(); done('The key is off'); }, on: async () => { const v = $('#gk', m.el).value; busy = true; msg = ''; m.draw(); try { await finderConnect(v); done('Your key is on. Everything works now.'); then?.(); } catch (e) { busy = false; msg = { shape: 'That does not look like a full key. Copy it again.', key: 'Google did not accept that key. Copy it again and retry.' }[e.message] || 'Google is not answering. Try again in a minute.'; m.draw(); } } };
}
function connectSheet() {
  let msg = '', busy = false, kept = ''; const back = stack.at(-1);
  const m = sheet(() => connected() ? `<p>Connected. Search covers every series on Comic Vine, and each comic shows its story, characters and creators.</p><button class="btn danger wide" style="margin-top:16px" data-act="off">Disconnect</button>` : `<p>This lets the app look up any comic on Comic Vine, more than 160,000 series. It needs a free key from Comic Vine. Most people don't need this.</p><ol class="steps"><li>Open <a href="https://comicvine.gamespot.com/api/" target="_blank" rel="noopener">your Comic Vine key page</a> and copy the key.</li><li>Paste it here.</li></ol>${field('cvk', 'Comic Vine key', '<input id="cvk" type="password" autocomplete="off" autocapitalize="off" spellcheck="false">')}${msg ? `<p style="margin-top:10px;font-weight:600" role="alert">${esc(msg)}</p>` : ''}<button class="btn wide" style="margin-top:16px" data-act="on" ${busy ? 'disabled' : ''}>${busy ? 'Checking the key' : 'Connect'}</button>${kept && !busy ? `<button class="btn alt wide" style="margin-top:10px" data-act="keep">Save the key anyway</button>` : ''}<p class="soft small" style="margin-top:12px">The key is saved only on this phone and is left out of backups.</p>`, { title: 'Live lookup' });
  const done = t => { pop(); back?.draw(); back?.live?.(); if (!stack.length) render(true); toast(t); };
  m.act = { keep: async () => { await connect(kept, true); done('Key saved'); }, on: async () => { const v = $('#cvk', m.el).value.trim() || kept; busy = true; msg = ''; m.draw(); try { await connect(v); done('Connected'); } catch (e) { busy = false; kept = e.message === 'shape' ? '' : v; msg = e.message === 'shape' ? 'That does not look like a full key. It has 40 letters and digits.' : /key/i.test(e.message) ? 'Comic Vine did not accept that key. Copy it again and retry.' : 'Comic Vine did not confirm the key. It may be busy, because it allows only so many requests an hour, or the key may be wrong. Try again later, or save it now if you are sure you copied it fully.'; m.draw(); } }, off: () => { disconnect(); pop(); redraw(); toast('Disconnected'); } };
}

const GRADES = ['Raw', 'Raw NM', 'Raw VF', 'Raw FN', 'Raw VG', 'Raw G', 'Raw Fair', 'Raw Poor', ...[9.9, 9.8, 9.6, 9.4, 9.2, 9, 8.5, 8, 7.5, 7, 6.5, 6, 5.5, 5, 4.5, 4, 3.5, 3, 2.5, 2, 1.8, 1.5, 1, .5].map(g => 'CGC ' + g.toFixed(1))];
const field = (id, label, inner) => `<label class="f" for="${id}"><span>${label}</span>${inner}</label>`;
const inp = (id, v = '', x = '') => `<input id="${id}" value="${esc(v)}" ${x}>`;
const gradeSel = (id, g) => `<select id="${id}">${[...new Set([g || 'Raw', ...GRADES])].map(x => `<option ${x === (g || 'Raw') ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
const guessChars = o => [...new Set([...(grailFor(o)?.chars || []), ...inTitle(o)])];

// Copies of the same comic already in the collection: same series and issue number. A relaunch with the same name but other years is a different comic.
const doubles = it => S.items.filter(i => {
  const n = x => String(x.num || '').trim().toLowerCase().replace(/^#/, '').replace(/^0+(?=\d)/, ''), name = x => nkey(x.series).replace(/^the(?=.{3})/, '');
  if (n(i) !== n(it)) return false; if (i.ss && i.ss === it.ss) return true;
  return name(i) === name(it) && (!i.year || !it.year || Math.abs(i.year - it.year) < 2);
});
function twinSheet(it, twins, add) {
  $('#toast').innerHTML = '';
  const same = twins.some(i => (i.variant || '').trim().toLowerCase() === (it.variant || '').trim().toLowerCase()), title = `${it.series}${it.num ? ' #' + it.num : ''}`;
  const m = sheet(() => `<p>${esc(title)} is already in your collection${twins.length > 1 ? ` ${twins.length} times` : ''}${same ? '' : ', with a different cover'}.</p>
   ${twins.slice(0, 3).map(i => `<div class="srow">${cover(i)}<span><b>${esc(i.series)}${i.num ? ' #' + esc(i.num) : ''}</b><br><span class="soft small">${esc([i.variant || 'Standard cover', i.grade || 'Raw', i.added ? 'added ' + day(new Date(i.added).toISOString()) : ''].filter(Boolean).join(', '))}</span></span></div>`).join('')}
   <div class="stackb" style="margin-top:20px"><button class="btn" data-act="skip">Cancel and keep scanning</button><button class="btn alt" data-act="again">Add it anyway</button></div>`, { title: 'You already have this one' });
  m.act = { skip: () => { closeAll(); if (S.tab !== 'scan') render(true); toast('Not added'); }, again: () => { pop(); add(); } };
}

// Add or edit one comic
function form(o, photo) {
  const editing = !!S.items.find(i => i.id === o.id); let shot = photos.get(o.id) || (o.img ? null : photo) || null;
  const m = sheet(() => `${editing ? '' : M.keyBox(o)}<div class="detail"><div id="f-prev">${cover({ ...o, img: shot || o.img })}</div><div><label class="btn alt wide">${I('cam')}Your photo<input type="file" accept="image/*" id="f-photo" hidden></label><p class="soft small" style="margin-top:8px">Optional. Your own photo replaces the cover picture.</p></div></div>
   ${field('f-series', 'Series', inp('f-series', o.series, 'autocomplete="off"'))}<div class="two">${field('f-num', 'Issue number', inp('f-num', o.num))}${field('f-year', 'Year', inp('f-year', o.year || '', 'inputmode="numeric" maxlength="4"'))}</div>
   <div class="two">${field('f-pub', 'Publisher', `<select id="f-pub">${[...new Set(['Marvel', 'DC', 'Image', 'Dark Horse', 'IDW', 'Boom!', 'Dynamite', 'Archie', 'Valiant', 'Other', o.pub].filter(Boolean))].map(p => `<option ${p === (o.pub || 'Marvel') ? 'selected' : ''}>${p}</option>`).join('')}</select>`)}${field('f-grade', 'Condition', gradeSel('f-grade', o.grade))}</div><button class="linkb" data-act="cond">Not sure about the condition? Let me help</button>
   <div class="two">${field('f-variant', 'Variant cover', inp('f-variant', o.variant, 'placeholder="Blank if standard"'))}${field('f-paid', `Price paid (${SYM[S.set.cur]})`, inp('f-paid', o.paid != null ? +(o.paid * S.fx.rates[S.set.cur]).toFixed(2) : '', 'inputmode="decimal"'))}</div>
   ${M.boxInput(o.box ?? (editing || o.tray ? '' : kv.get('lastbox', '')))}${field('f-chars', 'Add characters of your own (optional)', inp('f-chars', (o.extra || []).join(', '), 'placeholder="The real list is filled in by itself"'))}${field('f-notes', 'Notes', `<textarea id="f-notes" style="min-height:76px">${esc(o.notes || '')}</textarea>`)}
   <button class="btn wide" style="margin-top:18px" data-act="save">${editing ? 'Save changes' : 'Add to my collection'}</button>`, { full: true, title: editing ? 'Edit comic' : 'Add comic' });
  const el = m.el;
  el.addEventListener('change', async e => { if (e.target.id === 'f-photo' && e.target.files[0]) { try { shot = await shrink(e.target.files[0]); $('#f-prev', el).innerHTML = cover({ ...o, id: null, img: shot }); } catch { toast('That picture could not be opened'); } } });
  m.act = { cond: () => { const now = $('#f-grade', el).value; M.condition({ ...o, grade: now }, (g, w) => { $('#f-grade', el).value = g; if (w) { o.worth = w; o.grade = g; } toast('Condition set'); }); } };
  m.save = async sure => {
    if (m.busy) return; m.busy = true; try { await keep(sure === true); } finally { m.busy = false; }
  };
  const keep = async sure => {
    const val = i => $('#f-' + i, el).value.trim(); if (!val('series')) return toast('Type the name of the series or the book'); if (!val('num') && !o.book) return ask('Is this a book?', 'There is no issue number. Trade paperbacks, hardcovers and omnibuses often have none, so that is fine.', 'Yes, it is a book', () => { o.book = 1; m.save(); });
    const num = val('num').replace(/^#/, ''), paid = parseFloat(val('paid').replace(/[^\d.]/g, ''));
    const it = { ...o, id: editing ? o.id : crypto.randomUUID(), series: val('series'), num, year: +val('year') || 0, pub: val('pub'), grade: val('grade'), variant: val('variant'), paid: Number.isFinite(paid) ? paid / S.fx.rates[S.set.cur] : null, chars: editing ? o.chars || [] : guessChars({ ...o, series: val('series') }), extra: val('chars').split(',').map(x => x.trim()).filter(Boolean), notes: val('notes'), box: M.addBox(val('box')), tray: undefined, worth: editing && val('grade') !== (o.grade || 'Raw') ? null : o.worth, added: o.added || Date.now(), sales: o.sales || [] };
    if (!editing) { const g = grailFor(it); it.sales = (g?.sales || []).map(s => ({ ...s, builtin: 1 })); if (g) { it.img ||= g.img; it.key = 1; } }
    if (!it.ss) { await build(S.catalog.series).catch(() => {}); const s0 = resolve(it.series, it.year); if (s0) { it.ss = s0.slug; it.syear = s0.year; } }
    if (!editing && !sure) { const twins = doubles(it); if (twins.length) return twinSheet(it, twins, () => m.save(true)); }
    if (!it.img) await fill([it]).catch(() => 0);
    try { await db.putItem(it); if (shot && shot !== photos.get(it.id)) { await db.putPhoto(it.id, shot); photos.set(it.id, shot); } } catch { return toast('Could not save. Your phone storage may be full.'); }
    const at = S.items.findIndex(i => i.id === it.id); at < 0 ? S.items.push(it) : S.items[at] = it; if (at < 0) D.fresh(it.id); // a new comic gets its real price right away
    if (!editing) { learn(it, o.upc); M.gotIt(it); kv.set('lastbox', it.box); }
    track(); navigator.storage?.persist?.().catch(() => {}); m.saved = true;
    if (editing) { pop(); redraw(); toast('Changes saved'); } else { closeAll(); if (o.tray) M.fromTray(o.tray); render(true); if (o.tray) M.openTray(); else openIssue(it); toast(`${it.series}${it.num ? ' #' + it.num : ''} added`); setTimeout(M.newBadges, 3000); }
  };
}
// Remember which series a barcode belongs to
function learn(it, upc) { if (!upc) return; const k = kv.get('upc', {}); k[upc] = { series: it.series, pub: it.pub, ss: it.ss, syear: it.syear }; kv.set('upc', k); }
// A complete collection entry from what the scanner or the wish list knows
function fresh(o) { const it = { ...o, id: crypto.randomUUID(), num: String(o.num || ''), year: +o.year || 0, grade: o.grade || 'Raw', variant: o.variant || '', paid: null, notes: o.notes || '', worth: null, added: Date.now(), sales: [] }, g = grailFor(it); if (g) { it.sales = g.sales.map(s => ({ ...s, builtin: 1 })); it.img ||= g.img; it.key = 1; } it.chars = guessChars(it).slice(0, 12); return it; }
async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 900 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = bmp.width * k; c.height = bmp.height * k; c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82);
}

// Look a comic up in a price guide, then keep the number. Or paste eBay's sold list and let the app work it out.
function worthForm(it) {
  let mode = 'one', found = null; const w = it.mine, app = appValue(it), cur = S.set.cur;
  const m = sheet(() => `<div class="seg"><button data-act="wmode" data-v="one" aria-pressed="${mode === 'one'}">Type it</button><button data-act="wmode" data-v="paste" aria-pressed="${mode === 'paste'}">Paste from eBay</button></div>
  ${app.usd != null ? `<p class="cap">The app says <b class="num">${app.kind === 'guess' ? '~' : ''}${money(app.usd)}</b>${app.src ? ` (${esc(app.src)})` : ''}. The price you save here is used instead.</p>` : ''}${mode === 'one' ? `<p style="margin:14px 0 10px">Open a site, find your comic in condition <b>${esc(it.grade || 'Raw')}</b>, then type the price here.</p><div class="shops">${worthLinks(it).map(([n, u]) => `<a class="btn alt" href="${esc(u)}" target="_blank" rel="noopener" data-site="${n}">${n}</a>`).join('')}</div><div class="two">${field('w-price', 'My price', inp('w-price', w ? +(w.usd * S.fx.rates[cur]).toFixed(2) : '', 'inputmode="decimal" placeholder="0"'))}${field('w-cur', 'Currency', `<select id="w-cur">${Object.keys(SYM).map(c => `<option value="${c}" ${c === (w ? cur : 'USD') ? 'selected' : ''}>${c} ${SYM[c]}</option>`).join('')}</select>`)}</div>${field('w-src', 'Where you saw it (optional)', inp('w-src', w?.src || ''))}<button class="btn wide" style="margin-top:18px" data-act="savew">Save</button>${w ? '<button class="btn danger wide" data-act="clearw">Delete my price</button>' : ''}`
    : found ? `<p style="margin:14px 0 6px">Untick any that aren't the same comic in the same condition.</p>${found.map((s, n) => `<label class="pick"><input type="checkbox" data-n="${n}" ${s.on ? 'checked' : ''}><span class="small">${esc(s.title || 'Sale')}<br><span class="soft">${esc(s.grade)}${s.date ? ', ' + day(s.date) : ''}</span></span><b class="num">${money(s.usd)}</b></label>`).join('')}<div class="worth"><span>Middle price</span><span class="price num" id="w-mid"></span></div><button class="btn wide" style="margin-top:14px" data-act="savemid">Use this price</button>`
      : `<ol class="steps"><li>Open <a href="${esc(worthLinks(it)[1][1])}" target="_blank" rel="noopener">eBay sold</a>.</li><li>Select the results, copy them and paste them here.</li></ol>${field('w-text', 'Copied text', '<textarea id="w-text" style="min-height:160px"></textarea>')}<button class="btn wide" style="margin-top:14px" data-act="parse">Work it out</button>`}`, { title: 'Check the price', full: true });
  const picked = () => $$('input:checked', m.el).map(x => found[x.dataset.n]), mid = () => { const e = $('#w-mid', m.el); if (e) e.textContent = picked().length ? money(median(picked().map(s => s.usd))) : 'Tick at least one'; };
  const save = async (x, t) => { const live = S.items.find(i => i.id === it.id) || it; live.mine = x; try { await db.putItem(live); } catch { return toast('Could not save. Your phone storage may be full.'); } track(); pop(); redraw(); toast(t); };
  m.el.addEventListener('change', e => { if (e.target.matches('.pick input')) mid(); });
  m.el.addEventListener('click', e => { const n = e.target.closest?.('[data-site]')?.dataset.site, f = $('#w-src', m.el); if (n && f && !f.value) f.value = n; });
  m.act = { wmode: v => { mode = v; found = null; m.draw(); },
    parse: () => { found = parseSales($('#w-text', m.el).value, it, S.fx.rates).map(s => ({ ...s, on: s.likely && gradeKey(s.grade) === gradeKey(it.grade) })); if (!found.length) { found = null; return toast('No prices found in that text'); } m.draw(); mid(); },
    savemid: () => { const l = picked(); l.length ? save({ usd: median(l.map(s => s.usd)), src: `Middle of ${l.length} eBay ${l.length > 1 ? 'sales' : 'sale'}`, date: today() }, 'Price saved') : toast('Tick at least one sale'); },
    clearw: () => save(null, 'Using the app\'s price'),
    savew: () => { const p = parseFloat($('#w-price', m.el).value.replace(/,/g, '.').replace(/[^\d.]/g, '')); if (!(p > 0)) return toast('Type the price first'); save({ usd: p / S.fx.rates[$('#w-cur', m.el).value], src: $('#w-src', m.el).value.trim() || 'Set by you', date: today() }, 'Price saved'); } };
}

function openRun(r) {
  let show = 'all', data = null, limit = 150, loading = true;
  const m = sheet(() => {
    const mine = S.items.filter(i => (i.ss || slug(i.series, i.syear || i.year || 0)) === r.k), by = new Map(mine.map(i => [String(i.num), i]));
    const base = data ? data.issues.map(([cid, num, name, date, img]) => ({ cid, num: String(num), name, year: +(date || '').slice(0, 4) || r.syear, img: img ? data.base + img : '', series: data.name, pub: r.pub, ss: r.k, syear: data.year }))
      : Array.from({ length: Math.min(r.total, 400) }, (_, i) => ({ num: String(i + 1), series: r.series, pub: r.pub, year: by.get(String(i + 1))?.year || 0, ss: r.k, syear: r.syear }));
    const seen = new Set(base.map(b => b.num)); const all = [...base, ...mine.filter(i => !seen.has(String(i.num)))];
    const list = all.filter(o => show === 'all' || (show === 'have') === by.has(o.num)), have = new Set(mine.map(i => String(i.num))).size;
    return `${data ? `<p class="soft" style="margin-bottom:8px">${esc([r.pub, years(data), data.issues.length + ' issues'].filter(Boolean).join(', '))}${r.vol ? '. From <a href="https://comicvine.gamespot.com" target="_blank" rel="noopener">Comic Vine</a>' : ''}</p>` : ''}<p class="num" style="font-size:18px"><b>${have}</b> owned, <b>${all.length - have}</b> missing</p><span class="bar ${cls(r.pub)}" style="display:block;margin:8px 0 14px"><i style="width:${have / all.length * 100}%"></i></span><div class="seg">${[['all', 'All'], ['miss', 'Missing'], ['have', 'Owned']].map(([v, l]) => `<button data-act="rshow" data-v="${v}" aria-pressed="${show === v}">${l}</button>`).join('')}</div>${data ? '' : `<p class="soft" style="margin-top:12px">${loading ? 'Loading the full list' : connected() ? 'The full list could not be loaded. Try again in a minute.' : 'Connect your Comic Vine key to load every issue and cover of this series.'}</p>${loading || connected() ? '' : '<button class="btn alt" style="margin-top:10px" data-act="connect">Connect</button>'}`}
    <div class="grid" style="--cols:${S.set.cols};margin-top:16px">${list.slice(0, limit).map(o => { const i = by.get(o.num); return tile(i || o, { miss: !i, label: `#${esc(o.num)}<small>${near(i || o)}</small>` }); }).join('')}</div>${list.length > limit ? `<button class="btn alt wide" style="margin-top:18px" data-act="rmore">Show more</button>` : ''}${data?.info ? `<section><h2>About this series</h2>${about(data.info)}</section>` : ''}`;
  }, { full: true, title: r.series });
  m.act = { rshow: v => { show = v; limit = 150; m.draw(); }, rmore: () => { limit += 150; m.draw(); }, connect: connectSheet };
  const get = () => build(S.catalog.series).then(() => seriesFile(r.k)).then(d => { loading = false; data = d; if (stack.includes(m)) m.draw(); if (d && !d.info) seriesInfo(d).then(i => i && stack.includes(m) && m.draw()); });
  get();
}

// Look up any comic: the built-in list as you type, then all of Comic Vine, or type it in by hand
function lookup(pre = {}, photo) {
  let q = pre.q || '', hits = pre.hits || null, ready = listed() > 0, live = '', timer = 0;
  const num = () => parse(q).num || pre.num || '';
  const row = s => `<button class="srow" data-act="pickseries" data-ref="${ref(s)}">${cover({ series: s.name, num: num() || '1', pub: s.pub, year: s.year, img: s.img || '' })}<span><b>${esc(s.name)}</b><br><span class="soft small">${esc([s.pub, s.year ? 'from ' + s.year : '', s.count ? s.count + (s.count > 1 ? ' issues' : ' issue') : ''].filter(Boolean).join(', '))}</span></span></button>`;
  const res = () => {
    if (!ready) return '<p class="soft" style="padding:14px 0">Loading the series list</p>';
    const fits = s => canHave(s, num()) ? (s.top && num() > 99 ? 0 : 1) : 2, out = q.trim() ? search(q).sort((a, b) => fits(a) - fits(b)) : hits || [];
    const foot = live === 'on' ? '<p class="soft" style="padding:14px 0" role="status">Searching all of Comic Vine</p>' : live === 'none' ? '<p class="soft" style="padding:14px 0">Comic Vine has nothing more with that name.</p>' : live === 'bad' ? '<p class="soft" style="padding:14px 0">Comic Vine is not answering. Try again in a minute.</p>' : '';
    return `${!q.trim() && !hits ? `<p class="soft" style="padding:14px 0">Type a series name. You can add an issue number and a year, like <b>Batman 404</b> or <b>X-Men 1991 1</b>.</p>` : ''}${out.map(row).join('')}${foot}${q.trim() && !connected() ? `<div class="empty"><h3>${out.length ? 'Not the one you need?' : 'Not in the built-in list'}</h3><p>Take a photo below, or connect your Comic Vine key to search there too.</p><button class="btn" data-act="connect">Connect</button></div>` : ''}<button class="btn wide" style="margin-top:16px" data-act="hunt">${I('cam')}Find it from a photo</button><button class="btn alt wide" style="margin-top:10px" data-act="byhand">${q.trim() ? `Add "${esc(q.trim())}" by hand` : 'Add by hand'}</button>`;
  };
  const show = () => { const e = $('#lres', m.el); if (e) e.innerHTML = res(); };
  const m = sheet(() => `${pre.note ? `<div class="lnote">${photo ? `<img src="${photo}" alt="Your photo">` : ''}<p>${esc(pre.note)}</p></div>` : ''}<label class="search">${I('find')}<input id="lq" type="search" enterkeyhint="search" placeholder="Batman 404, X-Men 1991..." aria-label="Series name" value="${esc(q)}" autocomplete="off"></label><div id="lres" style="margin-top:8px">${res()}</div>`, { full: true, title: 'Which comic is it?' });
  const goLive = async () => { const me = q; if (!connected() || parse(me).name.length < 3) return; live = 'on'; show(); try { const got = await searchLive(me); if (me !== q) return; live = got.length ? '' : search(me).length ? '' : 'none'; } catch { if (me !== q) return; live = 'bad'; } show(); };
  m.el.addEventListener('input', e => { if (e.target.id === 'lq') { q = e.target.value; live = ''; show(); clearTimeout(timer); timer = setTimeout(goLive, 700); } });
  m.live = goLive; m.onclose = () => clearTimeout(timer);
  build(S.catalog.series).then(() => { ready = true; if (pre.cover) hits = fromCover(pre.cover); if (stack.includes(m)) show(); });
  m.act = {
    connect: connectSheet, hunt: () => hunt(photo, { upc: pre.upc, tray: pre.tray }),
    byhand: () => form({ tray: pre.tray, series: parse(q).name || q, num: num(), year: parse(q).year || 0, pub: pre.pub, upc: pre.upc, variant: pre.variant || '' }, photo),
    pickseries: async (_, s) => {
      const o = { tray: pre.tray, series: s.name, pub: s.pub, ss: s.slug, syear: s.year, upc: pre.upc, grade: pre.grade || 'Raw', variant: pre.variant || '', chars: s.chars || [] };
      toast('Opening ' + s.name); const d = await seriesFile(s.slug); if (!stack.includes(m)) return; $('#toast').innerHTML = '';
      if (!d) { toast(`Type the issue number. ${APP} adds the cover when it can.`); if (s.count <= 12) o.year = s.year; return form({ ...o, num: num() }, photo); }
      const mk = x => ({ ...o, cid: x[0] || undefined, ...(x[1] ? {} : { book: 1 }), num: String(x[1]), name: x[2], year: +(x[3] || '').slice(0, 4) || s.year, img: x[4] ? d.base + x[4] : '' }), hit = num() && d.issues.filter(x => String(x[1]) === String(num()));
      hit?.length === 1 ? form(mk(hit[0]), photo) : issuePick(s, d, mk, photo, hit?.length ? num() : '');
    },
  };
}
function issuePick(s, d, mk, photo, start = '') {
  let q = start, limit = 90; const body = () => { const l = d.issues.filter(x => !q || String(x[1]).startsWith(q)); return `${l.length ? `<div class="grid" style="--cols:3">${l.slice(0, limit).map(x => { const o = mk(x); return `<button data-act="pickissue" data-ref="${ref(o)}">${cover(o)}<span class="lbl">#${esc(o.num)}<small>${[o.year, near(o)].filter(Boolean).join(', ')}</small></span></button>`; }).join('')}</div>` : '<p class="soft">No issue with that number in this series.</p>'}${l.length > limit ? '<button class="btn alt wide" style="margin-top:16px" data-act="pmore">Show more</button>' : ''}`; };
  const m = sheet(() => `<p class="soft" style="margin-bottom:10px">${esc([s.pub, years(d), d.issues.length + (d.issues.length > 1 ? ' issues' : ' issue')].filter(Boolean).join(', '))}</p><label class="search">${I('find')}<input id="iq" inputmode="decimal" placeholder="Issue number" aria-label="Issue number" value="${esc(q)}"></label><div id="ires" style="margin-top:14px">${body()}</div>${d.info ? `<section><h2>About this series</h2>${about(d.info)}</section>` : ''}`, { full: true, title: s.name });
  const d2 = () => $('#ires', m.el).innerHTML = body(); m.el.addEventListener('input', e => { if (e.target.id === 'iq') { q = e.target.value.trim(); d2(); } });
  m.act = { pickissue: (_, o) => form(o, photo), pmore: () => { limit += 90; d2(); } };
  if (!d.info) seriesInfo(d).then(i => i && stack.includes(m) && m.draw());
}
function filterSheet() {
  let find = '', all = false; const c = S.col;
  const cnt = (f, but) => { const m = new Map(); S.items.forEach(i => { if (passes(i, but)) [].concat(f(i)).filter(x => x !== undefined && x !== '').forEach(x => m.set(x, (m.get(x) || 0) + 1)); }); return [...m]; };
  const chip = (a, v, l, on) => `<button class="chip" data-act="${a}" data-v="${esc(v)}" aria-pressed="${!!on}">${l}</button>`, num = n => ` <span class="num">${n}</span>`;
  const people = () => { const q = find.toLowerCase().trim(), l = cnt(i => who(i).chars).filter(([k]) => !c.chars.includes(k) && (!q || aka(k).toLowerCase().includes(q))).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), max = q || all ? 80 : 24;
    return `<div class="chips wrap">${c.chars.map(k => chip('charf', k, esc(aka(k)), 1)).join('')}${l.slice(0, max).map(([k, n]) => chip('charf', k, esc(aka(k)) + num(n))).join('') || (c.chars.length ? '' : `<span class="soft">${q ? 'Nobody with that name in these comics' : 'No characters yet'}</span>`)}</div>${l.length > max && !q ? `<button class="linkb" data-act="allch">Show more characters</button>` : ''}`; };
  const waiting = () => S.items.filter(i => i.cid && !i.full).length;
  const m = sheet(() => { const dec = cnt(i => i.year ? decade(i.year) : -1, 'year').sort((a, b) => a[0] - b[0]), yrs = c.dec > 0 ? cnt(i => decade(i.year) === c.dec ? i.year : undefined, 'year').sort((a, b) => a[0] - b[0]) : [], teams = cnt(i => who(i).teams).filter(([k]) => !c.chars.includes(k)).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return `<button class="rbchip" data-act="tog" data-v="worthy" aria-pressed="${!!c.worthy}"><b>Worth grading</b><span>${S.items.filter(i => C.worthy(i)).length}</span></button><section style="margin-top:4px"><h3>Publisher</h3><div class="chips wrap">${cnt(i => i.pub || 'Other', 'pub').sort((a, b) => b[1] - a[1]).map(([p, n]) => chip('pubf', p, esc(p) + num(n), c.pub === p)).join('')}</div></section>
  <section><h3>Year on the cover</h3><div class="chips wrap">${dec.map(([d, n]) => chip('decf', d, (d < 0 ? 'No year yet' : (d < 2000 ? String(d).slice(2) : d) + 's') + num(n), c.dec === d)).join('') || '<span class="soft">Add years to your comics to use this</span>'}</div>${yrs.length ? `<div class="chips wrap yrs">${yrs.map(([y, n]) => chip('yearf', y, y + num(n), c.year === y)).join('')}</div>` : ''}</section>
  <section><h3>Characters</h3>${connected() ? waiting() ? `<p class="soft small" style="margin:2px 0 8px">${casting ? 'Checking who is really in each comic.' : 'More are checked the next time you open the app.'} ${S.items.length - waiting()} of ${S.items.length} done.</p>` : '' : '<p class="soft small" style="margin:2px 0 8px">Connect your Comic Vine key in Settings to see everyone in each story.</p>'}<label class="search" style="margin-bottom:10px">${I('find')}<input id="fq" type="search" placeholder="Find a character" aria-label="Find a character" autocomplete="off" value="${esc(find)}"></label><div id="fpeople">${people()}</div></section>
  ${teams.length ? `<section><h3>Teams</h3><div class="chips wrap">${teams.map(([k, n]) => chip('charf', k, esc(k) + num(n))).join('')}</div></section>` : ''}
  <section><h3>Type</h3><div class="chips wrap">${[['first', 'First issues'], ['variant', 'Variants'], ['key', 'Key issues'], ['graded', 'Graded'], ['unpriced', 'Worth not checked']].map(([k, l]) => chip('tog', k, l, c[k])).join('')}</div></section>
  <section><h3>Sort by</h3><div class="chips wrap">${[['value', 'Highest value'], ['added', 'Newest added'], ['title', 'Title'], ['old', 'Oldest comic']].map(([k, l]) => chip('sortf', k, l, c.sort === k)).join('')}</div></section><div class="two stick" style="margin-top:20px"><button class="btn alt" data-act="clearf">Clear all</button><button class="btn" data-act="close">Show ${filtered().length}</button></div>`; }, { title: 'Filters' });
  m.filters = 1; m.act = { allch: () => { all = true; m.draw(); } };
  m.el.addEventListener('input', e => { if (e.target.id === 'fq') { find = e.target.value; $('#fpeople', m.el).innerHTML = people(); } });
}
function ask(title, text, yes, fn) { const m = sheet(() => `<p>${esc(text)}</p><div class="two" style="margin-top:20px"><button class="btn alt" data-act="close">Cancel</button><button class="btn" data-act="yes">${esc(yes)}</button></div>`, { title }); m.act = { yes: () => { pop(); fn(); } }; }

/* ---------- scanner ---------- */
let cam = { stream: null, on: false, msg: '' }; S.way = kv.get('fast', 0); S.fast = +(S.way === 1); // one by one, fast, price check, graded case
const scan = () => `${band('Scan', 5)}<div class="seg" role="group" aria-label="How to scan" style="margin:0 0 12px">${[[0, 'Add'], [1, 'Fast'], [2, 'Price'], [3, 'Graded']].map(([v, l]) => `<button data-act="fast" data-v="${v}" aria-pressed="${S.way === v}">${l}</button>`).join('')}</div>${S.way > 1 ? V.button(S.way === 2 ? 'price' : 'graded') + C.page() : ''}${S.way > 1 ? '' : `<button class="golive" data-act="live" data-v="${S.fast ? 'sweep' : ''}"><span>${I('cam')}</span><span><b>${S.fast ? 'Sweep a pile' : 'Live values'}</b><small>${S.fast ? 'Move over your comics and they go in the tray by themselves' : 'See the price on top of every comic'}</small></span></button>${S.fast ? V.button('sweep') : V.button('live', 'add')}<div id="traybar" ${S.fast || M.trayLen() ? '' : 'hidden'}>${M.trayBar()}</div><div class="cam" id="cam" style="margin-top:0"><video id="vid" playsinline muted hidden></video><div class="idle" id="idle"><span style="width:56px;display:block">${I('scan')}</span><b style="font-size:20px">Point at the barcode or the cover</b><button class="btn" style="background:var(--hero);color:var(--heroink)" data-act="camon">Open camera</button></div><div class="msg" id="cmsg" role="status" hidden></div></div>
  <div class="stackb"><button class="btn" data-act="shoot" id="shoot" hidden>${I('cam')}Take the picture</button><label class="btn alt">${I('pic')}${S.fast ? 'Use photos, many at once' : 'Use a photo'}<input type="file" id="pfile" accept="image/*" ${S.fast ? 'multiple' : ''} hidden></label><button class="btn alt" data-act="addmanual">${I('find')}Look it up by name</button></div>
  <section><h2>${S.fast ? 'How fast scan works' : 'For the best scan'}</h2><p class="soft" style="margin-top:4px">${S.fast ? '<b>Many at once:</b> tap "Sweep a pile" and move the phone slowly over your comics. Each one goes in the tray once, so add a second copy by hand.</p><p class="soft" style="margin-top:8px"><b>One by one:</b> hold one barcode after another in front of the camera. One beep means it is in the tray, a low beep means it needs a look later, and three beeps mean a key comic. For comics without a barcode, tap "Take the picture" and carry on. Nothing joins your collection until you open the tray and add it.</p><p class="soft" style="margin-top:8px">' : ''}Newer comics have a barcode with 5 small digits beside it. Those digits give the exact issue, cover and printing. For older comics, fill the frame with the front cover.</p></section>`}`;
const say = t => { const e = $('#cmsg'); if (e) { e.hidden = !t; e.textContent = t; } };
async function camOn() {
  if (!navigator.mediaDevices?.getUserMedia) return $('#pfile').click();
  try { cam.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); } catch { toast('Camera is not available here. Use a photo instead.'); return; }
  const v = $('#vid'); if (!v) return camOff(); v.srcObject = cam.stream; v.hidden = false; $('#idle').remove(); $('#shoot').hidden = false; $('#cam').insertAdjacentHTML('beforeend', '<div class="frame"></div>'); await v.play().catch(() => {}); cam.on = true; say(S.way === 3 ? 'Looking for the code on the label' : S.way === 2 ? 'Take a picture, or show the barcode' : 'Looking for a barcode'); loop();
}
function camOff() { cam.on = false; cam.stream?.getTracks().forEach(t => t.stop()); cam.stream = null; }
function grab(v, max = 1400) { const c = document.createElement('canvas'), w = v.videoWidth || v.naturalWidth || v.width, h = v.videoHeight || v.naturalHeight || v.height, k = Math.min(1, max / Math.max(w, h)); c.width = w * k; c.height = h * k; c.getContext('2d', { willReadFrequently: true }).drawImage(v, 0, 0, c.width, c.height); return c; }
async function loop() { const look = liveReader(); while (cam.on) { const v = $('#vid'); if (!v) return camOff(); if (stack.length) cam.free = Date.now(); else if (S.way === 3 && v.videoWidth) { try { const c = grab(v, 1920), n = await readSlabCode(c); if (n && cam.on && !stack.length) { navigator.vibrate?.(60); camOff(); render(true); await C.slab(c, n); return; } } catch { say('Take a picture of the label'); return; } } else if (S.fast && v.videoWidth) { try { await fastLook(await look(grab(v, 1920)), v); } catch { say('Take a picture of the cover'); return; } } else if (v.videoWidth) { try { const c = grab(v, 1920), b = await look(c); if (stack.length) continue; if (b && cam.on && !(!b.num && cam.last?.startsWith(b.upc)) && (b.upc + (b.num || '') !== cam.last || Date.now() - cam.free > 5000)) { cam.last = b.upc + (b.num || ''); navigator.vibrate?.(60); if (S.way === 2) { camOff(); render(true); return C.fromCode(b); } await found(b, null); } } catch { say('Take a picture of the cover'); return; } } await new Promise(r => setTimeout(r, 120)); } }
// Fast scan: a code counts after two equal reads, and the same comic counts again only after it was out of view for three seconds
async function fastLook(b, v) {
  if (!b || !cam.on || stack.length) return; const c = b.upc + (b.add || ''), now = Date.now(), same = cam.last === c || (!b.add && cam.last?.startsWith(b.upc)), gone = now - (cam.seen || 0) > 3000;
  if (same && !gone) { cam.seen = now; return; } if (cam.twice !== c) { cam.twice = c; return; }
  cam.twice = ''; cam.last = c; cam.seen = now; await M.fastCode(b, grab(v, 900).toDataURL('image/jpeg', .8)); cam.seen = Date.now();
}
async function found(b, photo, hits, text) {
  if (!hits) await build(S.catalog.series).catch(() => {}); const list = await byBarcode(b).catch(() => []);
  const k = kv.get('upc', {})[b.upc], variant = b.cover > 1 ? `Cover ${b.cover}` : '', pr = b.printing > 1 ? `Printing ${b.printing}` : '', v = [variant, pr].filter(Boolean).join(', ');
  if (list.length === 1 && (list.exact || !(k && b.num))) { await known(list[0].s, list[0].num || b.num || '', { variant: v, upc: b.upc }, photo); return toast(list.exact || b.num ? 'Found by its barcode. Check it before saving.' : 'Found by its barcode. Check the issue number.'); }
  if (list.length > 1 && (list.exact || !(k && b.num))) { const one = [...new Set(list.map(x => x.num))]; return lookup({ hits: [...new Set(list.map(x => x.s))], num: b.num || (one.length === 1 ? one[0] : ''), pub: b.pub, upc: b.upc, variant: v, note: 'This barcode was used on more than one comic. Pick yours.' }, photo); }
  if (k && b.num) return k.ss ? build(S.catalog.series).then(() => seriesFile(k.ss)).then(d => { const x = d?.issues.find(x => String(x[1]) === b.num); form({ ...k, num: b.num, variant: v, upc: b.upc, ...(x ? { cid: x[0], name: x[2], year: +(x[3] || '').slice(0, 4), img: d.base + x[4] } : {}) }, photo); }) : form({ ...k, num: b.num, variant: v, upc: b.upc }, photo);
  hits = (hits || []).filter(s => canHave(s, b.num) && (!b.pub || s.pub === b.pub));
  if (b.num > 99) { await build(S.catalog.series).catch(() => {}); hits = [...new Set([...withNumber(b.num, b.pub, text), ...hits])].slice(0, 25); }
  lookup({ hits: hits?.length ? hits : null, num: b.num, pub: b.pub, upc: b.upc, variant: v, note: `Barcode read${b.num ? `: issue #${b.num}` : ''}${v ? ` (${v.toLowerCase()})` : ''}. ${hits.length ? 'Pick the series below or type its name' : 'Type the series name'} once, and Longbox remembers it for next time.` }, photo);
}
// Opens the add form for a series and number, with everything the library knows about that issue
async function known(s, num, more, photo) {
  const o = { series: s.name, pub: s.pub, ss: s.slug, syear: s.year, num: String(num), chars: s.chars || [], ...more }, d = await seriesFile(s.slug).catch(() => null), hit = d?.issues.filter(x => String(x[1]) === String(num)) || [], x = hit.length === 1 || num ? hit[0] : null;
  if (x) Object.assign(o, { cid: x[0] || undefined, name: x[2], year: +(x[3] || '').slice(0, 4) || o.year, img: x[4] ? d.base + x[4] : '' }); else if (!num) o.year ||= s.year;
  if (!num) o.book = 1; form(o, photo);
}
// Photo finder: ask first time for a key, then send the picture and open the comic it names
async function hunt(photo, extra = {}) {
  if (!finderOn()) return finderSheet(() => hunt(photo, extra));
  if (!photo) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { if (!i.files[0]) return; try { hunt(await shrink(i.files[0]), extra); } catch { toast('That picture could not be opened'); } }; return i.click(); }
  toast('Finding this comic from your photo', 60000); let o; const hush = () => { $('#toast').innerHTML = ''; };
  try { [o] = await Promise.all([identify(photo), build(S.catalog.series).catch(() => {})]); }
  catch (e) { hush(); toast({ key: 'Google did not accept your key. Open Settings to change it.', limit: 'Google\'s free limit is used up for now. Try again in a minute, or tomorrow.' }[e.message] || 'The photo finder is not answering. Try again in a minute.'); return false; }
  hush(); if (!o) { toast('The finder could not tell which comic this is. Try a straighter photo of the whole cover.'); return false; }
  const more = { grade: o.grade ? 'CGC ' + (+o.grade).toFixed(1) : 'Raw', variant: o.variant, year: o.year, upc: extra.upc, tray: extra.tray };
  if (!match(o).sure && connected()) await searchLive(o.name).catch(() => {}); const { sure, list, num, variant, upc } = await place(o); if (variant) more.variant = variant; more.upc ||= upc;
  if (sure) await known(list[0], num, more, photo); else form({ series: o.name, num: o.num, pub: o.pub, book: o.num ? 0 : 1, ...more }, photo);
  toast(`This looks like ${o.name}${o.num ? ' #' + o.num : ''}. Check it before saving.`); return true;
}
async function still(c) {
  const small = grab(c, 1800), photo = grab(c, 900).toDataURL('image/jpeg', .82);
  say('Reading the barcode'); let b = null; try { b = await readBarcode(c, small); } catch { /* go on to the cover text */ }
  if (b) { await build(S.catalog.series).catch(() => {}); if (kv.get('upc', {})[b.upc] || (await byBarcode(b).catch(() => [])).length) { say(''); return found(b, photo); } }
  if (finderOn()) { say('Finding this comic'); const ok = await hunt(photo, { upc: b?.upc }); if (ok) return say(''); }
  let got = null; try { got = await Promise.race([readCover(c, n => say(['Looking for a grading label', 'Reading the cover', 'Almost done'][n - 1])), new Promise((_, n) => setTimeout(n, 60000))]); } catch { /* offline or blocked */ }
  say(''); await build(S.catalog.series).catch(() => {});
  const l = got?.label, s0 = l && (resolve(l.name, l.year) || resolve(l.name));
  if (s0 && !l.year && sameName(l.name).length > 1) return lookup({ hits: sameName(l.name).filter(x => !x.count || x.end || x.count >= +l.num).sort((a, b) => (b.count || 0) - (a.count || 0)), num: l.num, grade: l.grade ? 'CGC ' + l.grade : '', note: `Label read: ${l.name} #${l.num}. There is more than one series with this name, so pick yours.` }, photo);
  if (s0) {
    const o = { series: s0.name, pub: s0.pub, ss: s0.slug, syear: s0.year, num: l.num, year: l.year || 0, grade: l.grade ? 'CGC ' + l.grade : 'Raw', chars: s0.chars || [] }, d = await seriesFile(s0.slug), x = d?.issues.find(x => String(x[1]) === l.num);
    if (x) Object.assign(o, { cid: x[0], name: x[2], year: +(x[3] || '').slice(0, 4) || o.year, img: x[4] ? d.base + x[4] : '' });
    form(o, photo); return toast(`Label read: ${s0.name} #${l.num}${l.grade ? ', ' + l.grade : ''}. Check it before saving.`);
  }
  const hits = got?.text ? fromCover(got.text) : [];
  if (b) return found(b, photo, hits, got?.text);
  lookup({ hits: hits.length ? hits : null, q: l?.name || '', num: l?.num || numberFrom(got?.text || ''), note: hits.length ? 'These look closest to your cover. Pick the right one, or type the name.' : 'The title on this cover could not be read. Type the first few letters instead.' }, photo);
}

/* ---------- actions ---------- */
const M = more({ price: ids => D.fresh(ids), S, kv, db, $, esc, nkey, cover, tile, toast, sheet, pop, closeAll, render, money, nn, ref, stack, photos, day, track, field, inp, burst, form, openIssue, openRun, lookup, worthForm, GRADES, SYM, I, grailFor, doubles, say, grab, readBarcode, ask, fresh, learn, go, runGroups, cls, who, imgOf });
setRough(o => ballpark(o, M.rowFor(o)));
const L = live({ S, kv, $, esc, sheet, toast, stack, money, valueOf, keyOf: M.keyOf, keyRow: M.rowFor, openIssue, photos, bySlug, build, otherCovers, details: M.details, toTray: M.liveTray, trayItems: M.trayItems, dropTray: M.dropTray, sureTray: M.sureTray, openTray: M.openTray, beep: M.beep, finderOn, finderSheet, identifyMany, place, fromCode: M.fromCode });
const W = covers({ S, $, esc, sheet, stack, toast, I, photos, db, field, pop, shrink });
const C = check({ S, kv, db, $, esc, sheet, stack, toast, money, day, cover, nn, I, ref, render, valueOf, keyOf: M.keyOf, rowFor: M.rowFor, field, pop, redraw: () => redraw(), finderSheet, form, track, grab, bySlug, build, match, place, details: M.details, otherCovers, fromCode: M.fromCode, names: L.names, issueInfo });
const D = daily({ S, kv, db, esc, sheet, stack, toast, money, day, cover, nn, ref, render, I, track, keep: C.keep });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const V = howto({ I, $, esc, sheet, stack, money, S, close, begin: (way, act, v) => { go('scan'); A.fast(way); act === 'live' ? A.live(v) : camOn(); } });
const U = account({ S, kv, db, $, esc, sheet, stack, pop, closeAll, toast, ask, plural, render, photos, cover, nn, field, inp, track, qm, keyHelp: () => finderSheet(null, true), terms: () => G });
const G = agree({ S, kv, $, esc, sheet, stack, closeAll, toast, I, user: U.user, signIn: () => U.act.account('in'), admin: () => R.known() });
const R = admin({ S, kv, $, esc, sheet, ask, toast, render, user: U.user, check: () => checkVersion() });
const A = {
  ...M.act, ...C.act, ...D.act, ...U.act, ...R.act, ...V.act, ...G.act, live: v => { camOff(); L.open(v); },
  tab: v => go(v), close: () => close(), open: (_, o) => openIssue(o), run: (_, r) => openRun(r), newsby: v => { const [k, p] = v.split(':'); newsBy[k] = p; kv.set('newsby', newsBy); delete newsMore[k]; render(true); }, newsmore: k => { newsMore[k] = (newsMore[k] || 5) + 8; render(true); }, era: v => { S.vaultEra = v; render(true); }, colmode: v => { S.col.mode = v; render(true); },
  addmanual: () => lookup(), own: (_, o) => form({ ...o, sales: undefined, id: undefined, grade: 'Raw' }), edit: (_, o) => form(o), save: () => stack.at(-1).save(), setworth: (_, o) => worthForm(o), filters: filterSheet,
  usemine: async (_, o) => { const i = S.items.find(x => x.id === o.id); if (!i) return; i.mine = null; await db.putItem(i); track(); redraw(); toast('Using the app\'s price'); }, morecast: (_, o) => { S.allCast = o.cid; stack.at(-1).draw(); },
  zoom: (_, o) => zoomView(o), delsale: async (_, [id, s]) => { const it = S.items.find(i => i.id === id); it.sales = it.sales.filter(x => x !== s); await db.putItem(it); track(); redraw(); toast('Sale deleted'); },
  remove: (_, o) => ask('Remove this comic?', `${o.series}${o.num ? ' #' + o.num : ''} will be removed from your collection.${U.user() ? ' You can bring it back later, in Settings, Your account.' : ''}`, 'Remove', async () => { await db.delItem(o.id); photos.delete(o.id); S.items = S.items.filter(i => i.id !== o.id); track(); closeAll(); render(true); toast('Comic removed'); }),
  tog: v => { S.col[v] = !S.col[v]; redraw(); }, pubf: v => { S.col.pub = S.col.pub === v ? '' : v; redraw(); }, decf: v => { S.col.dec = S.col.dec === +v ? 0 : +v; S.col.year = 0; redraw(); }, yearf: v => { S.col.year = S.col.year === +v ? 0 : +v; redraw(); }, charf: v => { const c = S.col.chars; S.col.chars = c.includes(v) ? c.filter(x => x !== v) : [...c, v]; redraw(); }, sortf: v => { S.col.sort = v; redraw(); },
  clearf: () => { Object.assign(S.col, { q: '', pub: '', dec: 0, year: 0, chars: [], first: false, variant: false, key: false, graded: false, unpriced: false, worthy: false }); redraw(); },
  look: v => { setPref('look', v); }, connect: () => connectSheet(), finder: () => finderSheet(), keyhelp: () => finderSheet(null, true), camon: camOn, fast: v => { S.way = +v; S.fast = +(S.way === 1); kv.set('fast', S.way); camOff(); cam.last = ''; render(true); }, shoot: () => { const v = $('#vid'); if (!v?.videoWidth) return; if (S.way > 1) { const c = grab(v, 2400); camOff(); render(true); return S.way === 2 ? C.fromPhotos([c]) : C.slab(c); } if (S.fast) { v.animate?.([{ opacity: .2 }, { opacity: 1 }], 250); M.fastPhoto(grab(v, 1920)); } else still(grab(v, 1800)); },
  sample, unsample: async () => { for (const i of S.items.filter(i => i.sample)) await db.delItem(i.id); S.items = S.items.filter(i => !i.sample); kv.set('hist', []); track(); render(true); toast('Sample comics removed'); },
  wipe: () => ask('Delete everything?', `All ${S.items.length} comics, photos and sales will be deleted from this phone. ${U.user() ? 'Your account keeps its copy, and you will be signed out.' : 'Save a backup first if you may want them back.'}`, 'Delete all', async () => { if (U.user()) await U.signOut(); await db.clearAll(); M.fromTray(); S.items = []; photos.clear(); kv.set('hist', []); render(true); toast('Collection deleted'); }),
  refresh: async () => { toast('Checking for updates'); const f = kv.get('news', null); if (f) { f.at = 0; kv.set('news', f); } await load(true); await checkVersion(); if (nextV) { offerUpdate.no = ''; go('home'); offerUpdate(); } else toast('Up to date'); },
  backup: async () => { const text = JSON.stringify({ app: 'longbox', v: 1, at: new Date().toISOString(), items: S.items, photos: Object.fromEntries(Object.entries(await db.allPhotos()).filter(([k]) => !k.startsWith('tray-'))), hist: kv.get('hist', []), upc: kv.get('upc', {}), wish: kv.get('wish', []), boxes: M.boxNames(), badges: kv.get('badges', []) }), name = `longbox-backup-${today()}.json`; const file = new File([text], name, { type: 'application/json' });
    try { if (/android|iphone|ipad/i.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return saved(); } const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); saved(); } catch (e) { if (e?.name !== 'AbortError') toast('Backup was not saved'); } },
};
const saved = () => { kv.set('backupAt', Date.now()); render(true); toast('Backup saved'); setTimeout(M.newBadges, 3000); };
async function restore(f) {
  let j; try { j = JSON.parse(await f.text()); if (j.app !== 'longbox' || !Array.isArray(j.prices || j.items)) throw 0; } catch { return toast(`That is not a ${APP} backup`); }
  // A price file only changes the worth of comics that are still here. A worth the user set since then stays.
  if (j.prices) {
    let n = 0; for (const p of j.prices) { const i = S.items.find(x => x.id === p?.id); if (i && p.slab?.g) { i.slab = p.slab; await db.putItem(i); n++; }
      if (!i || !(p.worth?.usd > 0) || (i.worth?.usd > 0 && ![p.was, p.worth.usd].includes(i.worth.usd))) continue; i.worth = p.worth; await db.putItem(i); n++; }
    track(); render(true); return toast(n ? `${n} prices updated` : 'These prices are already in');
  }
  for (const i of j.items) if (i?.id && i.series) { const old = j.merge && S.items.find(x => x.id === i.id); await db.putItem({ ...i, sales: Array.isArray(i.sales) ? i.sales : [], ...(old ? { ...old, worth: old.worth || i.worth, key: i.key, notes: i.notes.startsWith(old.notes || '') ? i.notes : old.notes } : {}) }); } for (const [k, v] of Object.entries(j.photos || {})) if (/^data:image/.test(v)) await db.putPhoto(k, v);
  if (j.hist?.length && !kv.get('hist', []).length) kv.set('hist', j.hist); kv.set('upc', { ...j.upc, ...kv.get('upc', {}) }); if (j.wish?.length && !kv.get('wish', []).length) kv.set('wish', j.wish); kv.set('boxes', [...new Set([...kv.get('boxes', []), ...(j.boxes || [])])]); if (!j.merge) kv.set('backupAt', Math.max(kv.get('backupAt', 0), Date.parse(j.at) || 0)); kv.set('v20', 0); await loadMine(); await tidy(); render(true); toast(`${j.items.length} comics restored`); casts();
}
function setPref(k, v) { S.set[k] = v; kv.set('set', S.set); document.documentElement.dataset.look = S.set.look; $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--hero').trim(); render(true); }

document.addEventListener('click', e => {
  if (e.target.classList.contains('scrim')) return close();
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const { act, v, ref: r } = b.dataset;
  const top = [...stack].reverse().find(s => s.act?.[act] && s.el.contains(b)); (top ? top.act[act] : A[act])?.(v, r && reg.get(r));
});
document.addEventListener('change', async e => { const t = e.target; if (t.dataset.set) setPref(t.dataset.set, t.type === 'checkbox' ? +t.checked : t.dataset.set === 'cols' ? +t.value : t.value); if (t.id === 'restore' && t.files[0]) restore(t.files[0]); if (t.id === 'pfile' && t.files[0] && S.way > 1) { const l = []; for (const f of [...t.files].slice(0, 12)) try { l.push(grab(await createImageBitmap(f, { imageOrientation: 'from-image' }), 3200)); } catch { toast('One picture could not be opened'); } t.value = ''; if (l.length) S.way === 2 ? C.fromPhotos(l) : C.slab(l[0]); } else if (t.id === 'pfile' && t.files[0] && S.fast) { for (const f of [...t.files]) { try { await M.fastPhoto(grab(await createImageBitmap(f, { imageOrientation: 'from-image' }), 3200)); } catch { toast('One picture could not be opened'); } } t.value = ''; } else if (t.id === 'pfile' && t.files[0]) { try { still(grab(await createImageBitmap(t.files[0], { imageOrientation: 'from-image' }), 3200)); } catch { toast('That picture could not be opened'); } t.value = ''; } });
// The app itself never zooms. iPhones ignore the page setting for this, so the gestures are stopped here too.
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && !e.target.closest?.('.zoomer')) e.preventDefault(); }, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener('input', e => { if (e.target.id === 'colq') { S.col.q = e.target.value; paint($('#colgrid'), gridHTML()); } });
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.naturalWidth > 2 ? e.target.classList.add('ok') : e.target.remove(); }, true);
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
document.addEventListener('keydown', e => { if (!stack.length) return; if (e.key === 'Escape') return close(); if (e.key === 'Tab') { const f = $$('button,a[href],input,select,textarea', stack.at(-1).el).filter(x => x.offsetParent && !x.disabled); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); } } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (cam.on) { camOff(); if (S.tab === 'scan') render(); } } else if (Date.now() - load.at > 30 * 6e4) load().then(casts); });

const pages = { home, collection, scan, vault, settings };
function render(keep) {
  if (S.tab === 'scan' && keep && cam.on) return;
  const y = scrollY, rails = $$('#view .rail').map(r => r.scrollLeft); paint($('#view'), pages[S.tab]());
  $('#tabs').innerHTML = [['home', 'Home', 'home'], ['collection', 'Collection', 'col'], ['scan', 'Scan', 'scan'], ['vault', 'Grails', 'vault'], ['settings', 'Settings', 'gear']].map(([t, l, i]) => `<button data-act="tab" data-v="${t}" class="${t === 'scan' ? 'mid' : ''}" ${S.tab === t ? 'aria-current="page"' : ''}>${t === 'scan' ? `<span>${I(i)}</span>` : I(i)}${l}</button>`).join('');
  if (keep) { scrollTo(0, y); $$('#view .rail').forEach((r, i) => r.scrollLeft = rails[i] || 0); } else scrollTo(0, 0);
}
function go(t) { if (S.tab === 'scan' && t !== 'scan') camOff(); closeAll(); S.tab = t; render(); if (t === 'scan') setTimeout(() => S.tab === 'scan' && L.warm(), 700); $('#view').focus({ preventScroll: true }); offerUpdate(); }

async function sample() {
  const mk = (series, num, year, pub, grade, x = {}) => ({ id: crypto.randomUUID(), sample: 1, series, num: String(num), year, pub, grade, sales: [], chars: [], added: Date.now(), ...x });
  const asm = SERIES[0], batman = SERIES.find(s => s.name === 'Batman' && s.year === 1940), L = [];
  const g = (n, k) => { const v = VAULT.find(v => v.series === n && v.num === k); return { key: 1, img: v.img, sales: v.sales.map(s => ({ ...s })) }; };
  const on = s => ({ ss: slug(s.name, s.year), syear: s.year });
  L.push(mk('The Amazing Spider-Man', 300, 1988, 'Marvel', 'Raw', { ...g('The Amazing Spider-Man', '300'), ...on(asm) }), mk('The New Mutants', 98, 1991, 'Marvel', 'CGC 9.8', { ...g('The New Mutants', '98'), ...on(SERIES.find(s => s.name === 'The New Mutants')) }), mk('Giant-Size X-Men', 1, 1975, 'Marvel', 'CGC 9.8', { ...g('Giant-Size X-Men', '1'), ...on(SERIES.find(s => s.name === 'Giant-Size X-Men')) }));
  for (const [n, y] of [[298, 1988], [299, 1988], [301, 1988], [302, 1988], [304, 1988], [307, 1988], [312, 1989]]) L.push(mk('The Amazing Spider-Man', n, y, 'Marvel', 'Raw', on(asm)));
  for (const [n, y] of [[404, 1987], [405, 1987], [407, 1987], [428, 1988]]) L.push(mk('Batman', n, y, 'DC', 'Raw', on(batman)));
  for (const i of S.fresh.issues.filter(i => ['X-Men', 'Superman', 'Harley Quinn'].includes(i.series)).slice(0, 3)) L.push(mk(i.series, i.num, 2026, i.pub, 'Raw NM', { img: i.img, cid: i.id, variant: i.series === 'Superman' ? 'Cover B' : '', chars: i.chars }));
  for (const [n, i] of L.entries()) { i.added += n; i.chars = guessChars(i); await db.putItem(i); } S.items.push(...L); await fill(L).catch(() => 0); track(); render(true); toast('Sample comics added');
}
// Give comics typed by hand, or added before their series arrived, the right cover, title and year
async function fill(list) {
  let n = 0;
  for (const i of list) {
    if (i.img && i.cid && i.year) continue;
    // A cover that says "Showcase presents ..." is an issue of Showcase, and a book or facsimile without a date came out when its series did
    if (!i.year && !i.ss && +i.num > 10 && +i.num < 105 && /^showcase presents /i.test(i.series)) { i.series = 'Showcase'; i.year = +i.num < 85 ? 1956 + Math.floor((+i.num - 1) / 6) : 1970; i.ss = 'showcase-1956'; i.syear = 1956; i.redate = 1; }
    // The covers already said Green Lantern Corps from #201, but the series kept its old name until #206
    if (!i.cid && +i.num > 200 && +i.num < 206 && /^(the )?green lantern corps$/i.test(i.series)) { i.series = 'Green Lantern'; i.ss = 'green-lantern-1960'; i.syear = 1960; i.year = 1986; i.redate = 1; }
    if (!i.year && i.syear && (i.book || !i.num || /facsimile/i.test(i.series))) { i.year = i.syear; await db.putItem(i); n++; }
    await build(S.catalog.series); const cur = i.ss && bySlug(i.ss); if (cur && !i.cid && !i.redate && !canHave(cur, i.num)) i.ss = '';
    if (!i.cid && !i.year) { const near = S.items.find(o => o !== i && o.cid && nkey(o.series) === nkey(i.series) && Math.abs(o.num - i.num) < 25); if (near) { i.ss = near.ss; i.syear = near.syear; } }
    if (!i.ss) { const s0 = i.year ? resolve(i.series, i.year) || onlyOne(i.series, i.num) : sameName(i.series).filter(s => canHave(s, i.num)).sort((a, b) => (b.count || 0) - (a.count || 0))[0]; if (!s0) continue; if (i.year && i.year < s0.year) i.year = 0; i.ss = s0.slug; i.syear = s0.year; } else { const now = bySlug(i.ss); if (now && now.slug !== i.ss) i.ss = now.slug; }
    const d = await seriesFile(i.ss), x = d?.issues.find(x => String(x[1]) === String(i.num)); if (!x ) continue; if (i.redate && x[3]) { i.year = 0; delete i.redate; }
    i.cid ||= x[0]; i.name ||= x[2]; i.year ||= +(x[3] || '').slice(0, 4); if (!i.img && x[4]) i.img = d.base + x[4]; await db.putItem(i); n++;
  }
  return n;
}
// The real characters of every comic, one after another in the background. Comic Vine allows about 200 questions an hour.
let casting = 0;
async function casts() {
  if (casting || !connected()) return; const todo = S.items.filter(i => i.cid && !i.full); if (!todo.length) return; casting = todo.length;
  try { let miss = 0; for (const i of todo.slice(0, 170)) {
    if (document.hidden) await new Promise(r => document.addEventListener('visibilitychange', r, { once: true }));
    const d = await issueInfo(i.cid), live = S.items.find(x => x.id === i.id); if (!d?.full) { if (++miss > 2) break; continue; } miss = 0; if (!live) continue;
    live.cast = d.chars; live.teams = d.teams; live.by = d.by; live.about ||= d.about; live.arcs = d.arcs; live.name ||= d.name; live.full = 1; await db.putItem(live).catch(() => {});
    casting--; const f = stack.find(m => m.filters); if (f && document.activeElement?.id !== 'fq' && casting % 5 === 0) f.draw(); await new Promise(r => setTimeout(r, 900));
  } } finally { casting = 0; stack.find(m => m.filters)?.draw(); if (!stack.length && S.tab === 'collection' && document.activeElement?.id !== 'colq') render(true); }
}
// Prices the user typed or worked out before version 20 become "my price", next to what the app says
const TYPED = w => w?.usd > 0 && !w.rough && !w.note && !w.url;
async function tidy() { if (kv.get('v20', 0)) return; for (const i of S.items) if (!i.mine && TYPED(i.worth)) { i.mine = i.worth; i.worth = null; await db.putItem(i).catch(() => {}); } kv.set('v20', 1); }
async function loadMine() { try { S.items = await db.allItems(); Object.entries(await db.allPhotos()).forEach(([k, v]) => photos.set(k, v)); } catch { toast('This browser is blocking storage, so comics will not be saved'); } }
async function load() {
  load.at = Date.now();
  const tick = () => { if (!stack.length && document.activeElement?.id !== 'colq') render(true); };
  local('heat.json', { i: [] }).then(j => { M.setHeat(j); tick(); });
  local('keys.json', { rows: [] }).then(j => { M.setKeys(j.rows); tick(); });
  await Promise.all([rates().then(r => { S.fx = r; }), local('new.json', { issues: [] }).then(j => { S.fresh = { ...j, issues: j.issues.map(i => ({ ...i, cid: i.id, id: undefined, year: +(i.date || '').slice(0, 4) })) }; }), local('catalog.json', { series: [] }).then(j => { S.catalog = { ...j, series: j.series.filter(s => s.name && s.count) }; rebuild(); }), local('grails.json', {}).then(j => { S.grails = j; }), local('coming.json', { items: [] }).then(j => { S.coming = j; }), local('vault-covers.json', {}).then(j => { S.vaultImg = j; })].map(p => p.then(tick)));
  if (await fill(S.items).catch(() => 0)) tick();
  S.news = await news(); S.ready = true; tick(); track();
}
document.documentElement.dataset.look = S.set.look;
await loadMine(); await tidy(); U.start(Promise.resolve()); render(); G.start(); try { localStorage.removeItem('lb.runtry'); } catch { /* private window */ } await load(); casts(); setTimeout(D.run, 20000); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(D.run, 8000); });
// Shows the update bar when a newer version of the app is online. VERSION must match V in sw.js.
// versions.json says which version everybody has (live) and which one is waiting to be tried (test). The administrator gets the waiting one first;
// everybody else gets it as soon as the administrator releases it. That number is kept next to the accounts, so a release works at once.
const VERSION = 'longbox-v46', ME = +VERSION.slice(9);
let nextV = '', nextRun = '';
async function checkVersion() {
  if (document.hidden || !navigator.onLine) return;
  try {
    const get = async f => (await fetch(f + '?t=' + Date.now(), { cache: 'no-store' })), v = await get('versions.json').then(r => r.ok ? r.json() : null).catch(() => null), root = await (await get('sw.js')).text(), live = +/longbox-v(\d+)/.exec(root)[1], test = v?.test > live ? v.test : 0, out = test ? await R.released() : 0;
    Object.assign(R.now, { me: ME, live: Math.max(live, test && out >= test ? test : 0), test, out });
    if (live >= ME && window.bdRun) { localStorage.removeItem('lb.run'); localStorage.removeItem('lb.runtry'); }
    const want = test && (out >= test || R.first()) ? test : live, t = want === live ? root : await (await get(`v${want}/sw.js`)).text(); nextV = want > ME ? 'longbox-v' + want : ''; nextRun = want === live ? '' : 'v' + want;
    const notes = (/^\/\/ NEW: (.+)$/m.exec(t)?.[1] || '').split(' | ').filter(Boolean); $('#up-n').innerHTML = notes.length ? `What's new:<ul>${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : 'A newer version is ready. Your comics stay exactly as they are.';
    // Somebody who is new here starts with the newest released version at once, so nobody can begin in an older one that did not ask for the agreement. Only once, so a bad version can never go round in circles
    if (nextV && G.fresh() && !sessionStorage.getItem('bd.new')) { sessionStorage.setItem('bd.new', '1'); return $('#up-yes').click(); }
    offerUpdate();
  } catch { /* offline */ }
}
// Only on the main page and never over an open form. "Not Now" keeps it away until the app is opened again.
function offerUpdate() { const show = !!nextV && offerUpdate.no !== nextV && S.tab === 'home' && !stack.length; $('#update').hidden = !show; }
$('#up-yes').onclick = e => { e.target.disabled = true; e.target.textContent = 'Updating'; camOff(); try { if (nextRun) { localStorage.setItem('lb.run', nextRun); localStorage.removeItem('lb.runtry'); } else localStorage.removeItem('lb.run'); } catch { /* private window */ } location.reload(); };
$('#up-no').onclick = () => { offerUpdate.no = nextV; offerUpdate(); };
checkVersion(); setInterval(checkVersion, 3 * 6e4); document.addEventListener('visibilitychange', checkVersion);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
