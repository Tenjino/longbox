// Copyright (c) 2026-2027 Matan Adler. All rights reserved.
// Live values: the camera picture with a price tag on every comic in it. The looking itself happens in eyes.js.
import { ballpark } from './ballpark.js';
import { decodeUPC } from './scan.js';
import { steady, still as rest, then, undo, move } from './steady.js';
export function live(x) {
  const { S, kv, $, esc, sheet, toast, stack, money, valueOf, keyOf, openIssue } = x;
  const tag = (usd, rough) => { const t = money(usd), n = +t.replace(/[^\d.]/g, ''); return n >= (rough ? 2.5 : 10) ? t.replace(/[\d.,]+/, Math.round(n).toLocaleString('en-US')) : t; };
  const CAM = { video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 24, max: 30 } } };
  const BASE = new URL('eyes/', document.baseURI).href;
  let ver = '', eyes = null, namer = null, ready = false, part = 0, mb = 0, broken = '', chip = 0;
  const heard = new Set();
  // The graphics chip is much faster, but on some phones it can bring the whole app down. So a note is left before it starts and thrown away when all went well.
  // Two notes that were never thrown away: this phone uses the slower, safe way from then on.
  let risky = 0; const risk = on => { if (on) { kv.set('chipnote', kv.get('chipnote', 0) + 1); risky = 1; } else if (risky) { kv.set('chipnote', 0); risky = 0; } }, chipOk = () => !kv.get('nogpu', 0) && kv.get('chipnote', 0) < 2;
  addEventListener('pagehide', () => risk(0)); document.addEventListener('visibilitychange', () => { if (document.hidden) risk(0); });
  function wake() {
    if (eyes) return; broken = ''; ready = false; const mk = () => new Worker(new URL('./eyes.js', import.meta.url), { type: 'module' }), pipe = new MessageChannel(), got = { find: 0, name: 0 }, up = {}; eyes = mk(); namer = mk();
    const gpu = chipOk(); if (gpu) risk(1);
    const bad = why => { risk(0); if (ready) return; broken = why || 'start'; eyes?.terminate(); namer?.terminate(); eyes = namer = null; heard.forEach(f => f({ t: 'fail', what: 'load' })); };
    for (const w of [eyes, namer]) {
      w.onmessage = e => { const m = e.data; if (m.t === 'load') { got[m.role] = m.got; part = (got.find + got.name) / m.all; mb = Math.round(m.all / 1e6); } else if (m.t === 'ready') { up[m.role] = 1; if (m.pv) ver = m.pv; if (m.role === 'name') chip = m.chip; if (!up.find || !up.name) return; ready = true; part = 1; kv.set('liveok', 1); setTimeout(() => risk(0), 12000); teach(); } else if (m.t === 'print') { const p = prints(); p[m.id] = [m.sig, m.v.map(n => +n.toFixed(3))]; kv.set('prints', { ver, l: p }); } else if (m.t === 'fail' && m.what === 'load') return bad(m.why); heard.forEach(f => f(m)); };
      w.onerror = () => bad();
    }
    eyes.postMessage({ t: 'load', role: 'find', base: BASE, port: pipe.port1 }, [pipe.port1]); namer.postMessage({ t: 'load', role: 'name', gpu, slow: location.hostname === 'localhost', base: BASE, port: pipe.port2 }, [pipe.port2]);
  }
  // The user's own photos become fingerprints too, so variants that no library shows are still recognized
  const prints = () => { const p = kv.get('prints', {}); return p.ver === ver ? p.l : {}; };
  async function teach() {
    const have = prints(), old = learned(); for (const id of Object.keys(old)) if (have[id]) namer?.postMessage({ t: 'own', id, cid: 0, v: have[id][1] });
    for (const i of S.items) { const ph = x.photos.get(i.id); if (!ph) continue; const sig = ph.length; if (have[i.id]?.[0] === sig) { namer?.postMessage({ t: 'own', id: i.id, cid: i.cid, v: have[i.id][1] }); continue; } try { const img = await createImageBitmap(await (await fetch(ph)).blob()); namer?.postMessage({ t: 'own', id: i.id, cid: i.cid, sig, img }, [img]); } catch { /* a picture that can't be opened */ } }
  }
  // What a comic is worth, in this order: the user's collection, then the usual price for a comic like it. Then a ballpark.
  // A checked price if there is one, or else a ballpark. far: the same cover was printed again years later, so this may be a cheap reprint.
  function worth(it, mine, v, far) { const own = v.usd != null && (mine || v.kind !== 'guess'), usd = own ? v.usd : ballpark(it, x.keyRow(it)) ?? v.usd; return { it, mine, usd, rough: !own || v.kind === 'guess', maybe: far && !mine, key: keyOf(it) }; }
  // What Google named once is remembered with its fingerprint, so the camera knows it by itself next time
  const learned = () => kv.get('learned', {});
  function price(m) {
    if (m.it) { const mine = S.items.find(i => m.it.cid ? i.cid === m.it.cid : i.ss === m.it.ss && i.num === m.it.num), it = mine || m.it, v = valueOf(it); return worth(it, !!mine, v, 0); }
    const l = m.own && learned()[m.own]; if (l) return price({ it: l.it });
    const all = [m, ...(m.twins || [])], mine = m.own ? S.items.find(i => i.id === m.own) : all.map(t => S.items.find(i => i.cid && i.cid === t.cid)).find(Boolean);
    // Covers that were printed more than once: take the American original, and give no price when the printings are years apart
    const US = /marvel|^dc|vertigo|image|dark horse|idw|valiant|boom|dynamite|archie|oni|titan/i, home = t => US.test(x.bySlug(t.slug)?.pub || '') ? 0 : 1, pick = mine || m.own ? m : all.slice().sort((a, b) => home(a) - home(b) || (a.year || 9999) - (b.year || 9999))[0], far = !mine && all.some(t => t.year && pick.year && home(t) === home(pick) && Math.abs(t.year - pick.year) > 2);
    const s = x.bySlug(pick.slug), it = mine || { series: s?.name || (pick.slug || '').replace(/-\d{4}$/, '').replace(/-/g, ' '), num: pick.num || '', year: +pick.year || 0, pub: s?.pub || '', ss: pick.slug, syear: s?.year || 0, cid: pick.cid, grade: 'Raw', sales: [], ...(pick.v ? { variant: 'Variant cover', vn: pick.v } : {}) };
    return worth(it, !!mine, valueOf(it), far);
  }
  function open(v) {
    let stream = null, on = true, frozen = false, sent = 0, now = rest(), sentAt = rest(), base = null, W = 0, H = 0, list = [], tags = new Map(), info = null, slow = 0, asking = false, blocked = false, exact = false, view = []; const named = new Map();
    const m = sheet(() => `<div class="lv"><video playsinline muted></video><canvas class="still" hidden></canvas><div class="ltags"><div class="lring" hidden></div></div><div class="ltop"><span class="lnum">Starting</span><b class="num lsum"></b></div><div class="lload"><p></p><span class="bar"><i></i></span></div><div class="lbot"><button class="btn" data-act="freeze">Freeze</button><button class="btn ask" data-act="lrest" hidden>Name the rest</button><button class="btn alt" data-act="alladd" hidden>Add them</button><button class="btn sweepb" data-act="sweep">Sweep</button><button class="btn alt ltray" data-act="ltray" hidden><span>Tray</span> <b class="num">0</b></button></div></div>`, { full: true, title: '', cls: 'lsheet' });
    const root = $('.lv', m.el), vid = $('video', root), still = $('.still', root), layer = $('.ltags', root), ring = $('.lring', root), top = $('.lnum', root), sumEl = $('.lsum', root), load = $('.lload', root), src = () => frozen ? still : vid;
    const map = () => { const r = root.getBoundingClientRect(), k = Math.max(r.width / W, r.height / H); return [k, (r.width - W * k) / 2, (r.height - H * k) / 2]; };
    function state() {
      if (blocked) { load.hidden = false; $('.bar', load).hidden = true; $('p', load).textContent = 'The camera is blocked. Allow the camera for this app, then open this again.'; top.textContent = 'No camera'; $('.lbot', root).hidden = true; return; }
      if (paused) return; load.hidden = ready; if (!ready) { $('p', load).textContent = broken ? 'The live camera could not start. Check your internet and open it again.' : part ? `Getting the live camera ready. ${Math.round(part * 100)}% of ${mb} MB, only this once.` : 'Getting the live camera ready'; $('i', load).style.width = part * 100 + '%'; top.textContent = broken ? '' : 'One moment'; }
      else if (!list.length) { top.textContent = 'Point at your comics'; sumEl.textContent = ''; }
    }
    // Where everything is: "now" is how the picture moved since the start, "base" is where it was at the last look.
    // Tags move with the picture at once, and slide gently to their new place when a look puts a comic somewhere else.
    let best = null, bestAt = 0; const place = new Map(), wantAt = new Map();
    const spot = (b, d, k, ox, oy) => { const [x0, y0] = move(d, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2), z = Math.hypot(d[0], d[1]) * k; return [x0 * k + ox, y0 * k + oy, (b[2] - b[0]) * z, (b[3] - b[1]) * z]; };
    // Sweep: move the phone over a pile, and every comic that is surely known goes into the tray by itself, each one once.
    // "done" remembers what was collected (also when it comes into view again later), "by" which comic on the screen brought it in.
    let sweep = false, done = new Map(), by = new Map(), since = new Map(), queue = [], busy = false, owned = new Set(), speed = 0, lock = null;
    const keyFor = it => it.cid ? `${it.cid}|${it.vn || 0}` : `${it.ss || it.series}|${it.num}|${it.variant || ''}`;
    function gather(t0) {
      for (const t of view) {
        if (!t.p || t.book || t.state !== 'sure') { since.delete(t.id); continue; } const weak = t.weak && !named.has(t.id) || !!t.p.doubt;
        const key = keyFor(t.p.it); if (t.p.mine) { owned.add(key); continue; }
        const s = since.get(t.id); if (!s || s.key !== key) { since.set(t.id, { key, at: t0 }); continue; } if (t0 - s.at < (weak ? 3500 : 500)) continue; // the name has to hold for a moment, a weak one longer
        const got0 = done.get(key); if (got0?.chk && !weak) { got0.chk = 0; if (got0.id) x.sureTray(got0.id); } // it looked doubtful before, now it is sure
        const was = by.get(t.id); if (was === key) continue; by.set(t.id, key);
        // A closer look gave this comic another name: take the first one out of the tray again, unless another comic brought it in too
        if (was && ![...by.values()].includes(was)) { const e = done.get(was); if (e) { done.delete(was); e.gone = 1; if (e.id) x.dropTray(e.id); } }
        if (done.has(key) || !t.p.it.cid && [...done.values()].some(e => e.it.ss && e.it.ss === t.p.it.ss && String(e.it.num) === String(t.p.it.num))) continue; const e = { it: { ...t.p.it, ...(t.p.it.vn ? { vn: t.p.it.vn } : {}) }, usd: t.p.usd || 0, rough: t.p.rough, chk: weak ? 1 : 0, shot: shot(t) }; done.set(key, e); queue.push(e); fly(t, e.shot); busyDraw = true;
      }
      if (since.size > 300) since.clear(); if (queue.length && !busy) put();
    }
    async function put() { // one after the other, so every comic has its own beep
      busy = true; while (queue.length) { const e = queue.shift(); if (e.gone) continue; try { if (e.it.vn) { const u = (await x.otherCovers(e.it.cid))[e.it.vn - 1]; if (u) e.it.img = u; } const [n] = await x.toTray([e.it], e.shot?.toDataURL('image/jpeg', .8), e.chk); e.id = n?.id; if (!e.chk && n?.chk) x.sureTray(e.id); if (e.gone && e.id) x.dropTray(e.id); } catch { /* the next one */ } draw.sum = ''; busyDraw = true; await new Promise(f => setTimeout(f, 160)); } busy = false;
    }
    // A straight little picture of the comic as the camera sees it, to check the names with later
    function shot(t) {
      try { const d = then(undo(base || rest()), now), z = Math.hypot(d[0], d[1]), [cx, cy] = move(d, (t.b[0] + t.b[2]) / 2, (t.b[1] + t.b[3]) / 2), bw = (t.b[2] - t.b[0]) * z, bh = (t.b[3] - t.b[1]) * z, side = bw > bh * 1.12, w = side ? bw : bw * (t.fw || 1), h = side ? bh : bh * (t.fh || 1), c = document.createElement('canvas'), f = 240 / Math.min(w, h), k = c.getContext('2d'); c.width = Math.round(w * f); c.height = Math.round(h * f); k.translate(c.width / 2, c.height / 2); k.scale(f, f); if (!side) k.rotate(-(t.tilt || 0) - Math.atan2(d[1], d[0])); k.translate(-cx, -cy); k.drawImage(src(), 0, 0, W, H); return c; } catch { return null; }
    }
    // The comic jumps into the tray button, so it is clear that it was taken
    function fly(t, c) {
      const e = tags.get(t.id), b = $('.ltray', root); if (!c || !e || !b || matchMedia('(prefers-reduced-motion:reduce)').matches) return; const r = root.getBoundingClientRect(), a = e.getBoundingClientRect(), z = b.getBoundingClientRect(), i = document.createElement('canvas'); i.width = c.width; i.height = c.height; i.getContext('2d').drawImage(c, 0, 0); i.className = 'lfly'; root.append(i);
      const x0 = a.left + a.width / 2 - r.left, y0 = a.top - r.top - 50, x1 = z.left + z.width / 2 - r.left, y1 = z.top + z.height / 2 - r.top; i.animate([{ transform: `translate(${x0}px,${y0}px) translate(-50%,-50%) scale(1)`, opacity: 1 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 40}px) translate(-50%,-50%) scale(.8)`, opacity: 1, offset: .45 }, { transform: `translate(${x1}px,${y1}px) translate(-50%,-50%) scale(.25)`, opacity: .6 }], { duration: 520, easing: 'ease-in-out' }).onfinish = () => { i.remove(); b.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], 200); };
    }
    function setSweep(v) {
      sweep = v; root.classList.toggle('sweeping', v); $('[data-act=sweep]', root).textContent = v ? 'Stop' : 'Sweep'; if (frozen && v) m.act.freeze(); since.clear(); by.clear(); draw.sum = ''; for (const e of tags.values()) e.sig = '';
      if (v) { done = new Map(x.trayItems().filter(t => t.o && !t.need).map(t => [keyFor(t.o), { id: t.id, it: t.o, old: 1 }])); owned = new Set(); x.beep('ok'); navigator.wakeLock?.request('screen').then(l => { lock = l; if (!sweep) l.release(); }).catch(() => {}); } else { lock?.release?.().catch(() => {}); lock = null; } draw();
    }
    const turn = (from, to) => { let a = (to - from) % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
    function draw() {
      if (!W) return; const [k, ox, oy] = map(), t0 = performance.now(), RW = root.clientWidth, RH = root.clientHeight, d = base ? then(undo(base), now) : rest(), spin = Math.atan2(d[1], d[0]), seen = new Set(); let moving = false;
      // Only comics that are really on the screen count: the camera sees a little more than the phone shows
      const shown = list.map(t => ({ t, at: spot(t.b, d, k, ox, oy) })).filter(({ at: [cx, cy, w, h] }) => (Math.min(cx + w / 2, RW) - Math.max(cx - w / 2, 0)) / w > .42 && (Math.min(cy + h / 2, RH) - Math.max(cy - h / 2, 0)) / h > .42), n = shown.length; view = shown.map(s => s.t); if (sweep) gather(t0); codeLook(t0); askQuietly(t0);
      // The most expensive one gets the gold frame. It keeps it until another one is clearly higher, so the frame does not jump around.
      const worthy = view.filter(t => t.p?.usd > 0), rich = worthy.reduce((a, t) => !a || t.p.usd > a.p.usd ? t : a, null), cur = worthy.find(t => t.id === best);
      if (worthy.length < 2) { if (!worthy.length || t0 - bestAt > 900) best = null; } else if (!cur ? t0 - bestAt > 350 || best == null : rich.p.usd > cur.p.usd * 1.02) best = rich.id; if (worthy.some(t => t.id === best)) bestAt = t0;
      const dt = Math.min(100, t0 - (draw.at || t0)); draw.at = t0; const ease = 1 - Math.exp(-dt / 110);
      let gold = null;
      for (const { t, at } of shown) {
        seen.add(t.id); let e = tags.get(t.id), pl = place.get(t.id);
        if (!e) { e = document.createElement('button'); e.className = 'ltag'; e.innerHTML = '<span></span>'; layer.append(e); tags.set(t.id, e); } if (!pl) place.set(t.id, pl = { off: [0, 0, 0, 0], b: t.b }); e.gone = 0;
        // A look moved the box: remember the difference and let it melt away
        if (pl.b !== t.b) { const old = spot(pl.b, then(undo(pl.base), now), k, ox, oy); for (let i = 0; i < 4; i++) { pl.off[i] += old[i] - at[i]; } if (Math.hypot(pl.off[0], pl.off[1]) > at[2]) pl.off = [0, 0, 0, 0]; pl.b = t.b; } pl.base = base || rest();
        for (let i = 0; i < 4; i++) { pl.off[i] *= 1 - ease; if (Math.abs(pl.off[i]) > .3) moving = true; }
        const cx = at[0] + pl.off[0], cy = at[1] + pl.off[1], w = at[2] + pl.off[2], h = at[3] + pl.off[3], top1 = t.id === best;
        // The sticker sits on the bottom edge of the comic, turned like the comic, and is never wider than about half of it. So the cover stays free.
        const lean = (t.tilt || 0) + spin; pl.a = pl.a == null ? lean : pl.a + turn(pl.a, lean) * ease; if (Math.abs(turn(pl.a, lean)) > .004) moving = true;
        const side = w > h * 1.12, cw = w * (t.fw || 1), ch = h * (t.fh || 1), short = side ? ch : cw, a = side ? 0 : pl.a, want = Math.max(.58, Math.min(1.25, short / 170)) * (top1 ? 1.12 : 1);
        pl.z = pl.z ? pl.z + (want - pl.z) * ease : want; if (Math.abs(want - pl.z) > .004) moving = true; const tall = (e.known ? 15 : 22) * pl.z, down = (side ? h : ch) / 2 - tall, edge = 34 * pl.z, sx = cx - Math.sin(a) * down, sy = cy + Math.cos(a) * down;
        e.style.transform = `translate3d(${Math.max(edge, Math.min(RW - edge, sx)).toFixed(1)}px,${Math.max(94, Math.min(RH - 100, sy)).toFixed(1)}px,0) translate(-50%,-50%) rotate(${a.toFixed(4)}rad) scale(${pl.z.toFixed(3)})`;
        if (top1) gold = side ? [cx, cy, w, h, 0] : [cx, cy, cw, ch, pl.a];
        const p = t.p, got = sweep && p && !p.mine && done.has(keyFor(p.it)), sig = `${t.state}|${t.cid || t.own || ''}|${p?.usd ?? ''}|${top1}|${got}`; if (e.sig === sig) continue; const first = !e.known; e.sig = sig;
        const known = !!p; e.known = known; e.className = `ltag ${!known ? t.state === 'unknown' ? 'who' : 'wait' : top1 ? 'top' : p.mine ? 'mine' : ''}${got ? ' got' : ''}${known && first ? ' pop' : ''}`;
        e.dataset.act = known ? 'ltap' : t.state === 'unknown' ? 'lask' : ''; e.dataset.v = t.id;
        e.innerHTML = `<span>${!known ? t.state === 'unknown' ? '<b>?</b>' : '<i></i>' : `${got ? '<s aria-hidden="true">✓</s>' : ''}${p.key ? '<em>KEY</em>' : ''}<b>${p.usd != null ? (p.rough ? '~' : '') + tag(p.usd, p.rough) + (p.maybe ? '?' : '') : 'Check'}</b>`}</span>`;
        e.setAttribute('aria-label', known ? `${top1 ? 'Most expensive: ' : ''}${p.it.series} ${p.it.num}` : 'Not known yet');
      }
      // A comic that is lost for a moment keeps its tag for a moment
      for (const [id, e] of tags) if (!seen.has(id)) { e.gone ||= t0; if (t0 - e.gone > 260) { e.remove(); tags.delete(id); place.delete(id); } else { e.classList.add('bye'); moving = true; } } else e.classList.remove('bye');
      ring.hidden = !gold; if (gold) { const [cx, cy, w, h, a] = gold; ring.style.width = w.toFixed(1) + 'px'; ring.style.height = h.toFixed(1) + 'px'; ring.style.transform = `translate3d(${(cx - w / 2).toFixed(1)}px,${(cy - h / 2).toFixed(1)}px,0) rotate(${a.toFixed(4)}rad)`; }
      const sum = `${view.map(t => t.id + ':' + (t.p?.usd ?? '')).join()}|${best}|${frozen}|${asking}|${ready}|${autoBusy}|${sweep && `${done.size},${owned.size},${speed > .55}`}`; if (sum !== draw.sum) { draw.sum = sum; words(n); }
      return moving;
    }
    function words(n) {
      if (blocked) return; const got = view.filter(t => t.p), s = got.reduce((a, t) => a + (t.p.maybe ? 0 : t.p.usd || 0), 0), hot = view.find(t => t.id === best);
      if (ready) { top.innerHTML = n ? `${got.length} of ${n} ${n === 1 ? 'comic' : 'comics'}${autoBusy ? `<small>Asking Google about ${autoBusy}</small>` : n === 1 && !got.length && (codeTries.get(view[0].id) || 0) > 9 ? '<small>Move closer to its barcode. It can be on the back</small>' : hot ? `<small>Top: ${esc(hot.p.it.series)} #${esc(hot.p.it.num)}</small>` : ''}` : 'Point at your comics'; sumEl.textContent = s ? (got.some(t => t.p.rough) ? '~' : '') + tag(s) : ''; }
      if (ready && sweep) {
        const mineNow = [...done.values()].filter(e => !e.old), worthAll = mineNow.reduce((a, e) => a + (e.usd || 0), 0), wait = view.some(t => !t.p && t.state === 'looking');
        top.innerHTML = `${mineNow.length ? `${mineNow.length} collected` : 'Move slowly over your comics'}<small>${speed > .55 && wait ? 'A little slower' : owned.size ? `${owned.size} you already have` : mineNow.length ? 'Keep going' : 'Every comic goes in the tray by itself'}</small>`; sumEl.textContent = worthAll ? '~' + tag(worthAll) : '';
      }
      const inTray = x.trayItems().length, tb = $('.ltray', root); tb.hidden = !inTray && !sweep; $('b', tb).textContent = inTray; $('[data-act=sweep]', root).hidden = frozen; $('[data-act=freeze]', root).hidden = sweep;
      const add = $('[data-act=alladd]', root), fresh = got.filter(t => !t.p.mine && !t.p.doubt && !t.book && t.state === 'sure').length; add.hidden = !fresh || sweep; tb.hidden ||= !add.hidden; add.textContent = `Add ${fresh}`;
      const rest = $('[data-act=lrest]', root), left = n - got.length; rest.hidden = !frozen || !left; rest.disabled = asking; rest.textContent = asking ? 'Asking' : left === 1 ? 'Name the last one' : `Name ${left} more`;
    }
    // A tiny grey copy of every camera picture is enough to know how the phone moved
    const tiny = document.createElement('canvas'), GW = 96; let GH = 54, eye = null; const tx = tiny.getContext('2d', { willReadFrequently: true });
    function feel() {
      if (vid.videoWidth !== W || vid.videoHeight !== H) { W = vid.videoWidth; H = vid.videoHeight; GH = Math.round(GW * H / W); tiny.width = GW; tiny.height = GH; eye = steady(GW, GH); base ||= rest(); }
      tx.drawImage(vid, 0, 0, GW, GH); const p = tx.getImageData(0, 0, GW, GH).data, g = new Float32Array(GW * GH); for (let i = 0; i < g.length; i++) g[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
      const q = W / GW, m = eye.push(g); if (!m) { if (!jump) old = !!sent; list = []; jump = true; busyDraw = true; return; } now = then(now, [m[0], m[1], m[2] * q, m[3] * q]); const t1 = performance.now(), dt = Math.max(8, t1 - (feel.at || t1 - 33)); feel.at = t1; speed += (Math.hypot(m[2], m[3]) / GW / dt * 1000 - speed) * Math.min(1, dt / 400); // in picture widths a second
    }
    // The picture is copied in the same moment as the movement is measured, so the two always belong together
    let copy = null, jump = false, old = false; // old: a look from before the picture jumped is still on its way
    // Saving power: when every comic has its name and the phone is held still, a look twice a second is plenty. Moving, or a comic without a name, brings full speed back at once.
    let lastLook = 0, rested = 0, active = performance.now(), paused = false;
    const calm = t0 => { const far = then(undo(sentAt), now), d = W ? Math.hypot(far[2] + (far[0] - 1) * W / 2 - far[1] * H / 2, far[3] + (far[0] - 1) * H / 2 + far[1] * W / 2) / W : 1, busyNow = jump || d > .03 || speed > .12, young = t => t0 - (born.get(t.id) || t0) < 12000, open = view.some(t => young(t) && (t.state === 'looking' || t.state !== 'unknown' && !t.p || t.weak && (t.tries || 0) < 8 && !named.has(t.id))); if (busyNow || open) active = t0; return busyNow ? Math.min(120, (m.ms?.[0] || 0) * .25) : open ? 90 : view.length ? 600 : 350; };
    function look() {
      if (stack.at(-1) !== m) active = performance.now(); if (!ready || sent || !W || paused || stack.at(-1) !== m || document.hidden || frozen && slow >= 3) return; const t0 = performance.now(), gap = frozen ? 0 : calm(t0); if (t0 - lastLook < gap) return; if (!frozen && t0 - active > 45000) return pause(); sent = lastLook = t0; looksN++;
      try { if (!copy || copy.width !== W || copy.height !== H) copy = new OffscreenCanvas(W, H); copy.getContext('2d').drawImage(src(), 0, 0, W, H); const img = copy.transferToImageBitmap(), at = [...now]; info = at; eyes.postMessage({ t: 'frame', img, W, H, m: then(undo(sentAt), at), still: frozen, jump }, [img]); jump = false; sentAt = at; if (frozen) slow++; } catch { sent = 0; }
    }
    let looksN = 0; m.looks = () => looksN; m.mood = () => [speed.toFixed(2), calm(performance.now()), view.map(t => t.state + (t.weak ? ' weak' : '')).join()];
    // Nothing moved for 45 seconds: the camera itself goes off, because it warms the phone the most
    function pause() { paused = true; stream?.getTracks().forEach(t => t.stop()); stream = null; lock?.release?.().catch(() => {}); lock = null; layer.hidden = true; $('.lbot', root).hidden = true; load.hidden = false; $('.bar', load).hidden = true; $('p', load).innerHTML = 'Paused to save your battery<button class="btn wide" data-act="wakeup" style="margin-top:14px">Go on</button>'; }
    async function wakeup() { try { stream = await navigator.mediaDevices.getUserMedia(CAM); if (!on) return stop(); vid.srcObject = stream; await vid.play().catch(() => {}); layer.hidden = false; $('.lbot', root).hidden = false; load.hidden = true; $('.bar', load).hidden = false; eye?.reset(); jump = true; sent = 0; active = performance.now(); paused = false; if (sweep) navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {}); vid.requestVideoFrameCallback?.(onPic); } catch { blocked = true; state(); } }
    // Every camera picture: feel the movement and move the tags with it. In between, only finish what is still sliding.
    let fresh = false, busyDraw = false;
    const onPic = () => { if (!on || paused) return; if (!frozen && vid.videoWidth) { feel(); look(); busyDraw = draw(); } vid.requestVideoFrameCallback?.(onPic); };
    function tick() {
      if (!on) return; if (!stack.includes(m)) return stop();
      if (!frozen && vid.videoWidth && !vid.requestVideoFrameCallback && vid.currentTime !== fresh) { fresh = vid.currentTime; feel(); look(); busyDraw = true; }
      if (busyDraw || best == null !== ring.hidden) busyDraw = draw(); if (frozen) look(); if (sent && performance.now() - sent > 15000) sent = 0;
      if (busyDraw || frozen || !vid.requestVideoFrameCallback) requestAnimationFrame(tick); else setTimeout(tick, 60); // nothing slides: no need to ask 60 times a second
    }
    const res = new Map(), known = t => { const r = res.get(t.id); return tell(r ? { ...t, ...r, b: t.b } : t); }, tell = t => named.has(t.id) ? { ...t, state: 'sure', p: named.get(t.id) } : { ...t, p: t.state === 'sure' || t.state === 'maybe' ? price(t) : null };
    // Covers the library doesn't know: put them on one numbered sheet and let the photo finder name them all in one look
    async function learn(b, it, still0 = still) {
      try { const w = b[2] - b[0], h = b[3] - b[1], x0 = Math.max(0, b[0]), y0 = Math.max(0, b[1]); if (w < 90 || b[0] < -w * .1 || b[1] < -h * .1 || b[2] > W + w * .1 || b[3] > H + h * .1) return; learnImg(await createImageBitmap(still0, x0, y0, Math.min(W, b[2]) - x0, Math.min(H, b[3]) - y0), it); } catch { /* only a shortcut for next time */ }
    }
    function learnImg(img, it, wrong) { // wrong: what this same cover was taken for until now
      try { const id = `n:${it.cid || it.series + '|' + it.num}|${it.variant || ''}`;
        const all = learned(), { series, num, pub, year, ss, syear, cid, img: pic, name, grade, variant, book } = it; for (const k of Object.keys(all)) if (k === wrong && k !== id) { delete all[k]; namer?.postMessage({ t: 'own', id: k }); } all[id] = { at: Date.now(), it: { series, num, pub, year, ss, syear, cid, img: pic, name, grade, variant, book, sales: [], code: it.code || 0 } }; for (const k of Object.keys(all).sort((a, b) => all[a].at - all[b].at).slice(0, -300)) delete all[k]; kv.set('learned', all); namer?.postMessage({ t: 'own', id, cid: 0, sig: 1, img }, [img]); } catch { /* only a shortcut for next time */ }
    }
    // The barcode names the exact cover, also of new comics and variants that no library shows. So every comic that the camera does not surely know is searched for one,
    // a quick try at a time in its own worker. Only then Google is asked.
    const codeTries = new Map(), read1 = new Map(), waitFor = new Map(), CODES = 8, needsCode = t => !named.get(t.id)?.code && (!t.p || t.weak || named.has(t.id) || !!t.own && learned()[t.own] && !learned()[t.own].it.code); let codes = null, codeBusy = 0, codeN = 0, codeAt = 0, ghostTry = 0, ghostN = 0;
    function codeRead(c, n, tilt) {
      if (!codes) { codes = new Worker(new URL('./codes.js', import.meta.url)); codes.onmessage = e => { const f = waitFor.get(e.data.k); waitFor.delete(e.data.k); f?.(e.data.text); }; codes.onerror = () => { for (const f of waitFor.values()) f(''); waitFor.clear(); }; }
      return createImageBitmap(c).then(img => new Promise(done => { const k = ++codeN; waitFor.set(k, done); codes.postMessage({ k, n, tilt, img, base: new URL('vendor/', document.baseURI).href }, [img]); setTimeout(() => { if (waitFor.delete(k)) done(''); }, 9000); }));
    }
    const cutOut = (s, [x0, y0, x1, y1]) => { x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(x1 - x0)); c.height = Math.max(1, Math.round(y1 - y0)); c.getContext('2d').drawImage(s, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height); return c; };
    // Two equal readings, or one that stands in the library exactly like this
    // The back of a comic, or an empty cover with only words: many comics have the same one, so it must not be remembered as this comic
    const plain = c => { const s = document.createElement('canvas'), W0 = s.width = 32, H0 = s.height = 48, k = s.getContext('2d', { willReadFrequently: true }); k.imageSmoothingQuality = 'high'; k.drawImage(c, c.width * .06, c.height * .06, c.width * .88, c.height * .88, 0, 0, W0, H0); const p = k.getImageData(0, 0, W0, H0).data, g = i => p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11; let n = 0; for (let y = 1; y < H0; y++) for (let x = 1; x < W0; x++) { const i = y * W0 + x; if (Math.abs(g(i) - g(i - 1)) + Math.abs(g(i) - g(i - W0)) > 16) n++; } return n / (W0 * H0) < .3; };
    let pend = 0, ghost = null, ghosts = 0; // a barcode was read, but no comic is seen around it (a black back on a dark table): the name sits in the middle of the picture
    let whole1 = null; // the last comic that was alone and whole in the picture. Somebody who then moves closer to its barcode still means that comic
    async function codeSays(id, text, c) {
      const d = text && decodeUPC(text); if (!d || !d.book && d.add?.length !== 5) return false; const e = await x.fromCode(d).catch(() => null), again = read1.get(id) === d.upc + d.add; read1.set(id, d.upc + d.add); if (!e?.o || !e.exact && !again) return false;
      const it = { sales: [], ...e.o, code: 1 }, wrong = list.find(t => t.id === id)?.own; named.set(id, { ...price({ it }), code: 1 }); asked.add(id); if (c && !plain(c)) createImageBitmap(c).then(img => learnImg(img, it, wrong)).catch(() => {}); list = list.map(known); busyDraw = true; draw.sum = ''; return true;
    }
    async function codeLook(t0) {
      if (codeBusy || asking || frozen || !ready || t0 - codeAt < 160 || speed > .3) return; const d = then(undo(base || rest()), now), z = Math.hypot(d[0], d[1]);
      if (pend && view.length === 1 && view[0].id === pend) { const t = view[0], [cx, cy] = move(d, (t.b[0] + t.b[2]) / 2, (t.b[1] + t.b[3]) / 2), w = (t.b[2] - t.b[0]) * z / 2, h = (t.b[3] - t.b[1]) * z / 2; if (cx - w > 2 && cy - h > 2 && cx + w < W - 2 && cy + h < H - 2) { const it = named.get(pend)?.it, c = cutOut(vid, [cx - w, cy - h, cx + w, cy + h]); pend = 0; if (it && !plain(c)) createImageBitmap(c).then(img => learnImg(img, it, t.own)).catch(() => {}); } }
      const l = view.filter(t => needsCode(t) && (codeTries.get(t.id) || 0) < (t.p && !t.weak ? 12 : 40)).map(t => { const [cx, cy] = move(d, (t.b[0] + t.b[2]) / 2, (t.b[1] + t.b[3]) / 2), w = (t.b[2] - t.b[0]) * z / 2, h = (t.b[3] - t.b[1]) * z / 2; return { t, b: [cx - w, cy - h, cx + w, cy + h], n: codeTries.get(t.id) || 0 }; }).filter(({ b }) => Math.min(b[2] - b[0], b[3] - b[1]) > 230).sort((a, b) => a.n - b.n)[0]; const near1 = whole1 && t0 - whole1.at < 25000 && whole1.n < 60 && !named.get(whole1.id)?.code;
      if (!l) {
        if (view.some(t => t.id !== ghost?.t.id) || !near1 && (!W || t0 - ghostTry < (ghost ? 1200 : 350))) return; codeBusy = 1; codeAt = ghostTry = t0;
        if (!near1) { try { const id = -1 - ghosts, text = await codeRead(cutOut(vid, [0, 0, W, H]), [3, 0, 1, 2, 6][ghostN++ % 5], 0), d = text && decodeUPC(text); if (d && ghost && d.upc + d.add === ghost.code) ghost.at = performance.now(); else if (text && await codeSays(id, text, null)) { ghosts++; ghost = { code: d.upc + d.add, at: performance.now(), t: { id, state: 'sure', s: 1, s2: 0, b: [W * .22, H * .25, W * .78, H * .75] } }; list = [known(ghost.t)]; base = [...now]; navigator.vibrate?.(40); busyDraw = true; } } catch { /* the next picture */ } codeBusy = 0; codeAt = performance.now(); return; }
        try { const c = cutOut(vid, [0, 0, W, H]); if (await codeSays(whole1.id, await codeRead(c, [3, 0, 1, 2][whole1.n++ % 4], 0), whole1.c)) { const o = named.get(whole1.id).it; toast(`${o.series}${o.num ? ' #' + o.num : ''}. Move back to see its price.`); navigator.vibrate?.(50); } } catch { /* the next picture */ } codeBusy = 0; codeAt = performance.now(); return; }
      const cut = l.b[0] < 2 || l.b[1] < 2 || l.b[2] > W - 2 || l.b[3] > H - 2;
      codeBusy = 1; codeAt = t0; if (codeTries.size > 300) codeTries.clear(); codeTries.set(l.t.id, l.n + 1); try { const c = cutOut(vid, l.b); if (!cut && view.length === 1) whole1 = { id: l.t.id, c, at: t0, n: 0 }; if (await codeSays(l.t.id, await codeRead(c, l.n, l.t.tilt || 0), cut ? near1 ? whole1.c : null : c) && cut && near1) named.set(whole1.id, named.get(l.t.id)); } catch { /* the next picture */ } codeBusy = 0; codeAt = performance.now();
    }
    // Before Google: all the ways to read a barcode, one after the other
    async function codeAll(s, l) { for (const t of l) { if (!needsCode(t)) continue; const c = cutOut(s, t.b); if (Math.min(c.width, c.height) < 200) continue; for (let n = 0; n < CODES; n++) if (await codeSays(t.id, await codeRead(c, n, t.tilt || 0).catch(() => ''), c)) break; } return l.filter(t => !named.get(t.id)?.code); }
    // The same without tapping: a comic that the phone does not know after several looks goes to Google in the background, a few together
    const born = new Map(), asked = new Set(); let autoAt = 0, autoN = 0, autoBusy = 0;
    async function askQuietly(t0) {
      if (autoBusy || asking || frozen || autoN >= 15 || t0 - autoAt < 7000 || speed > .2 || !x.finderOn() || S.set.auto === 0) return;
      const d = then(undo(base || rest()), now), z = Math.hypot(d[0], d[1]), big = t => Math.min(t.b[2] - t.b[0], t.b[3] - t.b[1]) * z > 230; if (view.some(t => big(t) && needsCode(t) && !t.p && (codeTries.get(t.id) || 0) < CODES)) return; // its barcode comes first
      const l = view.filter(t => !asked.has(t.id) && (!t.p && (t.state === 'unknown' || t.tries >= 3 && t0 - (born.get(t.id) || t0) > 5000) || sweep && t.p && !t.p.mine && t.weak && !named.has(t.id) && t.tries >= 4)).map(t => { const [cx, cy] = move(d, (t.b[0] + t.b[2]) / 2, (t.b[1] + t.b[3]) / 2), w = (t.b[2] - t.b[0]) * z / 2, h = (t.b[3] - t.b[1]) * z / 2; return { id: t.id, b: [cx - w, cy - h, cx + w, cy + h] }; }).filter(({ b }) => b[0] > -9 && b[1] > -9 && b[2] < W + 9 && b[3] < H + 9 && b[2] - b[0] > 110).slice(0, 8);
      if (!l.length) return; autoBusy = l.length; autoAt = t0; autoN++; draw.sum = ''; const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(vid, 0, 0, W, H);
      try { const out = await x.identifyMany(numbered(c, l), l.length); for (const t of l) asked.add(t.id); for (let i = 0; i < l.length; i++) { if (named.get(l[i].id)?.code) continue; const full = out[i] && await itemFrom(out[i]); if (full) { named.set(l[i].id, { ...price({ it: full.it }), ...(full.doubt ? { doubt: 1, maybe: 1 } : {}) }); if (!full.doubt) learn(l[i].b, full.it, c); } } list = list.map(known); busyDraw = true; }
      catch (e) { autoAt = performance.now() + (e.message === 'limit' ? 6e5 : 3e4); if (e.message === 'key') autoN = 99; }
      autoBusy = 0; draw.sum = ''; busyDraw = true;
    }
    function numbered(still, part) {
      const nc = Math.min(4, part.length), nr = Math.ceil(part.length / nc), cw = part.length > 4 ? 340 : 480, ch = Math.round(cw * 1.5), c = document.createElement('canvas'), k = c.getContext('2d'); c.width = nc * (cw + 12); c.height = nr * (ch + 56); k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height); k.textAlign = 'center'; k.font = 'bold 36px sans-serif';
      part.forEach((t, i) => { const X = i % nc * (cw + 12) + 6, Y = Math.floor(i / nc) * (ch + 56), w = t.b[2] - t.b[0], h = t.b[3] - t.b[1], f = Math.min(cw / w, ch / h); k.drawImage(still, t.b[0], t.b[1], w, h, X + (cw - w * f) / 2, Y + (ch - h * f) / 2, w * f, h * f); k.fillStyle = '#c1121f'; k.fillRect(X, Y + ch + 4, cw, 46); k.fillStyle = '#fff'; k.fillText(i + 1, X + cw / 2, Y + ch + 40); });
      return c.toDataURL('image/jpeg', .85);
    }
    const itemFrom = async o => { const { sure, list: l2, num, variant, upc, doubt } = await x.place(o), more = { grade: o.grade ? 'CGC ' + (+o.grade).toFixed(1) : 'Raw', variant: variant || o.variant, year: o.year, ...(upc ? { upc } : {}) }, it = sure ? await x.details(l2[0], num, more) : { series: o.name, num: o.num, pub: o.pub, sales: [], book: o.num ? 0 : 1, ...more }; return { it: { sales: [], ...it }, doubt }; };
    async function ask(l) {
      if (!l.length || asking) return; let got = 0;
      if (!x.finderOn()) { asking = true; draw(); const rest = await codeAll(still, l).catch(() => l); asking = false; list = list.map(known); draw(); if (rest.length) x.finderSheet(() => ask(rest)); return; }
      asking = true; draw(); const ids = new Set(l.map(t => t.id)), many = l.length > 1;
      for (let w = 0; !exact && w < 40; w++) await new Promise(f => setTimeout(f, 150)); l = (many ? view : list).filter(t => !t.p && (many || ids.has(t.id)));
      try {
        for (let a = 0; a < l.length; a += 12) {
          const all = l.slice(a, a + 12), part = await codeAll(still, all); got += all.length - part.length; list = list.map(known); draw(); if (!part.length) continue;
          const out = await x.identifyMany(numbered(still, part), part.length);
          for (let i = 0; i < part.length; i++) { const o = out[i]; if (!o) continue; const full = await itemFrom(o); named.set(part[i].id, { ...price({ it: full.it }), ...(full.doubt ? { doubt: 1, maybe: 1 } : {}) }); got++; if (!full.doubt) learn(part[i].b, full.it); }
          list = list.map(known); draw();
        }
        if (got < l.length) toast(got ? `${l.length - got} could not be named` : 'None of them could be named. Try closer.');
      } catch (e) { toast({ key: 'Google did not accept your key. Open Settings to change it.', limit: 'Google\'s free limit is used up for now. Try again in a minute, or tomorrow.' }[e.message] || 'The photo finder is not answering. Try again in a minute.'); }
      asking = false; draw();
    }
    // How long a comic waits for its name, to show in Settings
    const waits = []; const tally = () => { if (waits.length > 2) kv.set('speed', { find: m.ms?.[0] || m.ms || 0, name: m.ms?.[1] || 0, wait: Math.round(waits.slice().sort((a, b) => a - b)[Math.floor(waits.length / 2)]), n: waits.length, chip, at: Date.now() }); };
    const hear = e => { if (e.t === 'seen') { lastLook = performance.now(); for (const t of e.list) if (!born.has(t.id)) born.set(t.id, performance.now()); if (born.size > 500) born.clear(); sent = 0; if (old) { old = false; return; } if (e.still === frozen && frozen) exact = true; base = info; list = e.list.map(t => known(t)); if (ghost) { if (list.length || performance.now() - ghost.at > 3500) { if (list.length === 1 && performance.now() - ghost.at < 6000 && needsCode(list[0])) { const id = list[0].id; named.set(id, named.get(ghost.t.id)); asked.add(id); list = list.map(known); pend = id; } ghost = null; } else { const g = then(undo(base), now), m0 = move(undo(g), W / 2, H / 2), w = W * .28, h = H * .25; list = [known({ ...ghost.t, b: [m0[0] - w, m0[1] - h, m0[0] + w, m0[1] + h] })]; } } m.ms = e.ms; busyDraw = true; draw(); } else if (e.t === 'name') { if (e.state === 'sure' && res.get(e.id)?.state !== 'sure' && born.has(e.id)) waits.push(performance.now() - born.get(e.id)); res.set(e.id, e); if (res.size > 400) res.delete(res.keys().next().value); const i = list.findIndex(t => t.id === e.id); if (i >= 0) { list[i] = known({ ...list[i], ...e, b: list[i].b }); busyDraw = true; draw(); } } else if (e.t === 'fail') { sent = 0; if (e.what === 'load') state(); } else state(); };
    function stop() { if (on) tally(); on = false; sweep = false; lock?.release?.().catch(() => {}); heard.delete(hear); stream?.getTracks().forEach(t => t.stop()); stream = null; eyes?.postMessage({ t: 'clear' }); codes?.terminate(); codes = null; waitFor.clear(); }
    m.onclose = stop; m.live = 1; if (location.hostname === 'localhost') window.__live = m; m.peek = () => list;
    m.act = {
      wakeup, sweep: () => setSweep(!sweep), ltray: () => { if (x.trayItems().length) x.openTray(); else toast('The tray is still empty'); },
      freeze: () => { frozen = !frozen; slow = 0; exact = false; $('[data-act=freeze]', root).textContent = frozen ? 'Go live' : 'Freeze'; if (frozen && W) { still.width = W; still.height = H; still.getContext('2d').drawImage(vid, 0, 0, W, H); still.hidden = false; const d = then(undo(base || rest()), now), z = Math.hypot(d[0], d[1]); list.forEach(t => { const [cx, cy] = move(d, (t.b[0] + t.b[2]) / 2, (t.b[1] + t.b[3]) / 2), w = (t.b[2] - t.b[0]) * z / 2, h = (t.b[3] - t.b[1]) * z / 2; t.b = [cx - w, cy - h, cx + w, cy + h]; const p = place.get(t.id); if (p) p.b = t.b; }); base = [...now]; draw(); } else { still.hidden = true; eye?.reset(); list = []; place.clear(); named.clear(); res.clear(); eyes?.postMessage({ t: 'clear' }); busyDraw = true; vid.requestVideoFrameCallback?.(onPic); } },
      ltap: async id => { const t = list.find(t => t.id === +id); if (!t?.p) return; const s = x.bySlug(t.p.it.ss); const it = t.p.it, o = t.p.mine || !s ? it : { ...await x.details(s, it.num, it.variant ? { variant: it.variant } : {}), cid: it.cid }; if (it.vn && !t.p.mine) { const u = (await x.otherCovers(it.cid))[it.vn - 1]; if (u) { o.main = o.img; o.img = u; } } openIssue(o); },
      lask: id => { if (!frozen) m.act.freeze(); ask(list.filter(t => t.id === +id)); },
      lrest: () => ask(view.filter(t => !t.p)),
      alladd: async () => { const l = view.filter(t => t.p && !t.p.mine && !t.p.doubt && !t.book && t.state === 'sure').map(t => t.p.it); for (const it of l) if (it.vn) { const u = (await x.otherCovers(it.cid))[it.vn - 1]; if (u) it.img = u; } x.toTray(l); toast(`${l.length} in the tray. Check them there.`); },
    };
    (async () => { heard.add(hear); wake(); state(); await x.build(S.catalog.series).catch(() => {}); try { stream = await navigator.mediaDevices.getUserMedia(CAM); if (!on) return stop(); vid.srcObject = stream; await vid.play().catch(() => {}); if (v === 'sweep') setSweep(true); } catch { blocked = true; state(); } vid.requestVideoFrameCallback?.(onPic); tick(); })();
  }
  // The comics on a picture, named by the same engine: [{ b: where, state, p: what it is and costs }], the biggest one first
  async function names(c, tell) {
    wake(); await x.build(S.catalog.series).catch(() => {}); for (let i = 0; i < 300 && !ready && !broken; i++) await new Promise(f => setTimeout(f, 200)); if (!ready) return [];
    const W = c.width, H = c.height, got = new Map(), t0 = performance.now(); let list = [], n = 0;
    return new Promise(done => {
      const send = async () => { try { const img = await createImageBitmap(c); eyes.postMessage({ t: 'frame', img, W, H, m: rest(), still: true, jump: n++ === 0 }, [img]); } catch { end(); } };
      const end = () => { heard.delete(hear); clearTimeout(stop); eyes?.postMessage({ t: 'clear' }); done(list.map(t => ({ ...t, ...got.get(t.id), b: t.b })).map(t => ({ ...t, p: t.state === 'sure' ? price(t) : null })).sort((a, b) => (b.b[2] - b.b[0]) * (b.b[3] - b.b[1]) - (a.b[2] - a.b[0]) * (a.b[3] - a.b[1]))); }, stop = setTimeout(end, 25000);
      const hear = e => { if (e.t === 'name') got.set(e.id, e); else if (e.t === 'fail') end(); else if (e.t === 'seen') { list = e.list; const open = list.filter(t => (got.get(t.id)?.state || t.state) === 'looking').length; tell?.(list.length - open, list.length); if (n > 2 && !open || performance.now() - t0 > (ready && chip ? 9000 : 15000)) end(); else setTimeout(send, 40); } };
      heard.add(hear); eyes.postMessage({ t: 'clear' }); send();
    });
  }
  // Once the camera is on the phone, it gets ready quietly as soon as the Scan page opens
  return { open, names, warm: () => { if (!eyes && kv.get('liveok', 0) && !document.hidden) { wake(); return true; } }, how: () => { const s = kv.get('speed', null); return s ? `${s.chip ? 'Fast mode' : 'Normal mode'}|Finding comics ${(s.find / 1000).toFixed(1)} s, naming one ${(s.name / 1000).toFixed(2)} s, a name after ${(s.wait / 1000).toFixed(1)} s (${s.n} comics)` : ready ? chip ? 'Fast mode|Ready' : 'Normal mode|Ready' : ''; }, act: { live: open } };
}
