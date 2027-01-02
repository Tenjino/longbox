// Copyright (c) 2026-2027 Matan Adler. All rights reserved.
// Once a day the app goes over the collection by itself: a part of it each day, the comics that were checked longest ago first.
// Every comic's own page in the PriceCharting guide is opened with the user's free Google key. Small changes are saved. Big ones are never saved without asking.
import { lookPrice, pageOpened, finderOn } from './finder.js';
import { appValue, gradeKey } from './value.js';
const PER_DAY = 150, GAP = 7000, WEEK = 7 * 864e5;
export function daily(x) {
  const { S, kv, db, esc, sheet, stack, toast, money, day, cover, nn, ref, render, I } = x, today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const get = () => { const d = kv.get('daily', {}); return { day: '', n: 0, stop: '', log: [], odd: [], ...d }; }, put = d => kv.set('daily', d), on = () => S.set.daily !== 0;
  const able = i => !i.sample && i.num !== '' && i.num != null && !i.book && !/sign(ed|ature)/i.test(`${i.notes || ''} ${i.variant || ''} ${i.grade || ''}`), due = () => S.items.filter(i => able(i) && !(Date.now() - (i.dc || 0) < WEEK)).sort((a, b) => (a.dc || 0) - (b.dc || 0) || (appValue(a, true).usd == null ? 0 : 1) - (appValue(b, true).usd == null ? 0 : 1) || (appValue(b).usd || 0) - (appValue(a).usd || 0));
  const save = i => db.putItem(i).catch(() => {}), worth = (i, r, usd) => ({ usd, src: 'PriceCharting', url: r.pages?.[0]?.url || '', note: r.note || '', date: new Date(r.at).toISOString().slice(0, 10) }), idle = () => !stack.some(m => m.live) && !document.hidden && navigator.onLine;
  const far = (a, b) => Math.abs(a - b) > 4 && (a / b > 2 || b / a > 2);
  let going = false; const first = []; // comics that were just added go before everything else
  const fresh = ids => { first.push(...[].concat(ids)); setTimeout(run, 1200); };
  // What one answer means for one comic
  async function judge(i, r, d) {
    i.dc = Date.now(); i.dcx = ''; const g = gradeKey(i.grade), usd = !r ? null : g === 'Raw' ? r.raw : r.g[(+g).toFixed(1)] || null; if (r) x.keep(i, r);
    d.odd = d.odd.filter(o => o.id !== i.id);
    if (!usd) i.dcx = r ? 'no price for this grade' : 'no page'; else if (r.other) i.dcx = 'special cover';
    else {
      const v = appValue(i), mine = i.mine?.usd > 0 ? i.mine.usd : 0, was = mine || v.usd || 0, real = mine || v.usd && v.kind !== 'guess', line = { id: i.id, old: was, usd, at: Date.now(), mine: mine ? 1 : 0, rough: real ? 0 : 1, w: worth(i, r, usd) };
      if (far(was, usd) && (real || was && Math.abs(was - usd) > 25)) d.odd = [line, ...d.odd].slice(0, 60); // could be a mistake, but whose? The user decides
      else if (!mine && v.kind !== 'sales') { i.worth = line.w; if (Math.abs(was - usd) > Math.max(.5, was * .1)) d.log = [line, ...d.log].slice(0, 80); }
    }
    await save(i);
  }
  async function run() {
    if (going || !on() || !finderOn()) return; going = true; let shut = 0, lazy = 0;
    try {
      for (;;) {
        let d = get(); if (d.day !== today()) { d = { ...d, day: today(), n: 0, stop: '' }; put(d); } const now = first.length ? S.items.find(o => o.id === first[0] && able(o)) : null; if (first.length && !now) { first.shift(); continue; } if (!now && d.n >= PER_DAY || d.stop || !on()) break; const i = now || due()[0]; if (!i) break;
        if (!idle()) { await new Promise(r => setTimeout(r, 5000)); continue; }
        try {
          const r = await lookPrice(i, true), live = S.items.find(o => o.id === i.id); if (now) first.shift(); d = get(); d.n++; if (!r && !pageOpened()) shut++; else shut = 0;
          // Several pages in a row that do not open: something is wrong with the road, not with the comics
          if (shut > 4) { d.stop = 'pages'; for (const o of S.items) if (o.dcx === 'no page' && Date.now() - o.dc < 3e5) { o.dc = 0; await save(o); } } else if (live) await judge(live, r, d);
          put(d); if (live && (now || d.n % 5 === 0)) show();
        } catch (e) { d = get(); if (e.message === 'key') d.stop = 'key'; else if (e.message === 'limit' && e.wait !== 'minute') d.stop = 'limit'; else if (++lazy > 4) break; put(d); if (!d.stop) await new Promise(r => setTimeout(r, 60000)); }
        await new Promise(r => setTimeout(r, x.fast || GAP));
      }
    } finally { going = false; show(); x.track(); }
  }
  const show = () => { stack.find(m => m.daily)?.draw(); stack.find(m => m.issue)?.draw(); if (!stack.length && ['home', 'collection', 'settings'].includes(S.tab) && !/INPUT|SELECT/.test(document.activeElement?.tagName || '')) render(true); };
  const count = () => { const l = S.items.filter(able); return [l.filter(i => Date.now() - (i.dc || 0) < WEEK).length, l.length]; };
  const WHY = { limit: 'Google\'s free questions for today are used up. It goes on tomorrow.', key: 'Google did not accept your key. Look at Photo finder in Settings.', pages: 'The price pages did not open today. It tries again tomorrow.' };
  const row = (o, b) => { const i = S.items.find(i => i.id === o.id); return !i ? '' : `<div class="drow"><button class="mrow" data-act="open" data-ref="${ref(i)}">${cover(i)}<span><b>${esc(i.series)}${nn(i)}</b><small>${o.mine ? 'Your price' : o.rough ? 'My rough guess' : 'Before'} ${o.rough ? '~' : ''}${money(o.old)}</small></span><strong class="num ${o.usd >= o.old ? 'win' : 'lose'}">${money(o.usd)}</strong></button>${b ? `<div class="two"><button class="btn alt" data-act="dkeep" data-v="${o.id}">Keep ${money(o.old)}</button><button class="btn" data-act="dtake" data-v="${o.id}">Use ${money(o.usd)}</button></div>${/^https:/.test(o.w.url) ? `<a class="small" href="${esc(o.w.url)}" target="_blank" rel="noopener">See the page it came from</a>` : ''}` : ''}</div>`; };
  function open() {
    const m = sheet(() => { const d = get(), [n, all] = count(), odd = d.odd.filter(o => S.items.some(i => i.id === o.id)), log = d.log.filter(o => S.items.some(i => i.id === o.id)), sum = log.reduce((t, o) => t + o.usd - o.old, 0);
      return `<p><b class="num">${n}</b> of ${all} comics were checked in the last 7 days.${d.day === today() ? ` Today: <b class="num">${d.n}</b>.` : ''}</p><span class="bar Marvel" style="display:block;margin:10px 0 6px"><i style="width:${all ? n / all * 100 : 0}%"></i></span><p class="soft small">${!finderOn() ? 'Turn on the photo finder in Settings first. The check uses the same free key.' : !on() ? 'The daily check is off. Turn it on in Settings.' : d.stop && d.day === today() ? WHY[d.stop] : going ? 'Checking now, while the app is open.' : n >= all ? 'All done. Each comic is checked again after a week.' : d.n >= PER_DAY && d.day === today() ? `That was it for today. The other ${all - n} are next, tomorrow.` : 'It goes on while the app is open on the home page.'}</p>
      ${odd.length ? `<h3 class="gh">These could be mistakes</h3><p class="soft small">The price guide says something very different. You decide.</p>${odd.map(o => row(o, 1)).join('')}` : ''}${log.length ? `<h3 class="gh">Updated by itself</h3><p class="soft small">Together ${sum >= 0 ? 'up' : 'down'} ${money(Math.abs(sum))}. Green is higher than before, red is lower.</p>${log.slice(0, 40).map(o => row(o)).join('')}` : ''}${!odd.length && !log.length ? '<p class="soft" style="margin-top:14px">Nothing changed yet.</p>' : ''}<p class="soft small" style="margin-top:14px">Prices for ungraded comics are for an average copy. Signed comics, books and special covers are left alone.</p>`; }, { full: true, title: 'Daily price check' });
    m.daily = 1; const end = (id, take) => { const d = get(), o = d.odd.find(o => o.id === id), i = S.items.find(i => i.id === id); d.odd = d.odd.filter(o => o.id !== id); if (o && i) { if (take) { i.worth = o.w; i.mine = null; d.log = [o, ...d.log].slice(0, 80); } else i.mine = { ...(i.mine || i.worth || {}), usd: o.old, note: i.mine?.note || '' }; save(i); } put(d); m.draw(); render(true); x.track(); toast(take ? 'New price saved' : 'Your price stays'); };
    m.act = { dkeep: id => end(id, 0), dtake: id => end(id, 1) };
  }
  // A quiet line on the home page, louder only when something needs a decision
  const note = () => { if (!finderOn() || !on() || !S.items.length) return ''; const d = get(), odd = d.odd.filter(o => S.items.some(i => i.id === o.id)).length, [n, all] = count(); if (!n) return ''; return `<button class="dnote ${odd ? 'hot' : ''}" data-act="daily"><span><b>${odd ? `${odd} ${odd === 1 ? 'price looks' : 'prices look'} wrong` : 'Daily price check'}</b><small>${odd ? 'Tap to decide' : `${n} of ${all} comics checked this week`}</small></span></button>`; };
  const setting = () => `<section><h2>Daily price check</h2><label class="set" style="cursor:pointer"><span>Check my prices every day<small class="soft" style="display:block">Every comic once a week, and new ones right after you add them. Works while the app is open. Needs the photo finder.</small></span><input type="checkbox" data-set="daily" ${on() ? 'checked' : ''} style="width:26px;height:26px"></label><button class="btn alt wide" style="margin-top:14px" data-act="daily">See what it found</button></section>`;
  return { run, fresh, note, setting, act: { daily: open } };
}
