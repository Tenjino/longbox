// Copyright (c) 2026-2027 Matan Adler. All rights reserved.
// The extra tools: fast scan tray, key comics, backup reminder, price list, condition helper, boxes, stats, badges, shop mode, sets, selling, random comic and the poster.
// app.js hands over its own helpers in x, so this file never touches storage or pages in a second way.
import { valueOf, decade, gradeKey } from './value.js';
import { pin } from './badges.js';
import { APP } from './data.js';
import { seriesFile, seriesInfo, issueInfo, search, build, parse, byBarcode, place, bySlug, sameName, canHave } from './find.js';
import { finderOn, identify } from './finder.js';

const ICON = {
  shop: '<path d="M5 9h14l-1 11H6zM9 9V7a3 3 0 0 1 6 0v2"/>', box: '<path d="M4 9h16v11H4zM3 5h18v4H3zM10 13h4"/>', tag: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.5" cy="8.5" r="1.3"/>',
  chart: '<path d="M5 20V11M12 20V4M19 20v-6M3 20h18"/>', star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z"/>', show: '<path d="M5 3h14v18H5zM8 17h8M8 14h8"/><path d="M8 6h8v5H8z"/>',
  dice: '<path d="M4 4h16v16H4z"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01"/>', top: '<path d="M3 20h6v-7H3zM9 20h6V6H9zM15 20h6v-9h-6z"/>', heart: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1.500A4 4 0 0 1 20 9c0 6-8 11-8 11z"/>', down: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

export function more(x) {
  const { S, kv, db, $, esc, nkey, cover, tile, toast, sheet, pop, closeAll, render, money, nn, ref, stack, photos, day, track, field, inp, burst, form, openIssue, openRun, lookup, worthForm, GRADES } = x;
  const label = o => `${o.series}${o.num ? ' #' + o.num : ''}`, usd = i => valueOf(i).usd || 0, sum = l => l.reduce((t, i) => t + usd(i), 0), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const nameKey = t => nkey(t).replace(/^the(?=.{3})/, ''), numKey = n => String(n ?? '').trim().toLowerCase().replace(/^#/, '').replace(/^0+(?=\d)/, '');
  const byNum = (a, b) => parseFloat(a) - parseFloat(b) || String(a).localeCompare(String(b));
  const row = (o, title, text, right = '', act = 'open') => `<button class="mrow" data-act="${act}" data-ref="${ref(o)}">${cover(o)}<span><b>${title}</b><small>${text}</small></span>${right}</button>`;
  const caption = t => `<p class="cap">${t}</p>`;

  /* ---------- key comics ---------- */
  // Known ones that the list from Comic Vine can miss or word badly
  const EXTRA = { 'greenlantern|59|1968': 'First appearance of Guy Gardner', 'showcase|75|1968': 'First appearance of Hawk and Dove', 'showcase|66|1967': "First appearance of B'wana Beast", 'showcasepresentsbwanabeast|66|1967': "First appearance of B'wana Beast", 'deadpool|10|2021': 'First Venomized Jeff the Land Shark', 'avengers|80|2004': 'First appearance of Kelsey Leigh' };
  let byId = new Map(), byName = new Map();
  function setKeys(rows) { byId = new Map(); byName = new Map(); for (const r of rows || []) { byId.set(r[0], r); const k = nameKey(r[1]) + '|' + numKey(r[2]); byName.set(k, [...(byName.get(k) || []), r]); } }
  const and = l => l.length < 2 ? l[0] : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
  const keyRow = o => !o || !o.num || o.book ? null : (o.cid && byId.get(o.cid)) || (o.year ? (byName.get(nameKey(o.series) + '|' + numKey(o.num)) || []).find(r => Math.abs(r[3] - o.year) < 2) : null) || null;
  // First appearances of lesser-known characters count a little in the rough prices
  const heat = new Map(), setHeat = j => { let id = 0; (j.i || []).forEach((d, k) => heat.set(id += d, j.n[k])); }, rowFor = o => keyRow(o) || (o?.cid && !o.book && heat.has(o.cid) ? [o.cid, '', '', 0, [], heat.get(o.cid)] : null);
  // What makes this comic a key, in words, or ''
  function keyOf(o) {
    if (!o || !o.num || o.book || /facsimile|reprint|true believers/i.test(o.series + ' ' + (o.variant || ''))) return ''; const g = x.grailFor(o); if (g?.why) return g.why;
    const n = nameKey(o.series) + '|' + numKey(o.num); for (const y of [0, -1, 1]) { const e = EXTRA[n + '|' + ((o.year || 0) + y)]; if (e) return e; }
    const r = keyRow(o);
    return r ? `First appearance of ${and(r[4].slice(0, 3))}` : '';
  }
  const keyBox = o => { const k = keyOf(o); return k ? `<div class="keybox" role="status">${burst('KEY', 'kb')}<b>${esc(k)}</b><span>Keep it safe and check its price.</span></div>` : ''; };

  /* ---------- wish list ---------- */
  const wishes = () => kv.get('wish', []), isWish = (w, o) => nameKey(w.series) === nameKey(o.series) && numKey(w.num) === numKey(o.num) && (!w.year || !o.year || Math.abs(w.year - o.year) < 2);
  const wanted = o => wishes().some(w => isWish(w, o));
  function wish(o) { const l = wishes(); if (wanted(o)) { kv.set('wish', l.filter(w => !isWish(w, o))); toast('Taken off your wish list'); } else { kv.set('wish', [...l, { series: o.series, num: String(o.num), year: o.year || 0, pub: o.pub || '', img: o.img || '', cid: o.cid || 0, ss: o.ss || '', syear: o.syear || 0, chars: o.chars || [] }]); toast(`${label(o)} is on your wish list`); } stack.at(-1)?.draw?.(); if (!stack.length) render(true); }
  // A comic that was wished for and is now owned leaves the list by itself
  function gotIt(o) { const l = wishes(), left = l.filter(w => !isWish(w, o)); if (left.length < l.length) kv.set('wish', left); }
  const wishBtn = o => `<button class="btn alt" data-act="wish" data-ref="${ref(o)}">${ic('heart')}${wanted(o) ? 'On your wish list' : 'I want this one'}</button>`;

  /* ---------- boxes ---------- */
  const boxNames = () => [...new Set([...kv.get('boxes', []), ...S.items.map(i => i.box).filter(Boolean)])];
  const addBox = n => { n = n.trim().slice(0, 40); if (n && !boxNames().includes(n)) kv.set('boxes', [...boxNames(), n]); return n; };
  const boxInput = v => field('f-box', 'Box', `${inp('f-box', v ?? '', 'list="boxlist" autocomplete="off" placeholder="Which box is it in?"')}<datalist id="boxlist">${boxNames().map(b => `<option value="${esc(b)}">`).join('')}</datalist>`);
  function boxes() {
    const m = sheet(() => { const l = boxNames(), none = S.items.filter(i => !i.box); return `${l.length ? '' : '<p style="margin-bottom:14px">Give your boxes names, then say which comics are inside. Later you can look up any comic and see where it is.</p>'}<div class="boxes">${l.map((b, n) => { const c = S.items.filter(i => i.box === b); return `<button data-act="openbox" data-v="${esc(b)}" class="bx b${n % 4}"><b>${esc(b)}</b><span>${plural(c.length, 'comic')}${c.length ? `, about ${money(sum(c))}` : ''}</span></button>`; }).join('')}${none.length ? `<button data-act="openbox" data-v="" class="bx none"><b>No box yet</b><span>${plural(none.length, 'comic')}</span></button>` : ''}</div>${field('nb', 'New box', inp('nb', '', 'placeholder="Box 1" maxlength="40"'))}<button class="btn wide" style="margin-top:12px" data-act="newbox">Add this box</button>`; }, { full: true, title: 'My boxes' });
    m.act = { openbox: v => oneBox(v), newbox: () => { const n = addBox($('#nb', m.el).value); if (!n) return toast('Type a name for the box'); m.draw(); toast(`${n} added`); } };
  }
  function oneBox(b) {
    const m = sheet(() => { const c = S.items.filter(i => (i.box || '') === b).sort((p, q) => p.series.localeCompare(q.series) || byNum(p.num, q.num)); return `<p class="num" style="font-size:18px"><b>${c.length}</b> ${c.length === 1 ? 'comic' : 'comics'}${c.length ? `, worth about <b>${money(sum(c))}</b>` : ''}</p>${b ? `<div class="two" style="margin:14px 0 18px"><button class="btn" data-act="fillbox">Put comics in</button><button class="btn alt" data-act="editbox">Rename or remove</button></div>` : '<p class="soft" style="margin:6px 0 16px">Open a box and tap "Put comics in" to move these.</p>'}${c.length ? `<div class="grid" style="--cols:${S.set.cols}">${c.slice(0, 200).map(i => tile(i, { label: esc(label(i)) })).join('')}</div>` : caption('This box is empty.')}`; }, { full: true, title: b || 'No box yet' });
    m.act = { fillbox: () => pickFor(b, m), editbox: () => editBox(b, m) };
  }
  function editBox(b, back) {
    const m = sheet(() => `${field('rb', 'Name', inp('rb', b, 'maxlength="40"'))}<button class="btn wide" style="margin-top:14px" data-act="ren">Save the name</button><button class="btn danger wide" data-act="del">Remove this box</button><p class="soft small">Removing a box never deletes the comics. They go back to "No box yet".</p>`, { title: 'Box name' });
    const change = async to => { for (const i of S.items.filter(i => i.box === b)) { i.box = to; await db.putItem(i); } kv.set('boxes', [...new Set(kv.get('boxes', []).map(n => n === b ? to : n).filter(Boolean))]); pop(); pop(); stack.at(-1)?.draw(); };
    m.act = { ren: async () => { const n = $('#rb', m.el).value.trim(); if (!n) return toast('Type a name for the box'); if (n !== b && boxNames().includes(n)) return toast('You already have a box with that name'); await change(n); toast('Name saved'); }, del: async () => { await change(''); toast('Box removed'); } };
  }
  function pickFor(b, back) {
    const on = new Set(); let q = ''; const list = () => S.items.filter(i => (i.box || '') !== b && (!q || label(i).toLowerCase().includes(q))).sort((p, r) => (p.box ? 1 : 0) - (r.box ? 1 : 0) || p.series.localeCompare(r.series) || byNum(p.num, r.num));
    const body = () => { const l = list(); return l.length ? `<button class="btn alt wide" data-act="allin">${l.every(i => on.has(i.id)) ? 'Untick all' : `Tick all ${l.length}`}</button>${l.slice(0, 400).map(i => `<label class="mrow pickb"><input type="checkbox" value="${i.id}" ${on.has(i.id) ? 'checked' : ''}>${cover(i)}<span><b>${esc(label(i))}</b><small>${esc(i.box ? 'Now in ' + i.box : 'No box yet')}</small></span></label>`).join('')}` : caption('Nothing to move.'); };
    const m = sheet(() => `<label class="search">${x.I('find')}<input id="bq" type="search" placeholder="Search your comics" aria-label="Search your comics" value="${esc(q)}"></label><div id="bl" style="margin-top:12px">${body()}</div><div class="stick"><button class="btn wide" data-act="put">Put ${on.size} in ${esc(b)}</button></div>`, { full: true, title: 'Put comics in ' + b });
    const btn = () => $('[data-act=put]', m.el).textContent = `Put ${on.size} in ${b}`;
    m.el.addEventListener('change', e => { if (e.target.type === 'checkbox') { e.target.checked ? on.add(e.target.value) : on.delete(e.target.value); btn(); } });
    m.el.addEventListener('input', e => { if (e.target.id === 'bq') { q = e.target.value.toLowerCase().trim(); $('#bl', m.el).innerHTML = body(); } });
    m.act = { allin: () => { const l = list(), all = l.every(i => on.has(i.id)); l.forEach(i => all ? on.delete(i.id) : on.add(i.id)); $('#bl', m.el).innerHTML = body(); btn(); }, put: async () => { if (!on.size) return toast('Tick at least one comic'); for (const i of S.items.filter(i => on.has(i.id))) { i.box = b; await db.putItem(i); } kv.set('lastbox', b); pop(); back.draw(); toast(`${plural(on.size, 'comic')} moved to ${b}`); } };
  }

  /* ---------- fast scan ---------- */
  let tray = kv.get('tray', []), queue = Promise.resolve(), waiting = 0, sound;
  // Photos in the tray are kept on the phone too, so an unknown comic can still be recognized after a restart
  const snaps = { get: id => photos.get('tray-' + id), set: (id, p) => { photos.set('tray-' + id, p); db.putPhoto('tray-' + id, p).catch(() => {}); }, delete: id => { if (photos.delete('tray-' + id)) db.delItem('tray-' + id).catch(() => {}); }, clear: () => tray.forEach(t => snaps.delete(t.id)) };
  const trayLen = () => tray.length + waiting;
  const saveTray = () => { kv.set('tray', tray); drawTray(); };
  const drawTray = () => { const e = $('#traybar'); if (e) { e.innerHTML = trayBar(); e.hidden = !S.fast && !trayLen(); } stack.find(m => m.tray)?.draw(); };
  const again = o => { const n = numKey(o.num), k = nameKey(o.series); return x.doubles(o).length > 0 || tray.some(t => t.o && t.o !== o && !t.need && nameKey(t.o.series) === k && numKey(t.o.num) === n && (t.o.ss === o.ss || !t.o.year || !o.year || Math.abs(t.o.year - o.year) < 2)); };
  function beep(kind) { try { sound ??= new (window.AudioContext || window.webkitAudioContext)(); sound.resume?.(); const t = sound.currentTime; (kind === 'key' ? [660, 880, 1175] : kind === 'ask' ? [330] : [880]).forEach((f, n) => { const o = sound.createOscillator(), g = sound.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.12, t + n * .1); g.gain.exponentialRampToValueAtTime(.001, t + n * .1 + .12); o.connect(g).connect(sound.destination); o.start(t + n * .1); o.stop(t + n * .1 + .13); }); } catch { /* no sound */ } navigator.vibrate?.(kind === 'ask' ? [40, 60, 40] : 50); }
  // Everything the library knows about one issue
  async function details(s, num, extra = {}) {
    const o = { series: s.name, pub: s.pub, ss: s.slug, syear: s.year, num: String(num ?? ''), chars: s.chars || [], ...extra }, d = await seriesFile(s.slug).catch(() => null), hit = d?.issues.filter(i => String(i[1]) === String(num ?? '')) || [], i = hit.length === 1 || num ? hit[0] : null;
    if (i) Object.assign(o, { cid: i[0] || undefined, name: i[2], year: +(i[3] || '').slice(0, 4) || o.year || 0, img: i[4] ? d.base + i[4] : '' }); else if (!num) o.year ||= s.year;
    if (!num) o.book = 1; return o;
  }
  const words = b => [b.cover > 1 ? `Cover ${b.cover}` : '', b.printing > 1 ? `Printing ${b.printing}` : ''].filter(Boolean).join(', ');
  // Barcode to tray entry: a sure comic, or one with a reason why it needs a look
  async function fromCode(b) {
    await build(S.catalog.series).catch(() => {}); const list = await byBarcode(b).catch(() => []), k = kv.get('upc', {})[b.upc], extra = { variant: words(b), upc: b.upc };
    if (list.length === 1 && (list[0].num || b.num || b.book)) return { o: await details(list[0].s, list[0].num || b.num || '', extra), exact: list.exact || b.book };
    if (k?.ss && b.num && bySlug(k.ss)) return { o: await details(bySlug(k.ss), b.num, extra) };
    if (list.length) return { need: list.length > 1 ? 'More than one comic uses this barcode' : 'Type the issue number', pre: { hits: [...new Set(list.map(l => l.s.slug))], num: b.num || '', upc: b.upc, variant: words(b) } };
    return { need: 'This barcode is not in the library', pre: { num: b.num || '', pub: b.pub, upc: b.upc, variant: words(b) } };
  }
  function toTray(e, photo) {
    const t = { id: 't' + Date.now() + Math.random().toString(36).slice(2, 6), ...e }; if (photo) snaps.set(t.id, photo); if (t.o) { t.o.grade ||= 'Raw'; t.twin = again(t.o); }
    tray.unshift(t); const k = t.o && !t.need ? keyOf(t.o) : ''; beep(t.need ? 'ask' : k ? 'key' : 'ok'); saveTray(); x.say(t.need ? 'Needs a look later. Keep going.' : `${label(t.o)}${k ? ' is a key comic!' : t.twin ? ', you already have it' : ''}`); return t;
  }
  const fastCode = async (b, photo) => { const e = await fromCode(b); return toTray(e, e.need ? photo : null); };
  // Photos are worked through one after the other, so the user can keep shooting
  function fastPhoto(canvas) {
    waiting++; drawTray(); const photo = x.grab(canvas, 900).toDataURL('image/jpeg', .82);
    queue = queue.then(async () => {
      try {
        let b = null; try { b = await x.readBarcode(canvas, x.grab(canvas, 1800)); } catch { /* try the picture */ }
        const e = b ? await fromCode(b) : null; if (e?.o) return toTray(e, photo);
        if (finderOn()) { const a = await identify(photo).catch(() => null); if (a) { await build(S.catalog.series).catch(() => {}); const { sure, list, num, variant, upc, doubt } = await place(a), extra = { grade: a.grade ? 'CGC ' + (+a.grade).toFixed(1) : 'Raw', variant: variant || a.variant, year: a.year, upc: upc || b?.upc }; return toTray(sure ? { o: await details(list[0], num, extra), ...(doubt ? { chk: 1 } : {}) } : { need: 'Check the name', o: { series: a.name, num: a.num, pub: a.pub, book: a.num ? 0 : 1, ...extra } }, photo); } }
        toTray(e || { need: 'Could not read this one', pre: {} }, photo);
      } catch { toTray({ need: 'Could not read this one', pre: {} }, photo); } finally { waiting--; drawTray(); }
    }); return queue;
  }
  const ready = () => tray.filter(t => !t.need && !t.chk && (!t.twin || t.keep));
  const trayBar = () => { const n = tray.length, k = tray.filter(t => t.need).length; return `<button class="traybar" data-act="tray" ${n ? '' : 'disabled'}><span class="tnum">${n}</span><span><b>${n === 1 ? 'comic' : 'comics'} in the tray</b><small>${waiting ? `Reading ${plural(waiting, 'photo')}` : n ? k ? `${k} need${k === 1 ? 's' : ''} a look` : 'Tap to check and add them' : 'Scan one after the other'}</small></span><span class="fan3">${tray.slice(0, 4).map(t => cover(t.o ? { ...t.o, img: t.o.img || snaps.get(t.id) } : { series: '?', num: '', img: snaps.get(t.id) })).join('')}</span></button>`; };
  function openTray() {
    const m = sheet(() => {
      const need = tray.filter(t => t.need), doubt = tray.filter(t => !t.need && t.chk), twin = tray.filter(t => !t.need && !t.chk && t.twin), fine = tray.filter(t => !t.need && !t.chk && !t.twin), go = ready().length;
      const one = t => `<div class="mrow t${t.o?.img && snaps.get(t.id) ? ' two' : ''}">${t.o?.img && snaps.get(t.id) ? `<span class="cv seen"><img src="${snaps.get(t.id)}" alt="What the camera saw"></span>` : ''}${cover(t.o ? { ...t.o, img: t.o.img || snaps.get(t.id) } : { series: '?', num: t.pre?.num || '', img: snaps.get(t.id) })}<button data-act="tfix" data-v="${t.id}"><b>${t.o ? esc(label(t.o)) : 'Unknown comic'}</b><small>${esc(t.need || [t.o.year, t.o.variant, t.o.grade !== 'Raw' ? t.o.grade : ''].filter(Boolean).join(', ') || t.o.pub || '')}</small>${!t.need && keyOf(t.o) ? `<small class="iskey">Key: ${esc(keyOf(t.o))}</small>` : ''}</button>${t.need ? `<button class="mini" data-act="tfix" data-v="${t.id}">Fix</button>` : t.chk ? `<button class="mini on" data-act="tyes" data-v="${t.id}">Yes</button>` : t.twin ? `<button class="mini ${t.keep ? 'on' : ''}" data-act="tkeep" data-v="${t.id}">${t.keep ? 'Adding' : 'Add too'}</button>` : ''}<button class="icon" data-act="tdel" data-v="${t.id}" aria-label="Remove from the tray">${x.I('x')}</button></div>`;
      return `${waiting ? caption(`Still reading ${plural(waiting, 'photo')}`) : ''}${need.length ? `<h3 class="gh">Need a look</h3>${need.map(one).join('')}` : ''}${doubt.length ? `<h3 class="gh">Is this right?</h3><p class="soft small">The left picture is your comic, the right one is what I think it is. Tap Yes if they are the same, tap the name to fix it, or X to throw it out.</p>${doubt.map(one).join('')}${doubt.length > 2 ? `<button class="btn alt wide" data-act="tyesall" style="margin:8px 0 4px">Yes to all ${doubt.length}</button>` : ''}` : ''}${twin.length ? `<h3 class="gh">Already yours, or twice in the tray</h3><p class="soft small">They are left out, unless you tap "Add too".</p>${twin.map(one).join('')}` : ''}${fine.length ? `<h3 class="gh">Ready</h3>${fine.map(one).join('')}` : ''}${tray.length ? `<div style="margin-top:8px">${field('tbox', 'Put them in a box', `${inp('tbox', kv.get('lastbox', ''), 'list="tboxes" autocomplete="off" placeholder="No box"')}<datalist id="tboxes">${boxNames().map(b => `<option value="${esc(b)}">`).join('')}</datalist>`)}</div><div class="stick"><button class="btn wide" data-act="tadd" ${go ? '' : 'disabled'}>${go ? `Add ${plural(go, 'comic')} to my collection` : need.length || doubt.length ? 'Check the ones above first' : 'Nothing new to add'}</button></div><button class="btn danger wide" data-act="tclear">Empty the tray</button>` : caption('The tray is empty.')}`;
    }, { full: true, title: 'Scan tray' });
    m.tray = 1; const at = id => tray.find(t => t.id === id);
    m.el.addEventListener('change', e => { if (e.target.id === 'tbox') kv.set('lastbox', e.target.value.trim()); });
    m.act = {
      tyes: v => { delete at(v).chk; saveTray(); }, tyesall: () => { for (const t of tray) delete t.chk; saveTray(); },
      tkeep: v => { const t = at(v); t.keep = !t.keep; saveTray(); }, tdel: v => { tray = tray.filter(t => t.id !== v); snaps.delete(v); saveTray(); },
      tclear: () => x.ask('Empty the tray?', `${plural(tray.length, 'scanned comic')} will be thrown away. Your collection is not touched.`, 'Empty it', () => { snaps.clear(); tray = []; saveTray(); if (stack.at(-1)?.tray) pop(); }),
      tfix: v => { const t = at(v), photo = snaps.get(v); if (t.o && !t.pre) return form({ ...t.o, tray: v }, photo); const p = t.pre || {}; lookup({ ...p, hits: p.hits?.map(bySlug).filter(Boolean) || null, tray: v, note: t.need + '. Pick the series, or type its name.' }, photo); },
      tadd: async () => {
        const box = addBox($('#tbox', m.el).value) || ''; if (box) kv.set('lastbox', box); const go = ready(), ids = []; $('[data-act=tadd]', m.el).disabled = true; let n = 0, keys = 0;
        for (const t of go) { const it = x.fresh({ ...t.o, box, tray: undefined }); try { await db.putItem(it); const ph = snaps.get(t.id); if (ph && !it.img) { await db.putPhoto(it.id, ph); photos.set(it.id, ph); } } catch { toast('Could not save. Your phone storage may be full.'); break; } S.items.push(it); ids.push(it.id); gotIt(it); x.learn(it, t.o.upc); if (keyOf(it)) keys++; n++; tray = tray.filter(y => y !== t); snaps.delete(t.id); }
        x.price(ids); kv.set('tray', tray); track(); closeAll(); render(); if (!tray.length) x.go('collection'); toast(`${plural(n, 'comic')} added${keys ? `, ${keys} of them key` : ''}`); setTimeout(newBadges, 3000);
      },
    };
  }
  const fromTray = id => { if (id) snaps.delete(id); tray = id ? tray.filter(t => t.id !== id) : []; kv.set('tray', tray); };

  /* ---------- backup reminder ---------- */
  function backupNote() {
    const at = kv.get('backupAt', 0), n = S.items.filter(i => !i.sample && (i.added || 0) > at).length, d = (Date.now() - at) / 864e5; if (Date.now() < kv.get('backupLater', 0) || !(n >= 25 || (n && at && d > 14))) return '';
    return `<div class="note"><b>${!at ? 'Time to save a backup' : `${plural(n, 'new comic')} ${n === 1 ? "isn't" : "aren't"} backed up`}</b><p>Your comics are saved only on this phone.${at ? ` Last backup: ${day(new Date(at).toISOString())}.` : ''}</p><div class="two"><button class="btn" data-act="backup">${ic('down')}Back up now</button><button class="btn alt" data-act="blater">Later</button></div></div>`;
  }

  /* ---------- prices worth checking ---------- */
  const need = i => { const k = keyOf(i), y = i.year || 0; return (k ? 60 : 0) + (gradeKey(i.grade) !== 'Raw' ? 45 : 0) + (y && y < 1985 ? 30 + Math.min(40, 1985 - y) : 0) + (/sign/i.test((i.notes || '') + (i.variant || '')) ? 25 : 0) + (String(i.num) === '1' ? 14 : 0) + (i.variant ? 7 : 0) + Math.min(30, (valueOf(i).usd || 4) * .7); };
  const why = i => [keyOf(i), gradeKey(i.grade) !== 'Raw' ? i.grade : '', i.year && i.year < 1985 ? `Old comic, ${i.year}` : '', String(i.num) === '1' ? 'First issue' : '', i.variant].filter(Boolean)[0] || String(i.year || '');
  function prices() {
    let limit = 15; const m = sheet(() => { const l = S.items.filter(i => valueOf(i, true).usd == null).map(i => [need(i), i]).sort((a, b) => b[0] - a[0]).map(a => a[1]), big = l.filter(i => need(i) > 18), done = S.items.length - l.length;
      return `<p><b class="num">${done}</b> of ${S.items.length} comics have a checked price. Start at the top: those can change your total the most.</p><span class="bar Marvel" style="display:block;margin:10px 0 6px"><i style="width:${S.items.length ? done / S.items.length * 100 : 0}%"></i></span>${l.slice(0, limit).map(i => row(i, esc(label(i)), esc(why(i)), `<span class="mini">${valueOf(i).usd ? '~' + money(valueOf(i).usd) : 'Check'}</span>`, 'pr')).join('')}${l.length > limit ? '<button class="btn alt wide" style="margin-top:14px" data-act="pmore2">Show more</button>' : ''}${l.length ? caption(big.length ? `About ${big.length} of these really matter. The rest are ordinary comics, usually worth a few dollars.` : 'Only ordinary comics are left. A guess is fine for those.') : caption('Every comic has a checked price. Well done!')}`; }, { full: true, title: 'Prices to check' });
    m.act = { pr: (_, i) => worthForm(i), pmore2: () => { limit += 30; m.draw(); } };
  }

  /* ---------- condition helper ---------- */
  const FLAWS = [['Small marks along the spine', 8], ['Worn corners or a small crease', 6], ['A big crease across the cover', 4], ['Yellow, faded or dirty', 4.5], ['Writing or a drawing on the cover', 3.5], ['Stains or water marks', 3], ['Tears or a small missing piece', 2.5], ['The cover or a page is loose', 2], ['A page or a big piece is missing', .5]];
  const WORTH = { 'Raw NM': 1.6, 'Raw VF': 1.25, 'Raw FN': 1, 'Raw VG': .8, 'Raw G': .55, 'Raw Fair': .35, 'Raw Poor': .2 }, NAMES = { 'Raw NM': 'Near Mint', 'Raw VF': 'Very Fine', 'Raw FN': 'Fine', 'Raw VG': 'Very Good', 'Raw G': 'Good', 'Raw Fair': 'Fair', 'Raw Poor': 'Poor' };
  const judge = on => { if (!on.length) return [9.2, 'Raw NM']; const l = on.map(n => FLAWS[n][1]), g = Math.max(.5, Math.min(...l) - Math.min(1.5, (l.length - 1) * .5)); return [g, g >= 9 ? 'Raw NM' : g >= 7.5 ? 'Raw VF' : g >= 5.5 ? 'Raw FN' : g >= 3.5 ? 'Raw VG' : g >= 1.8 ? 'Raw G' : g >= 1 ? 'Raw Fair' : 'Raw Poor']; };
  function condition(o, use) {
    let on = []; const m = sheet(() => { const [g, name] = judge(on), v = o.worth?.usd, f = v ? v * WORTH[name] / (WORTH[o.grade] || 1) : 0, dif = f && Math.abs(f - v) / v > .04;
      return `<p>Look at the front, the back and the spine. Tick everything you see.</p><div class="flaws">${FLAWS.map(([t], n) => `<button data-act="flaw" data-v="${n}" aria-pressed="${on.includes(n)}">${t}</button>`).join('')}</div><div class="scale2"><i style="left:${g * 10}%"></i></div><div class="verdict"><b>${NAMES[name]}</b><span>around ${g.toFixed(1)} out of 10</span>${dif ? `<p>In this condition it's worth about <b>${money(f)}</b> instead of ${money(v)}.</p>` : ''}</div><button class="btn wide" style="margin-top:14px" data-act="usec">Use this condition</button>${dif ? '<button class="btn alt wide" style="margin-top:10px" data-act="usecp">Use it and change the price too</button>' : ''}<p class="soft small" style="margin-top:12px">This is a helpful guess, not an official grade. Never clean or erase anything on an old comic, it can lower the price.</p>`; }, { full: true, title: 'What condition is it in?' });
    const done = p => { const [, name] = judge(on), v = o.worth?.usd; pop(); use(name, p && v ? { ...o.worth, usd: Math.round(v * WORTH[name] / (WORTH[o.grade] || 1) * 100) / 100, rough: 1, note: 'Guess, after looking at its condition. ' + (o.worth.note || '') } : null); };
    m.act = { flaw: v => { on = on.includes(+v) ? on.filter(n => n !== +v) : [...on, +v]; const y = $('.sheet', m.el).scrollTop; m.draw(); $('.sheet', m.el).scrollTop = y; }, usec: () => done(false), usecp: () => done(true) };
  }

  /* ---------- shop mode ---------- */
  function shop() {
    let q = '', cur = null; const own1 = k => S.items.find(i => nameKey(i.series) === k)?.series, mine = (n, num) => S.items.filter(i => nameKey(i.series) === nameKey(n) && (!num || numKey(i.num) === numKey(num)));
    const answer = () => {
      const p = parse(q), t = p.name.trim(); if (t.length < 2) return ''; const names = new Map(), all = [...S.items.filter(i => nameKey(i.series).includes(nameKey(t))).map(i => i.series), ...search(t).slice(0, 14).map(s => s.name)]; for (const n of all) if (!names.has(nameKey(n))) names.set(nameKey(n), n);
      // What the user owns comes before the library, but only when the typed words start a word in its name
      const tk = nameKey(t), words2 = t.toLowerCase().replace(/^the /, ''), starts = n => new RegExp('(^|[^a-z0-9])' + words2.replace(/[^a-z0-9\u0080-\uffff]+/g, '[^a-z0-9]*')).test(n.toLowerCase()), like = S.items.filter(i => nameKey(i.series) !== tk && starts(i.series));
      const best = own1(tk) || (p.num ? names.get(tk) : null) || (like.length ? like.sort((a, b) => mine(b.series).length - mine(a.series).length)[0].series : names.get(tk)) || search(t)[0]?.name; if (!best) return caption('No series with that name. Check the spelling.');
      const own = mine(best), hit = p.num ? mine(best, p.num).filter(i => !p.year || !i.year || Math.abs(i.year - p.year) < 2) : [], nums = [...new Set(own.map(i => String(i.num)))].sort(byNum), close = p.num && !hit.length ? like.filter(i => nameKey(i.series) !== nameKey(best) && nameKey(i.series).startsWith(tk) && numKey(i.num) === numKey(p.num)) : [], runs = p.num ? sameName(best).filter(s => canHave(s, p.num)).length : 0, s = sameName(best).filter(s => canHave(s, p.num) && (!p.year || Math.abs(s.year - p.year) < 9)).sort((a, b) => (own.some(i => i.ss === b.slug) ? 1 : 0) - (own.some(i => i.ss === a.slug) ? 1 : 0) || b.count - a.count)[0], want = { series: best, num: p.num, pub: s?.pub || own[0]?.pub || '', year: p.year || 0, ss: s?.slug || '', syear: s?.year || 0 };
      cur = want; const add = wanted(want) ? caption('It is on your wish list.') : `<button class="btn alt wide" style="margin-top:12px" data-act="swish">${ic('heart')}Put it on my wish list</button>`;
      const others = [...names.values()].filter(n => n !== best).slice(0, 5).map(n => `<button class="chip" data-act="sq" data-v="${esc(n + (p.num ? ' ' + p.num : ''))}">${esc(n)}</button>`).join('');
      const list = own.length ? `<p style="margin-top:12px">You own ${esc(best)} <b>${nums.map(n => n ? '#' + esc(n) : 'book').join(', ')}</b></p>` : '';
      return `${p.num ? hit.length ? `<div class="answer have" role="status"><b>YOU HAVE IT</b><span>${esc(label(hit[0]))}${hit[0].year ? `, ${hit[0].year}` : ''}, ${esc(hit[0].grade || 'Raw')}${hit[0].box ? `, in ${esc(hit[0].box)}` : ''}</span></div>${hit.map(i => row(i, esc(label(i)), esc([i.year, i.variant || 'Standard cover'].filter(Boolean).join(', ')))).join('')}${runs > 1 && hit[0].year ? caption(`More than one ${esc(best)} #${esc(p.num)} exists. Check that the one in your hand is from ${hit[0].year}.`) : ''}` : close.length ? `<div class="answer maybe" role="status"><b>LOOK CLOSELY</b><span>You have ${esc(label(close[0]))}. Is it the same one?</span></div>${close.map(i => row(i, esc(label(i)), esc([i.year, i.variant || 'Standard cover'].filter(Boolean).join(', ')))).join('')}${caption(`If it is a different comic, you need it: ${esc(best)} #${esc(p.num)}.`)}${add}` : `<div class="answer need" role="status"><b>YOU NEED IT</b><span>${esc(best)} #${esc(p.num)}${own.length ? `. You have ${plural(own.length, 'other')} from this series` : ''}</span></div>${add}` : `<div class="answer ask"><b>${esc(best)}</b><span>${own.length ? `You have ${plural(own.length, 'comic')}` : 'None in your collection yet'}. Add a number to check one.</span></div>`}${list}${others ? `<p class="soft small" style="margin-top:14px">Did you mean</p><div class="chips wrap">${others}</div>` : ''}`; };
    let last = null; const m = sheet(() => { const w = wishes(); return `<label class="search">${x.I('find')}<input id="sq" type="search" placeholder="Toxin 3" aria-label="Series and issue number" value="${esc(q)}" autocomplete="off"></label><div id="sa">${answer()}</div><section><h2>My wish list</h2>${w.length ? w.map((o, n) => `<div class="mrow t">${cover(o)}<span><b>${esc(label(o))}</b><small>${esc([o.pub, o.year || ''].filter(Boolean).join(', '))}</small></span><button class="mini" data-act="bought" data-v="${n}">Got it</button><button class="icon" data-act="unwish" data-v="${n}" aria-label="Take off the list">${x.I('x')}</button></div>`).join('') : '<p class="soft" style="margin-top:4px">Empty. Tap "I want this one" on any comic you don\'t own.</p>'}</section><p class="soft small" style="margin-top:18px">Works without internet too.</p>`; }, { full: true, title: 'Shop mode' });
    const show = () => { $('#sa', m.el).innerHTML = answer(); };
    m.el.addEventListener('input', e => { if (e.target.id === 'sq') { q = e.target.value; show(); } }); build(S.catalog.series).then(() => stack.includes(m) && show()).catch(() => {});
    m.act = { sq: v => { q = v; $('#sq', m.el).value = v; show(); }, unwish: v => wish(wishes()[v]), bought: v => form({ ...wishes()[v], grade: 'Raw' }),
      swish: async () => { const w = cur; if (!w) return; const b = bySlug(w.ss); wish(b ? await details(b, w.num) : w); } };
  }

  /* ---------- new issues of owned series ---------- */
  function forYou() {
    const own = new Map(); for (const i of S.items) if (!i.book) { const k = nameKey(i.series); own.set(k, [...(own.get(k) || []), i]); }
    const l = S.fresh.issues.filter(i => own.has(nameKey(i.series))); if (!l.length) return '';
    const now = (i, o) => o.some(y => (y.year || 0) > (i.year || new Date().getFullYear()) - 3); l.sort((a, b) => now(b, own.get(nameKey(b.series))) - now(a, own.get(nameKey(a.series))));
    return `<section><div class="sh"><h2>New in your series</h2></div><div class="rail">${l.map(i => { const o = own.get(nameKey(i.series)), have = o.some(y => numKey(y.num) === numKey(i.num) && Math.abs((y.year || 0) - (i.year || 0)) < 2); return tile(i, { sticker: false, label: `${esc(i.series)}${nn(i)}<small>${have ? 'You have it' : wanted(i) ? 'On your wish list' : now(i, o) ? `You own ${plural(o.length, 'issue')}` : `You own ${o.length} older one${o.length === 1 ? '' : 's'}`}</small>` }); }).join('')}</div></section>`;
  }

  /* ---------- almost complete ---------- */
  let sets = null, setsKey = '';
  function almost() {
    const key = S.items.length + '|' + S.items.map(i => i.num).join('') + S.catalog.series.length; if (key !== setsKey) { setsKey = key; sets = null; findSets(key); } if (!sets) return '';
    const near = sets.filter(s => s.miss.length), full = sets.filter(s => !s.miss.length);
    const strip = s => `<div class="set2">${s.all.slice(0, 12).map(n => { const i = s.items.find(i => String(i.num) === n); return i ? cover(i) : `<span class="gone">${cover({ series: s.series, num: n, pub: s.pub, year: s.year, img: s.img[n] || '' })}</span>`; }).join('')}</div>`;
    return near.length || full.length ? `<section style="margin-top:20px">${near.length ? `<h2>Almost complete</h2>${near.slice(0, 5).map(s => `<div class="setc"><button data-act="run" data-ref="${ref({ k: s.k, series: s.series, pub: s.pub, total: s.all.length, syear: s.year })}"><b>${esc(s.series)}</b><small>${s.miss.length === 1 ? `Only #${esc(s.miss[0])} is missing` : `#${s.miss.map(esc).join(', #').replace(/, (#[^,]*)$/, ' and $1')} are missing`}</small>${strip(s)}</button><div class="chips wrap">${s.miss.map(n => { const o = s.make(n); return `<button class="chip" data-act="wish" data-ref="${ref(o)}" aria-pressed="${wanted(o)}">${wanted(o) ? 'On my wish list' : 'I want'} #${esc(n)}</button>`; }).join('')}</div></div>`).join('')}` : ''}${full.length ? `<h2 style="margin-top:22px">Complete sets</h2>${full.map(s => `<button class="setc done" data-act="run" data-ref="${ref({ k: s.k, series: s.series, pub: s.pub, total: s.all.length, syear: s.year })}">${burst('✓', 'ok')}<span><b>${esc(s.series)}</b><small>All ${s.all.length} issues</small></span></button>`).join('')}` : ''}<h2 style="margin-top:26px">All my series</h2></section>` : '';
  }
  async function findSets(key) {
    await build(S.catalog.series).catch(() => {}); const out = [];
    for (const r of x.runGroups()) {
      if (!r.full || r.have < 3 || r.total > 60 || r.total - r.have > 4) continue; const d = await seriesFile(r.k).catch(() => null); if (!d) continue;
      const all = [...new Set(d.issues.map(i => String(i[1])).filter(Boolean))].sort(byNum), own = new Set(r.items.map(i => String(i.num))), miss = all.filter(n => !own.has(n)); if (all.length < 3 || miss.length > 3 || miss.length >= own.size) continue;
      const img = Object.fromEntries(d.issues.map(i => [String(i[1]), i[4] ? d.base + i[4] : ''])); out.push({ k: r.k, series: r.series, pub: r.pub, year: r.syear, items: r.items, all, miss, img, make: n => { const i = d.issues.find(i => String(i[1]) === n); return { series: r.series, num: n, pub: r.pub, ss: r.k, syear: r.syear, year: +(i?.[3] || '').slice(0, 4) || r.syear || 0, img: img[n], cid: i?.[0] || 0, chars: r.items[0].chars || [] }; } });
    }
    if (setsKey !== key) return; sets = out.sort((a, b) => a.miss.length - b.miss.length || b.all.length - a.all.length); if (S.tab === 'collection' && S.col.mode === 'runs' && !stack.length) render(true); return sets;
  }

  /* ---------- stats ---------- */
  function stats() {
    const l = S.items, n = l.length, count = f => { const m = new Map(); l.forEach(i => [].concat(f(i)).filter(Boolean).forEach(k => m.set(k, (m.get(k) || 0) + 1))); return [...m].sort((a, b) => b[1] - a[1]); };
    const bars = (rows, fmt = v => v, c = '') => { const top = Math.max(...rows.map(r => r[1]), 1); return `<div class="bars ${c}">${rows.map(([k, v, cl]) => `<div><span>${esc(k)}</span><s><i class="${cl || ''}" style="width:${Math.max(1.5, v / top * 100)}%"></i></s><b class="num">${fmt(v)}</b></div>`).join('')}</div>`; };
    sheet(() => {
      if (!n) return caption('Add some comics first, then come back for the charts.');
      const dec = count(i => decade(i.year)).sort((a, b) => a[0] - b[0]).map(([d, c]) => [d + 's', c]), pubs = count(i => i.pub || 'Other').slice(0, 5), val = pubs.map(([p]) => [p, sum(l.filter(i => (i.pub || 'Other') === p)), x.cls(p)]), old = l.filter(i => i.year).sort((a, b) => a.year - b.year)[0], slabs = l.filter(i => gradeKey(i.grade) !== 'Raw').length, h = kv.get('hist', []), t = sum(l), noyear = l.filter(i => !i.year).length;
      const line = () => { if (h.length < 2) return '<p class="soft" style="margin-top:6px">This line starts to grow after a few days.</p>'; const v = h.map(p => p[1]), lo = Math.min(...v), hi = Math.max(...v), W = 340, H = 120, pt = v.map((y, i) => [6 + i / (v.length - 1) * (W - 12), H - 10 - (hi === lo ? .5 : (y - lo) / (hi - lo)) * (H - 24)]); return `<svg class="line" viewBox="0 0 ${W} ${H}" role="img" aria-label="Value from ${money(v[0])} to ${money(v.at(-1))}"><polyline points="${pt.map(p => p.join()).join(' ')}" fill="none"/><circle cx="${pt.at(-1)[0]}" cy="${pt.at(-1)[1]}" r="5"/></svg><div class="ends"><span>${day(h[0][0])}<br><b>${money(v[0])}</b></span><span>Today<br><b>${money(sum(S.items))}</b></span></div>`; };
      return `<div class="facts2"><div><b class="num">${n}</b><span>${n === 1 ? 'comic' : 'comics'}</span></div><div><b class="num">${money(t)}</b><span>about, in total</span></div><div><b class="num">${money(t / n)}</b><span>average each</span></div><div><b class="num">${old?.year || '?'}</b><span>oldest comic</span></div><div><b class="num">${l.filter(i => keyOf(i)).length}</b><span>key comics</span></div><div><b class="num">${slabs}</b><span>graded by CGC</span></div></div>
      <section><h2>Value over time</h2>${line()}</section><section><h2>Comics by decade</h2>${bars(dec)}${noyear ? `<p class="soft small" style="margin-top:8px">${plural(noyear, 'comic')} without a year ${noyear === 1 ? 'is' : 'are'} not shown.</p>` : ''}</section><section><h2>Publishers</h2><h3 class="gh">How many comics</h3>${bars(pubs.map(([p, c]) => [p, c, x.cls(p)]))}<h3 class="gh">What they're worth</h3>${bars(val, v => money(v))}</section><section><h2>Your heroes</h2>${bars(count(i => i.chars || []).slice(0, 8))}</section>`;
    }, { full: true, title: 'My stats' });
  }

  /* ---------- badges ---------- */
  const COL = ['#ffd21f', '#19b5f1', '#ff7a4d', '#5fd694', '#a678f0'];
  function badges() {
    const l = S.items.filter(i => !i.sample), n = l.length, some = f => l.filter(f).length, runs = new Map(), names = new Set(); l.forEach(i => { runs.set(nameKey(i.series), (runs.get(nameKey(i.series)) || 0) + 1); x.who(i).chars.forEach(c => names.add(c)); });
    const slabs = some(i => gradeKey(i.grade) !== 'Raw'), keys = some(i => keyOf(i)), top = Math.floor(Math.max(0, ...l.map(usd))), decs = new Set(l.map(i => decade(i.year)).filter(Boolean)).size, old = Math.min(9999, ...l.filter(i => i.year).map(i => i.year)), run = Math.max(0, ...runs.values()), full = (sets || []).filter(s => !s.miss.length).length, party = Math.max(0, ...l.map(i => i.cast?.length || 0));
    let k = 0; const B = (id, art, tag, name, text, have, goal) => ({ id, art, tag, name, text, have: Math.min(have, goal), goal, bg: COL[k++ % 5], got: have >= goal });
    return [B('c1', 'c1', '1', 'The first one', 'Add a comic', n, 1), B('c50', 'c50', '50', 'A good pile', 'Own 50 comics', n, 50), B('c100', 'c100', '100', 'Short box', 'Own 100 comics', n, 100), B('c250', 'c250', '250', 'Long box', 'Own 250 comics', n, 250), B('c500', 'c500', '500', 'Two long boxes', 'Own 500 comics', n, 500), B('c1000', 'c1000', '1,000', 'The archive', 'Own 1,000 comics', n, 1000),
      B('key1', 'key1', 'KEY', 'Key finder', 'Own a key comic', keys, 1), B('key10', 'key10', '10', 'Key hunter', 'Own 10 key comics', keys, 10), B('set1', 'set1', 'FULL', 'Full house', 'Complete a set', full, 1), B('set5', 'set5', '5 SETS', 'Set master', 'Complete 5 sets', full, 5), B('slab', 'slab', 'CGC', 'In a case', 'Own a graded comic', slabs, 1), B('slab10', 'slab10', '10', 'Case closed', 'Own 10 graded comics', slabs, 10),
      B('old60', 'old60', '1960s', 'Time traveler', 'Own a comic from the 1960s or older', old < 1970 ? 1 : 0, 1), B('dec6', 'dec6', '6', 'Every decade', 'Own comics from 6 decades', decs, 6), B('no1', 'no1', '10', 'Number ones', 'Own 10 first issues', some(i => String(i.num) === '1'), 10), B('run10', 'run10', '10', 'Loyal reader', 'Own 10 of one series', run, 10), B('both', 'both', '20 + 20', 'Both worlds', 'Own 20 Marvel and 20 DC comics', Math.min(some(i => i.pub === 'DC'), some(i => i.pub === 'Marvel')), 20), B('var', 'var', '10', 'Different cover', 'Own 10 variant covers', some(i => i.variant), 10),
      B('val100', 'val100', '$100', 'Big fish', 'Own a comic worth $100', top, 100), B('chest', 'chest', '$1,000', 'Treasure chest', 'Own a collection worth $1,000', Math.floor(sum(l)), 1000), B('tag50', 'tag', '50', 'Price detective', 'Have a checked price on 50 comics', some(i => valueOf(i, true).usd != null), 50), B('box50', 'label', '50', 'Everything in its place', 'Put 50 comics in your boxes', some(i => i.box), 50), B('wish5', 'heart', '5', 'Dream big', 'Put 5 comics on your wish list', wishes().length, 5),
      B('crowd', 'crowd', '100', 'Who\'s who', 'Own comics with 100 different characters', names.size, 100), B('clash', 'clash', 'WOW', 'Packed pages', 'Own a comic with 30 characters in it', party, 30), B('safe', 'safe', 'SAFE', 'Safe and sound', 'Save a backup', kv.get('backupAt', 0) ? 1 : 0, 1)];
  }
  // One badge for each hero and team you collect. It grows from one star to three.
  const STEP = [3, 10, 25];
  function fans(kind) {
    const m = new Map(); for (const i of S.items) if (!i.sample) for (const c of x.who(i)[kind]) m.set(c, [...(m.get(c) || []), i]);
    const used = new Set(), pic = i => /^(https:|blob:|data:image)/.test(x.imgOf(i)) ? x.imgOf(i) : '';
    return [...m].filter(([, l]) => l.length > 2).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, kind === 'chars' ? 15 : 6).map(([who, l]) => {
      const level = STEP.filter(s => l.length >= s).length, named = i => nameKey(i.series).includes(nameKey(who.replace(/ \(.*/, ''))), has = [...l].filter(pic).sort((a, b) => used.has(pic(a)) - used.has(pic(b)) || named(b) - named(a) || (a.cast?.length || 99) - (b.cast?.length || 99))[0], img = has ? pic(has) : ''; used.add(img);
      return { id: `ch:${who}:${level}`, who, level, img: esc(img), art: 'c1', bg: COL[who.length % 5], tag: String(l.length), name: [, `${who} fan`, `${who} superfan`, `${who} legend`][level], text: `${l.length} comics with ${kind === 'chars' ? who : 'the ' + who}`, have: l.length, goal: STEP[level] || l.length, got: true };
    });
  }
  const every = () => [...badges(), ...fans('chars'), ...fans('teams')];
  let shown = [];
  function showBadges() {
    const cell = b => { shown.push(b); return `<button class="${b.got ? '' : 'no'}" data-act="onebadge" data-v="${shown.length - 1}">${pin(b, b.got ? 1 : b.have / b.goal)}<b>${esc(b.name)}</b><small class="num">${b.got ? b.who ? `${b.have} comics` : '' : `${b.have.toLocaleString('en-US')} of ${b.goal.toLocaleString('en-US')}`}</small></button>`; };
    const m = sheet(() => { shown = []; const l = badges(), got = l.filter(b => b.got), left = l.filter(b => !b.got).sort((a, b) => b.have / b.goal - a.have / a.goal), ch = fans('chars'), tm = fans('teams');
      return `<p style="font-size:18px"><b class="num">${got.length + ch.length + tm.length}</b> badges earned</p>${ch.length ? `<section><h2>Your heroes</h2><p class="soft">Own 3, 10 or 25 comics with a character for one, two or three stars.</p><div class="badges">${ch.map(cell).join('')}</div></section>` : ''}${tm.length ? `<section><h2>Your teams</h2><div class="badges">${tm.map(cell).join('')}</div></section>` : ''}<section><h2>Achievements</h2><div class="badges">${got.map(cell).join('') || '<p class="soft">Add your first comic to earn one.</p>'}</div></section>${left.length ? `<section><h2>Still to earn</h2><div class="badges">${left.map(cell).join('')}</div></section>` : ''}`; }, { full: true, title: 'Badges' });
    m.act = { onebadge: v => oneBadge(shown[+v]) }; kv.set('badges', every().filter(b => b.got).map(b => b.id)); if (!sets) findSets(setsKey).then(() => stack.includes(m) && m.draw());
  }
  function oneBadge(b) {
    const more = b.who && b.level < 3 ? b.goal - b.have : 0;
    const m = sheet(() => `<div class="onebadge">${pin(b, b.got ? 1 : b.have / b.goal)}<h2>${esc(b.name)}</h2><p>${esc(b.text)}${b.got && !b.who ? '. Done!' : ''}</p>${b.got ? more ? `<p class="soft">${plural(more, 'more comic')} for ${b.level + 1} stars.</p>` : '' : `<p class="soft num">${b.have.toLocaleString('en-US')} of ${b.goal.toLocaleString('en-US')} so far.</p>`}${b.who ? `<button class="btn wide" data-act="theirs">Show these comics</button>` : ''}</div>`, { title: '' });
    m.act = { theirs: () => { Object.assign(S.col, { mode: 'all', q: '', pub: '', dec: 0, year: 0, chars: [b.who], first: false, variant: false, key: false, graded: false, unpriced: false }); x.go('collection'); } };
  }
  function newBadges() {
    const seen = kv.get('badges', null), got = every().filter(b => b.got); if (seen) { const fresh = got.filter(b => !seen.includes(b.id)); if (!fresh.length || stack.length > 1) return; const b = fresh.at(-1); toast('', 4500); $('#toast').innerHTML = `<div class="won">${pin(b)}<span><b>${fresh.length > 1 ? `${fresh.length} new badges!` : 'New badge!'}</b><br>${esc(b.name)}</span></div>`; }
    kv.set('badges', [...new Set([...(seen || []), ...got.map(b => b.id)])]);
  }

  /* ---------- sell ---------- */
  function sell(i) {
    const v = usd(i), k = keyOf(i), g = gradeKey(i.grade) !== 'Raw', cond = g ? `${i.grade}${i.cert ? `, certificate ${i.cert}` : ''}. Professionally graded and sealed.` : NAMES[i.grade] ? `${NAMES[i.grade]} (my own opinion). See the photos.` : 'See the photos.';
    const text = p => [`${label(i)}${i.year ? ` (${i.year})` : ''}`, [i.pub, i.variant ? `variant cover: ${i.variant}` : ''].filter(Boolean).join(', '), i.name ? `Story: ${i.name}` : '', k ? `Key comic: ${k}` : '', `Condition: ${cond}`, p ? `Price: ${p}` : ''].filter(Boolean).join('\n');
    const m = sheet(() => `<p>${v ? `It's worth about <b>${money(v)}</b>${valueOf(i).kind === 'guess' ? ', but that is only a guess. Check it before you sell.' : '.'}` : 'Check its price before you sell.'}</p>${field('sp', `Your price (${x.SYM[S.set.cur]})`, inp('sp', v ? Math.round(v * (S.fx.rates[S.set.cur] || 1)) : '', 'inputmode="decimal"'))}${field('st', 'Text for your ad', `<textarea id="st" style="min-height:190px">${esc(text(v ? money(v) : ''))}</textarea>`)}<button class="btn wide" style="margin-top:14px" data-act="copy">Copy the text</button>${navigator.share ? '<button class="btn alt wide" style="margin-top:10px" data-act="send">Send it</button>' : ''}<p class="soft small" style="margin-top:12px">Longbox only writes the ad. You post it where you want. Add clear photos of the front and the back.</p>`, { full: true, title: 'Sell this comic' });
    m.el.addEventListener('input', e => { if (e.target.id === 'sp') { const n = parseFloat(e.target.value.replace(/[^\d.]/g, '')); $('#st', m.el).value = $('#st', m.el).value.replace(/\n?Price: .*$/m, '') + (n ? `\nPrice: ${x.SYM[S.set.cur]}${n.toLocaleString('en-US')}` : ''); } });
    m.act = { copy: async () => { const e = $('#st', m.el); try { await navigator.clipboard.writeText(e.value); } catch { e.select(); document.execCommand('copy'); } toast('Copied. Paste it in your ad.'); }, send: () => navigator.share({ text: $('#st', m.el).value }).catch(() => {}) };
  }

  /* ---------- random comic ---------- */
  function pull() {
    let i = null, turn = 0; const next = () => { const l = S.items.filter(y => y !== i); i = l[Math.floor(Math.random() * l.length)] || i; turn++; }; if (!S.items.length) return toast('Add some comics first'); next();
    const m = sheet(() => `<div class="pull" data-t="${turn % 2}">${cover(i)}</div><div style="text-align:center"><h2 style="font-size:24px">${esc(label(i))}</h2><p class="soft">${esc([i.pub, i.year || '', i.box ? 'in ' + i.box : ''].filter(Boolean).join(', '))}</p>${keyOf(i) ? caption(esc(keyOf(i))) : ''}</div>${i.about ? `<p style="margin-top:12px">${esc(i.about)}</p>` : ''}${i.by?.length ? `<p class="soft" style="margin-top:8px">Made by ${esc(i.by.slice(0, 3).map(b => b[0]).join(', '))}</p>` : ''}<div class="two" style="margin-top:18px"><button class="btn alt" data-act="see">Open it</button><button class="btn" data-act="nextp">Pull another</button></div>`, { full: true, title: "Tonight's comic" });
    const story = async () => { const me = i; if (me.about || !me.cid) return; const d = await issueInfo(me.cid).catch(() => null); if (d) { me.about = d.about; me.by = d.by; if (me === i && stack.includes(m)) m.draw(); } }; story();
    m.act = { see: () => openIssue(i), nextp: () => { next(); m.draw(); story(); } };
  }

  /* ---------- poster ---------- */
  function poster() {
    const l = S.items.map(i => [usd(i), i]).filter(a => a[0]).sort((a, b) => b[0] - a[0]).slice(0, 3); if (l.length < 3) return toast('You need three comics with a price for the poster');
    let cash = true, bare = false; const m = sheet(() => `<div class="poster"><h2>My ${APP}</h2><p class="pcap">${plural(S.items.length, 'comic')}${cash ? `, worth about ${money(sum(S.items))}` : ''}</p><div class="ptop">${[1, 0, 2].map(n => `<div class="pp${n}">${cover(l[n][1])}${burst(n + 1)}<b>${esc(label(l[n][1]))}</b>${cash ? `<span>${money(l[n][0])}</span>` : ''}</div>`).join('')}</div><p class="pend">My top 3</p></div><div class="pbar" ${bare ? 'hidden' : ''}><button class="btn" data-act="bare">Hide the buttons</button><button class="btn alt" data-act="cash">${cash ? 'Hide prices' : 'Show prices'}</button><button class="btn alt" data-act="close">Close</button><p>Hide the buttons, take a screenshot and send it. Tap the poster to bring them back.</p></div>`, { full: true, title: '', cls: 'psheet' });
    m.el.addEventListener('click', e => { if (bare && e.target.closest('.poster')) { bare = false; m.draw(); } }); m.act = { cash: () => { cash = !cash; m.draw(); }, bare: () => { bare = true; m.draw(); } };
  }

  /* ---------- main page ---------- */
  const TOOLS = [['shop', 'Shop mode', 'shop', 0], ['boxes', 'Boxes', 'box', 1], ['prices', 'Prices', 'tag', 2], ['stats', 'Stats', 'chart', 3], ['badges', 'Badges', 'star', 1], ['top10', 'Top 10', 'top', 0], ['pull', 'Surprise', 'dice', 3], ['poster', 'Show off', 'show', 2]];
  const homeTop = () => S.items.length ? `${backupNote()}<div class="tools">${TOOLS.map(([a, l, i, c]) => `<button data-act="${a}"><span class="b${c}">${ic(i)}</span>${l}</button>`).join('')}</div>${forYou()}` : '';
  const act = { tray: openTray, shop, boxes, prices, stats, badges: showBadges, pull, poster, top10: () => { S.col.mode = 'top'; x.go('collection'); }, wish: (_, o) => wish(o), sell: (_, o) => sell(o), blater: () => { kv.set('backupLater', Date.now() + 864e5); render(true); } };
  return { act, homeTop, almost, keyOf, keyRow, rowFor, setHeat, keyBox, setKeys, wishBtn, wanted, gotIt, boxInput, addBox, boxNames, fastCode, fromCode, fastPhoto, trayBar, trayLen, beep, trayItems: () => tray, dropTray: id => { if (!tray.some(t => t.id === id)) return; snaps.delete(id); tray = tray.filter(t => t.id !== id); saveTray(); }, fromTray, openTray, condition, newBadges, details, ic, sureTray: id => { const t = tray.find(t => t.id === id); if (t?.chk) { delete t.chk; saveTray(); } }, liveTray: async (l, photo, chk) => { const out = []; for (const o of l) { const s = bySlug(o.ss); out.push(toTray({ o: s ? { ...await details(s, o.num, { ...(o.variant ? { variant: o.variant } : {}), ...(o.upc ? { upc: o.upc } : {}) }), ...(o.vn ? { vn: o.vn } : {}), ...(o.vn && o.img ? { img: o.img } : {}) } : o, ...(chk ? { chk: 1 } : {}) }, photo)); } drawTray(); return out; } };
}
