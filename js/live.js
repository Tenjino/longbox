// Live values: the camera picture with a price tag on every comic in it. The looking itself happens in eyes.js.
export function live(x) {
  const { S, kv, $, esc, sheet, toast, stack, money, valueOf, keyOf, openIssue } = x;
  const BASE = new URL('../eyes/', import.meta.url).href;
  let ver = '', eyes = null, namer = null, ready = false, part = 0, mb = 0, broken = '';
  const heard = new Set();
  function wake() {
    if (eyes) return; broken = ''; ready = false; const mk = () => new Worker(new URL('./eyes.js', import.meta.url), { type: 'module' }), pipe = new MessageChannel(), got = { find: 0, name: 0 }, up = {}; eyes = mk(); namer = mk();
    const bad = why => { if (ready) return; broken = why || 'start'; eyes?.terminate(); namer?.terminate(); eyes = namer = null; heard.forEach(f => f({ t: 'fail', what: 'load' })); };
    for (const w of [eyes, namer]) {
      w.onmessage = e => { const m = e.data; if (m.t === 'load') { got[m.role] = m.got; part = (got.find + got.name) / m.all; mb = Math.round(m.all / 1e6); } else if (m.t === 'ready') { up[m.role] = 1; if (m.pv) ver = m.pv; if (!up.find || !up.name) return; ready = true; part = 1; teach(); } else if (m.t === 'print') { const p = prints(); p[m.id] = [m.sig, m.v.map(n => +n.toFixed(3))]; kv.set('prints', { ver, l: p }); } else if (m.t === 'fail' && m.what === 'load') return bad(m.why); heard.forEach(f => f(m)); };
      w.onerror = () => bad();
    }
    eyes.postMessage({ t: 'load', role: 'find', base: BASE, port: pipe.port1 }, [pipe.port1]); namer.postMessage({ t: 'load', role: 'name', base: BASE, port: pipe.port2 }, [pipe.port2]);
  }
  // The user's own photos become fingerprints too, so variants that no library shows are still recognized
  const prints = () => { const p = kv.get('prints', {}); return p.ver === ver ? p.l : {}; };
  async function teach() {
    const have = prints(); for (const i of S.items) { const ph = x.photos.get(i.id); if (!ph) continue; const sig = ph.length; if (have[i.id]?.[0] === sig) { namer?.postMessage({ t: 'own', id: i.id, cid: i.cid, v: have[i.id][1] }); continue; } try { const img = await createImageBitmap(await (await fetch(ph)).blob()); namer?.postMessage({ t: 'own', id: i.id, cid: i.cid, sig, img }, [img]); } catch { /* a picture that can't be opened */ } }
  }
  // What a comic is worth, in this order: the user's collection, then the usual price for a comic like it. Keys and old comics get no guess.
  function price(m) {
    if (m.it) { const mine = S.items.find(i => m.it.cid ? i.cid === m.it.cid : i.ss === m.it.ss && i.num === m.it.num), it = mine || m.it, v = valueOf(it); return { it, mine: !!mine, usd: v.usd, rough: v.kind === 'guess', key: keyOf(it) }; }
    const all = [m, ...(m.twins || [])], mine = m.own ? S.items.find(i => i.id === m.own) : all.map(t => S.items.find(i => i.cid && i.cid === t.cid)).find(Boolean);
    // Covers that were printed more than once: take the American original, and give no price when the printings are years apart
    const US = /marvel|^dc|vertigo|image|dark horse|idw|valiant|boom|dynamite|archie|oni|titan/i, home = t => US.test(x.bySlug(t.slug)?.pub || '') ? 0 : 1, pick = mine || m.own ? m : all.slice().sort((a, b) => home(a) - home(b) || (a.year || 9999) - (b.year || 9999))[0], far = !mine && all.some(t => t.year && pick.year && home(t) === home(pick) && Math.abs(t.year - pick.year) > 2);
    const s = x.bySlug(pick.slug), it = mine || { series: s?.name || (pick.slug || '').replace(/-\d{4}$/, '').replace(/-/g, ' '), num: pick.num || '', year: +pick.year || 0, pub: s?.pub || '', ss: pick.slug, syear: s?.year || 0, cid: pick.cid, grade: 'Raw', sales: [] };
    const v = valueOf(it), key = keyOf(it); return { it, mine: !!mine, usd: far ? null : v.usd, rough: v.kind === 'guess', key };
  }
  function open() {
    let stream = null, on = true, frozen = false, sent = 0, cum = [0, 0], base = null, last = null, W = 0, H = 0, list = [], tags = new Map(), seenAt = 0, info = null, slow = 0, asking = false, blocked = false, exact = false, view = []; const named = new Map();
    const m = sheet(() => `<div class="lv"><video playsinline muted></video><canvas class="still" hidden></canvas><div class="ltags"></div><div class="ltop"><span class="lnum">Starting</span><b class="num lsum"></b></div><div class="lload"><p></p><span class="bar"><i></i></span></div><div class="lbot"><button class="btn" data-act="freeze">Freeze</button><button class="btn ask" data-act="lrest" hidden>Name the rest</button><button class="btn alt" data-act="alladd" hidden>Add them</button></div></div>`, { full: true, title: '', cls: 'lsheet' });
    const root = $('.lv', m.el), vid = $('video', root), still = $('.still', root), layer = $('.ltags', root), top = $('.lnum', root), sumEl = $('.lsum', root), load = $('.lload', root), src = () => frozen ? still : vid;
    const map = () => { const r = root.getBoundingClientRect(), k = Math.max(r.width / W, r.height / H); return [k, (r.width - W * k) / 2, (r.height - H * k) / 2]; };
    function state() {
      if (blocked) { load.hidden = false; $('.bar', load).hidden = true; $('p', load).textContent = 'The camera is blocked. Allow the camera for this app, then open this again.'; top.textContent = 'No camera'; $('.lbot', root).hidden = true; return; }
      load.hidden = ready; if (!ready) { $('p', load).textContent = broken ? 'The live camera could not start. Check your internet and open it again.' : part ? `Getting the live camera ready. ${Math.round(part * 100)}% of ${mb} MB, only this once.` : 'Getting the live camera ready'; $('i', load).style.width = part * 100 + '%'; top.textContent = broken ? '' : 'One moment'; }
      else if (!list.length) { top.textContent = 'Point at your comics'; sumEl.textContent = ''; }
    }
    function draw() {
      if (!W) return; const [k, ox, oy] = map(), live = new Set(), RW = root.clientWidth, RH = root.clientHeight, d = frozen || !base ? [0, 0] : [cum[0] - base[0], cum[1] - base[1]];
      // Only comics that are really on the screen count: the camera sees a little more than the phone shows
      const shown = list.filter(t => { const a = (t.b[0] + d[0]) * k + ox, c = (t.b[2] + d[0]) * k + ox, e = (t.b[1] + d[1]) * k + oy, f = (t.b[3] + d[1]) * k + oy; return (Math.min(c, RW) - Math.max(a, 0)) / (c - a) > .3 && (Math.min(f, RH) - Math.max(e, 0)) / (f - e) > .3; }), n = shown.length; view = shown;
      layer.classList.toggle('many', n > 6);
      for (const t of shown) {
        live.add(t.id); let e = tags.get(t.id); if (!e) { e = document.createElement('button'); e.className = 'ltag'; layer.append(e); tags.set(t.id, e); }
        const cx = ((t.b[0] + t.b[2]) / 2 + d[0]) * k + ox, cy = (t.b[1] + (t.b[3] - t.b[1]) * .5 + d[1]) * k + oy, w = (t.b[2] - t.b[0]) * k, sc = n > 6 ? Math.max(.5, Math.min(.85, w / 165)) : Math.max(.62, Math.min(1.25, w / 130)), edge = 58 * sc;
        e.style.transform = `translate(${Math.max(edge, Math.min(RW - edge, cx)).toFixed(1)}px,${Math.max(84, Math.min(RH - 96, cy)).toFixed(1)}px) translate(-50%,-50%) scale(${sc.toFixed(2)})`;
        const p = t.p, sig = t.state + '|' + (t.cid || t.own || '') + '|' + (p?.usd ?? ''); if (e.sig === sig) continue; e.sig = sig;
        const known = t.state === 'sure' || t.state === 'maybe'; e.className = `ltag ${!known ? t.state === 'unknown' ? 'who' : 'wait' : p.key ? 'key' : p.mine ? 'mine' : ''}`;
        e.dataset.act = known ? 'ltap' : t.state === 'unknown' ? 'lask' : ''; e.dataset.v = t.id;
        e.innerHTML = !known ? t.state === 'unknown' ? '<b>?</b>' : '<i></i>' : `<b>${p.usd != null ? (p.rough || t.state === 'maybe' ? '~' : '') + money(p.usd) : p.key ? 'KEY' : 'Check'}</b><small>${esc(`${p.it.series} #${p.it.num}`)}</small>${p.key && p.usd != null ? '<em>KEY</em>' : ''}`;
        e.setAttribute('aria-label', known ? `${p.it.series} ${p.it.num}` : 'Not known yet');
      }
      for (const [id, e] of tags) if (!live.has(id)) { e.remove(); tags.delete(id); }
      const got = shown.filter(t => t.p), s = got.reduce((a, t) => a + (t.p.usd || 0), 0); if (ready) { if (blocked) return; top.textContent = n ? `${got.length} of ${n} ${n === 1 ? 'comic' : 'comics'}` : 'Point at your comics'; sumEl.textContent = s ? (got.some(t => t.p.rough) ? '~' : '') + money(s) : ''; }
      const add = $('[data-act=alladd]', root), fresh = got.filter(t => !t.p.mine && t.state === 'sure').length; add.hidden = !fresh; add.textContent = `Add ${fresh}`;
      const rest = $('[data-act=lrest]', root), left = n - got.length; rest.hidden = !frozen || !left; rest.disabled = asking; rest.textContent = asking ? 'Asking' : left === 1 ? 'Name the last one' : `Name ${left} more`;
    }
    // How far the whole picture moved since the last look, from a tiny grey copy. Tags follow the comics with this between two looks.
    const tiny = document.createElement('canvas'), GW = 72; let GH = 40; const tx = tiny.getContext('2d', { willReadFrequently: true });
    // Each picture is compared with one a moment ago, not with the last one: a slow move is too small to see between two pictures.
    let ref = null, was = [0, 0], age = 0;
    function shift() {
      const p = tx.getImageData(0, 0, GW, GH).data, g = new Float32Array(GW * GH); let sum = 0; for (let i = 0; i < g.length; i++) sum += g[i] = p[i * 4] * .3 + p[i * 4 + 1] * .6 + p[i * 4 + 2] * .1; sum /= g.length; for (let i = 0; i < g.length; i++) g[i] -= sum;
      if (!ref || ref.length !== g.length) { ref = g; was = [0, 0]; age = 0; return [0, 0]; }
      const o = ref, R = 9, M = R + 1, sad = (dx, dy) => { let s = 0, n = 0; for (let y = M; y < GH - M; y += 2) for (let xx = M; xx < GW - M; xx++) { const q = g[(y + dy) * GW + xx + dx] - o[y * GW + xx]; s += q < 0 ? -q : q; n++; } return s / n; };
      // Search around where it was last time, then everywhere if that is a bad fit
      let bx = Math.round(was[0]), by = Math.round(was[1]), b = sad(bx, by); const scan = (x0, y0, k) => { for (let dy = Math.max(-R, y0 - k); dy <= Math.min(R, y0 + k); dy++) for (let dx = Math.max(-R, x0 - k); dx <= Math.min(R, x0 + k); dx++) { const s = sad(dx, dy); if (s < b) { b = s; bx = dx; by = dy; } } };
      scan(bx, by, 2); if (b > 9) scan(0, 0, R);
      const sub = (l, c, r) => { const q = Math.max(l, r) - c; return q > 0 ? Math.max(-.5, Math.min(.5, (l - r) / (2 * q))) : 0; }, now = [bx + sub(sad(bx - 1, by), b, sad(bx + 1, by)), by + sub(sad(bx, by - 1), b, sad(bx, by + 1))], d = [now[0] - was[0], now[1] - was[1]];
      was = now; if (++age > 45 || Math.abs(bx) > 5 || Math.abs(by) > 5) { ref = g; was = [0, 0]; age = 0; } return d;
    }
    let lastCum = [0, 0];
    async function tick() {
      if (!on) return; if (!stack.includes(m)) return stop();
      if (!frozen && vid.videoWidth) {
        if (vid.videoWidth !== W || vid.videoHeight !== H) { W = vid.videoWidth; H = vid.videoHeight; GH = Math.round(GW * H / W); tiny.width = GW; tiny.height = GH; ref = null; base ||= [0, 0]; }
        tx.drawImage(vid, 0, 0, GW, GH); const [dx, dy] = shift(); cum[0] += dx * W / GW; cum[1] += dy * W / GW; if (list.length) draw();
      }
      if (ready && !sent && W && stack.at(-1) === m && !document.hidden && (!frozen || slow < 3)) { sent = performance.now(); try { const img = await createImageBitmap(src()); info = [...cum]; eyes.postMessage({ t: 'frame', img, W, H, dx: cum[0] - lastCum[0], dy: cum[1] - lastCum[1], still: frozen }, [img]); lastCum = [...cum]; if (frozen) slow++; } catch { sent = 0; } }
      if (sent && performance.now() - sent > 15000) sent = 0;
      (vid.requestVideoFrameCallback && !frozen ? f => { let d = 0; const go = () => { if (!d) { d = 1; f(); } }; vid.requestVideoFrameCallback(go); setTimeout(go, 120); } : f => setTimeout(f, 60))(tick);
    }
    const known = t => named.has(t.id) ? { ...t, state: 'sure', p: named.get(t.id) } : { ...t, p: t.state === 'sure' || t.state === 'maybe' ? price(t) : null };
    // Covers the library doesn't know: put them on one numbered sheet and let the photo finder name them all in one look
    async function ask(l) {
      if (!l.length || asking) return; if (!x.finderOn()) return x.finderSheet(() => ask(l));
      asking = true; draw(); let got = 0; const ids = new Set(l.map(t => t.id)), many = l.length > 1;
      for (let w = 0; !exact && w < 40; w++) await new Promise(f => setTimeout(f, 150)); l = (many ? view : list).filter(t => !t.p && (many || ids.has(t.id)));
      try {
        for (let a = 0; a < l.length; a += 12) {
          const part = l.slice(a, a + 12), nc = Math.min(4, part.length), nr = Math.ceil(part.length / nc), cw = part.length > 4 ? 340 : 480, ch = Math.round(cw * 1.5), c = document.createElement('canvas'), k = c.getContext('2d'); c.width = nc * (cw + 12); c.height = nr * (ch + 56); k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height); k.textAlign = 'center'; k.font = 'bold 36px sans-serif';
          part.forEach((t, i) => { const X = i % nc * (cw + 12) + 6, Y = Math.floor(i / nc) * (ch + 56), w = t.b[2] - t.b[0], h = t.b[3] - t.b[1], f = Math.min(cw / w, ch / h); k.drawImage(still, t.b[0], t.b[1], w, h, X + (cw - w * f) / 2, Y + (ch - h * f) / 2, w * f, h * f); k.fillStyle = '#c1121f'; k.fillRect(X, Y + ch + 4, cw, 46); k.fillStyle = '#fff'; k.fillText(i + 1, X + cw / 2, Y + ch + 40); });
          const out = await x.identifyMany(c.toDataURL('image/jpeg', .85), part.length);
          for (let i = 0; i < part.length; i++) { const o = out[i]; if (!o) continue; const { sure, list: l2 } = x.match(o), more = { grade: o.grade ? 'CGC ' + (+o.grade).toFixed(1) : 'Raw', variant: o.variant, year: o.year }, it = sure ? await x.details(l2[0], o.num, more) : { series: o.name, num: o.num, pub: o.pub, sales: [], book: o.num ? 0 : 1, ...more }; named.set(part[i].id, price({ it: { sales: [], ...it } })); got++; }
          list = list.map(known); draw();
        }
        if (got < l.length) toast(got ? `${l.length - got} could not be named` : 'None of them could be named. Try closer.');
      } catch (e) { toast({ key: 'Google did not accept your key. Open Settings to change it.', limit: 'Google\'s free limit is used up for now. Try again in a minute, or tomorrow.' }[e.message] || 'The photo finder is not answering. Try again in a minute.'); }
      asking = false; draw();
    }
    const hear = e => { if (e.t === 'seen') { sent = 0; if (e.still === frozen && frozen) exact = true; base = info; list = e.list.map(t => known(t)); m.ms = e.ms; draw(); } else if (e.t === 'name') { const i = list.findIndex(t => t.id === e.id); if (i >= 0) { list[i] = known({ ...list[i], ...e, b: list[i].b }); draw(); } } else if (e.t === 'fail') { sent = 0; if (e.what === 'load') state(); } else state(); };
    function stop() { on = false; heard.delete(hear); stream?.getTracks().forEach(t => t.stop()); stream = null; eyes?.postMessage({ t: 'clear' }); }
    m.onclose = stop; m.live = 1; if (location.hostname === 'localhost') window.__live = m; m.peek = () => list;
    m.act = {
      freeze: () => { frozen = !frozen; slow = 0; exact = false; $('[data-act=freeze]', root).textContent = frozen ? 'Go live' : 'Freeze'; if (frozen && W) { still.width = W; still.height = H; still.getContext('2d').drawImage(vid, 0, 0, W, H); still.hidden = false; const d = [cum[0] - base[0], cum[1] - base[1]]; list.forEach(t => { t.b = [t.b[0] + d[0], t.b[1] + d[1], t.b[2] + d[0], t.b[3] + d[1]]; }); draw(); } else { still.hidden = true; ref = null; } },
      ltap: async id => { const t = list.find(t => t.id === +id); if (!t?.p) return; const s = x.bySlug(t.p.it.ss); openIssue(t.p.mine || !s ? t.p.it : await x.details(s, t.p.it.num)); },
      lask: id => { if (!frozen) m.act.freeze(); ask(list.filter(t => t.id === +id)); },
      lrest: () => ask(view.filter(t => !t.p)),
      alladd: () => { const l = view.filter(t => t.p && !t.p.mine && t.state === 'sure').map(t => t.p.it); x.toTray(l); toast(`${l.length} in the tray. Check them there.`); },
    };
    (async () => { heard.add(hear); wake(); state(); await x.build(S.catalog.series).catch(() => {}); try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (!on) return stop(); vid.srcObject = stream; await vid.play().catch(() => {}); } catch { blocked = true; state(); } tick(); })();
  }
  return { open, act: { live: open } };
}
