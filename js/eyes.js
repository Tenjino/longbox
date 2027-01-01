// The live camera's eyes. Two copies of this file run beside the app, so the camera stays smooth and both cores of the phone work:
// the finder looks for comics in the picture and follows them, the namer turns each one into a fingerprint and compares it with every cover in the library.
// Fingerprints are made on the graphics chip where that works (turbo.js), or else on the processor.
// Detector: D-FINE small (Apache 2.0). Fingerprints: DINOv2 small (Apache 2.0). Everything happens on the phone.
let ort, det, emb, SC = 200, base = '', N = 0, DIM = 0, vec, mean, proj, ids, slugs, own = [], fast = null, spareNet = null, role = '', other, gotCore; const core = new Promise(r => { gotCore = r; });
const RAW = 768, BOX = 480, BOOK = 73, post = (t, o = {}) => postMessage({ t, ...o });
const STORE = 'longbox-eyes-1';
async function file(name, total, tell) {
  const url = base + name, c = await caches.open(STORE).catch(() => null), hit = await c?.match(url); if (hit) { const b = await hit.arrayBuffer(); tell(total, total); return b; }
  const r = await fetch(url); if (!r.ok) throw Error('load ' + name); const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tell(n, total); }
  const blob = new Blob(parts); await c?.put(url, new Response(blob, { headers: { 'content-type': 'application/octet-stream' } })).catch(() => {}); return blob.arrayBuffer();
}
// The list of covers grows and is a big download, so a new one is fetched once a day at most. The one on the phone keeps working in between.
async function newest(writer) {
  const c = await caches.open(STORE).catch(() => null), box = base + 'eyes.saved', old = await c?.match(box).then(r => r?.json()).catch(() => null);
  if (old && Date.now() - old.at < 20 * 36e5 && (await Promise.all([old.info.det, old.info.vec, old.info.ids].map(n => c.match(base + n)))).every(Boolean)) return old.info;
  try { const info = await (await fetch(base + 'eyes.json', { cache: 'no-cache' })).json(); if (writer) await c?.put(box, new Response(JSON.stringify({ at: Date.now(), info }))).catch(() => {}); return info; } catch (e) { if (old) return old.info; throw e; }
}
async function load(o) {
  base = o.base; role = o.role; const gpu = role === 'name' && o.gpu && await chip(o); other = o.port; other.onmessage = e => heard(e.data); const info = await newest(role === 'find'), rt = 'ort-wasm-simd-threaded.wasm', find = role === 'find', want = find ? [rt, info.det] : [gpu && info.gpu ? info.gpu : info.emb, info.vec, info.ids], every = [rt, info.det, info.emb, info.gpu, info.vec, info.ids].filter(Boolean), all = [rt, info.det, info.emb, info.vec, info.ids], got = {};
  const tell = n => (a, b) => { got[n] = Math.min(a, b); post('load', { role, got: Object.values(got).reduce((t, x) => t + x, 0), all: all.reduce((t, n) => t + (info.size[n] || 1), 0) }); };
  const files = Promise.all(want.map(n => file(n, info.size[n] || 1, tell(n)))); files.catch(() => {}); let f, w;
  if (find) { f = await files; w = f.shift(); other.postMessage({ k: 'core', w }); caches.open(STORE).then(async c => { for (const k of await c.keys()) if (![...every, 'eyes.saved'].some(n => k.url.endsWith('/' + n))) c.delete(k); }).catch(() => {}); } else { w = await core; f = await files; }
  const start = async b => { ort ||= await import(new URL('ort.wasm.min.mjs', base).href); ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = w; ort.env.wasm.wasmPaths = base; ort.env.logLevel = 'error'; return ort.InferenceSession.create(new Uint8Array(b), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); };
  if (find) det = await start(f[0]); else {
    const v = f[1]; DIM = info.dim; N = info.n; SC = info.scale; mean = new Float32Array(v, 0, RAW); proj = new Float32Array(v, RAW * 4, RAW * DIM); vec = new Int8Array(v, (RAW + RAW * DIM) * 4, N * DIM); ids = JSON.parse(new TextDecoder().decode(f[2])); slugs = ids.slugs;
    spareNet = async () => { fast = null; emb = await start(await file(info.emb, info.size[info.emb], () => {})); };
    if (gpu && info.gpu) try { fast = await (await import('./turbo.js')).turbo(f[0]); if (fast && fast.ms > 400 && !o.slow) fast = null; if (fast && DIM === 128) fast.list = await fast.library(vec, N).catch(() => false); } catch (x) { fast = null; post('note', { why: String(x?.message || x).slice(0, 200) }); }
    if (!fast) { if (gpu && info.gpu) await spareNet(); else emb = await start(f[0]); } else other.postMessage({ k: 'fast' });
  }
  post('ready', { role, n: N, pv: info.pv, chip: fast ? Math.round(fast.ms) : 0 });
}
const chip = async () => { try { return !!(await navigator.gpu?.requestAdapter()); } catch { return false; } };
const cv = new OffscreenCanvas(BOX, BOX), cx = cv.getContext('2d', { willReadFrequently: true }), ev = new OffscreenCanvas(224, 224), ex = ev.getContext('2d', { willReadFrequently: true });
function numbers(ctx, s, norm, a = new Float32Array(3 * s * s), at = 0) { const p = ctx.getImageData(0, 0, s, s).data, M = norm ? [.485, .456, .406] : [0, 0, 0], D = norm ? [.229, .224, .225] : [1, 1, 1]; for (let i = 0, n = s * s; i < n; i++) for (let k = 0; k < 3; k++) a[at + k * n + i] = (p[i * 4 + k] / 255 - M[k]) / D[k]; return a; }
const iou = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w <= 0 || h <= 0) return 0; const i = w * h; return i / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i); };
const inside = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w <= 0 || h <= 0 ? 0 : w * h / ((a[2] - a[0]) * (a[3] - a[1])); };
async function find(img, W, H) {
  cx.drawImage(img, 0, 0, BOX, BOX); const r = await det.run({ pixel_values: new ort.Tensor('float32', numbers(cx, BOX), [1, 3, BOX, BOX]) }), l = r.logits.data, b = r.pred_boxes.data, C = 80, out = [];
  for (let q = 0; q < 300; q++) { const s = 1 / (1 + Math.exp(-l[q * C + BOOK])); if (s < .3) continue; const w = b[q * 4 + 2] * W, h = b[q * 4 + 3] * H, x = b[q * 4] * W - w / 2, y = b[q * 4 + 1] * H - h / 2, k = w / h; if (w * h < W * H * .002 || k > 1.9 || k < .4) continue; out.push([x, y, x + w, y + h, s]); }
  const some = out.filter(o => out.filter(k => k !== o && k[4] > .4 && inside(k, o) > .8 && (k[2] - k[0]) * (k[3] - k[1]) < (o[2] - o[0]) * (o[3] - o[1]) * .6).reduce((l, k) => l.some(z => iou(z, k) > .3) ? l : [...l, k], []).length < 2); // a box around several comics is not a comic
  out.length = 0; out.push(...some); out.sort((a, c) => c[4] - a[4]); const keep = []; for (const o of out) if (!keep.some(k => iou(k, o) > .5 || inside(o, k) > .7)) keep.push(o); return keep.slice(0, 40);
}
// How is this comic turned? Long straight lines (its edges, the title, the frame) say in which direction, and the shape of the box says how far.
const gv = new OffscreenCanvas(120, 120), gx = gv.getContext('2d', { willReadFrequently: true }), SHAPE = .655;
function lie(img) {
  const W = img.width, H = img.height, side = W > H * 1.12, z = 120 / Math.max(W, H), w = Math.max(8, Math.round(W * z)), h = Math.max(8, Math.round(H * z)); gx.imageSmoothingQuality = 'high'; gx.drawImage(img, 0, 0, w, h); const p = gx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h); for (let i = 0; i < g.length; i++) g[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
  const R = side ? H / W : W / H, far = Math.max(0, Math.atan((R - SHAPE) / Math.max(.05, 1 - SHAPE * R))) * 57.3, BIN = 45, K = 180, acc = new Float32Array(BIN * 2 * K); // 45 directions, 2 degrees each
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, a = g[i + 1] - g[i - 1] + (g[i + 1 - w] - g[i - 1 - w] + g[i + 1 + w] - g[i - 1 + w]) / 2, b = g[i + w] - g[i - w] + (g[i + w - 1] - g[i - w - 1] + g[i + w + 1] - g[i - w + 1]) / 2, m = Math.min(120, Math.hypot(a, b)); if (m < 14) continue;
    let d = Math.atan2(b, a) * 57.29578; d = ((d % 180) + 180) % 180; const ax = d > 45 && d <= 135 ? 1 : 0; let t = ax ? d - 90 : d > 135 ? d - 180 : d; for (let k = -1; k <= 1; k++) { const n = Math.round((t + 45) / 2) + k; if (n < 0 || n >= BIN) continue; const r = (n * 2 - 45 + ax * 90) / 57.29578; acc[(n * 2 + ax) * K + Math.round((x - w / 2) * Math.cos(r) + (y - h / 2) * Math.sin(r)) + 90] += m; }
  }
  const sc = new Float32Array(BIN); let top = 1e-9; for (let n = 0; n < BIN; n++) { let s = 0; for (let i = 0; i < 2 * K; i++) s += acc[n * 2 * K + i] ** 2; sc[n] = s; if (s > top) top = s; }
  let best = -1, at = 0; for (let n = 0; n < BIN; n++) { const t = n * 2 - 45, v = sc[n] / top * (.25 + .75 * Math.exp(-(((Math.abs(t) - far) / 9) ** 2))); if (v > best) { best = v; at = n; } }
  const l = sc[at - 1] || 0, c = sc[at], r = sc[at + 1] || 0, t = at * 2 - 45 + (l + c + r ? Math.max(-1, Math.min(1, (r - l) / (l + c + r) * 2)) : 0); return { t: t / 57.29578, side };
}
// The real size of a comic whose box is W by H when it is turned by t
function size(W, H, t) { const c = Math.cos(t), s = Math.abs(Math.sin(t)), k = c * c - s * s; let w = (W * c - H * s) / k, h = (H * c - W * s) / k; if (!(k > .45 && w > 0 && h > 0 && w / h > .58 && w / h < .8)) { h = Math.min(H / (c + SHAPE * s), W / (SHAPE * c + s)); w = h * SHAPE; } return [w, h]; }
// Different ways to cut out the same comic: [group, cut, quarter turns, what to do with the tilt]. A graded case has a label on top, so that part is skipped in some of them.
const m = x => [x, x, 1 - x, 1 - x], CUTS = [m(.03), m(.07), m(.02), [.1, .2, .9, .95], [.07, .17, .93, .97], m(.11), m(.06)];
const WAYS = [['up', 0, 0, 1], ['up', 1, 0, 1], ['flat', 6, 0, 0], ['slab', 3, 0, 1], ['up', 5, 0, 1], ['left', 1, 0, -6], ['right', 1, 0, 6], ['slab', 4, 0, 1], ['flat', 5, 0, 0], ['down', 0, 2, 1]], SIDE = [['l', 0, 3, 1], ['r', 0, 1, 1], ['l', 1, 3, 1], ['r', 1, 1, 1], ['l', 5, 3, 1], ['r', 5, 1, 1]];
// The cover, straight and 224 by 224, on the little canvas
function cutOut(img, p, cut, q, how) {
  const W = img.width, H = img.height, t = how === 0 ? 0 : p.t + (how === 1 ? 0 : how / 57.3); let [w, h] = how === 0 ? [W, H] : p.side ? size(H, W, t).reverse() : size(W, H, t); const c = q % 2 ? [[1 - cut[3], cut[0], 1 - cut[1], cut[2]], 0, [cut[1], cut[0], cut[3], cut[2]]][q === 1 ? 2 : 0] : cut;
  const sw = w * (c[2] - c[0]), sh = h * (c[3] - c[1]), ox = w * ((c[0] + c[2]) / 2 - .5), oy = h * ((c[1] + c[3]) / 2 - .5);
  ex.save(); ex.imageSmoothingQuality = 'high'; ex.fillStyle = '#000'; ex.fillRect(0, 0, 224, 224); ex.translate(112, 112); ex.rotate(q * Math.PI / 2); ex.scale(224 / sw, 224 / sh); ex.translate(-ox, -oy); ex.rotate(-t); ex.drawImage(img, -W / 2, -H / 2); ex.restore();
}
// Fingerprints of several cut-outs. First half: what the model says about the whole cover. Second half: the average of what it says about its 256 little squares.
async function prints(l) {
  const raws = []; if (fast) try {
    for (let a = 0; a < l.length; a += fast.MAX) { const part = l.slice(a, a + fast.MAX), pics = new Float32Array(part.length * 150528); part.forEach((c, i) => { cutOut(...c); numbers(ex, 224, true, pics, i * 150528); }); const o = await fast.run(pics, part.length); part.forEach((_, i) => raws.push(o.slice(i * RAW, i * RAW + RAW))); }
  } catch (x) { raws.length = 0; post('note', { why: String(x?.message || x).slice(0, 200) }); other.postMessage({ k: 'slow' }); await spareNet(); }
  if (!raws.length) for (const c of l) { cutOut(...c); const f = (await emb.run({ pixel_values: new ort.Tensor('float32', numbers(ex, 224, true), [1, 3, 224, 224]) })).last_hidden_state.data, H = 384, raw = new Float32Array(RAW), P = f.length / H - 1; for (let i = 0; i < H; i++) raw[i] = f[i]; for (let p = 1; p <= P; p++) for (let i = 0; i < H; i++) raw[H + i] += f[p * H + i]; raws.push(raw); }
  return raws.map(raw => {
    for (const o of [0, 384]) { let n = 0; for (let i = 0; i < 384; i++) n += raw[o + i] ** 2; n = Math.sqrt(n); for (let i = 0; i < 384; i++) raw[o + i] /= n; }
    const v = new Float32Array(DIM); let z = 0; for (let d = 0; d < DIM; d++) { let s = 0; for (let i = 0; i < RAW; i++) s += (raw[i] - mean[i]) * proj[d * RAW + i]; v[d] = s; z += s * s; } z = Math.sqrt(z); for (let d = 0; d < DIM; d++) v[d] /= z; return v;
  });
}
// The best covers for a fingerprint. s2 is the best one that is really a different cover: reprints with the same drawing do not count as rivals.
const like = (i, j) => { let s = 0; for (let d = 0; d < DIM; d++) s += vec[i * DIM + d] * vec[j * DIM + d]; return s / SC / SC; };
async function nearest(l) { // several fingerprints at once
  let all = null; if (fast?.list) try { all = []; for (let a = 0; a < l.length; a += 4) all.push(...await fast.seek(l.slice(a, a + 4))); } catch { all = null; fast && (fast.list = false); }
  return l.map((v, n) => best(v, all?.[n]));
}
function best(v, scores) {
  const top = []; let low = -9; const add = (s, i) => { top.push([s, i]); if (top.length > 90) { top.sort((a, b) => b[0] - a[0]); top.length = 45; low = top[44][0]; } };
  if (scores) { for (let i = 0; i < N; i++) if (scores[i] > low) add(scores[i], i); } else for (let i = 0, o = 0; i < N; i++, o += DIM) { let s = 0; for (let d = 0; d < DIM; d += 4) s += v[d] * vec[o + d] + v[d + 1] * vec[o + d + 1] + v[d + 2] * vec[o + d + 2] + v[d + 3] * vec[o + d + 3]; if (s > low) add(s, i); }
  top.sort((a, b) => b[0] - a[0]);
  // Collected books often borrow the drawing of a single issue. The single issue wins, unless the book fits much better.
  const isBook = t => ids.b?.[t[1]], one = isBook(top[0]) ? top.find(t => !isBook(t)) : null; if (one && one[0] > top[0][0] - .12 * SC) { const keep = top.filter(t => !isBook(t)); top.length = 0; top.push(...keep); }
  const w = top[0][1], rest = top.slice(1).filter(t => ids.c[t[1]] !== ids.c[w]), twin = rest.filter(t => like(t[1], w) > .8), other = rest.find(t => !twin.includes(t) && (isBook(top[0]) || !isBook(t)));
  let r = { book: isBook(top[0]) ? 1 : 0, s: top[0][0] / SC, s2: (other?.[0] || 0) / SC, i: w, twins: twin.map(t => t[1]) }; for (const o of own) { let s = 0; for (let d = 0; d < DIM; d++) s += v[d] * o.v[d]; if (s > r.s) r = { s, s2: r.own ? r.s : ids.c[r.i] === o.cid ? r.s2 : r.s, own: o.id, twins: [] }; else if (s > r.s2 && !(r.own ? r.own === o.id : ids.c[r.i] === o.cid)) r.s2 = s; } return r;
}
const who = r => r.own ? { own: r.own } : { cid: ids.c[r.i], slug: slugs[ids.s[r.i]], num: ids.n[r.i], year: ids.y[r.i], v: ids.v?.[r.i] || 0, book: r.book, twins: r.twins.map(i => ({ cid: ids.c[i], slug: slugs[ids.s[i]], num: ids.n[i], year: ids.y[i] })) };
let tracks = [], gone = [], next = 1, looks = 0, since = 0, moved = 0, was = false;
// Every look at a comic counts. The looks are averaged per way of cutting it out, which is far more reliable than one look (tested on 3,000 practice photos).
const judge = (r, n, cutOff, down) => { const m = r.s - r.s2; return (r.own ? r.s >= .58 && m >= .14 || r.s >= .5 && m >= .18 : cutOff || down ? r.s >= .56 && m >= .14 : r.s >= .45 && m >= (n > 1 ? .075 : .085) || n > 1 && r.s >= .48 && m >= .065) ? 'sure' : ''; };
// How many ways of looking agree with the answer, and how many were asked
const votes = t => { const l = Object.values(t.votes || {}), w = t.best && (t.best.own || ids.c[t.best.i]), tw = t.best ? t.best.twins.map(i => ids.c[i]) : []; return { ask: l.length, yes: l.filter(v => v === w || tw.includes(v)).length }; };
// A weak name: it passed, but a comic that is not in the library can score like this too. It gets more looks, and is never collected without a second opinion.
// Tested with 68 covers hidden from the library: most false names were weak, and most true ones get strong after a few looks.
const weakly = t => t.best && t.st === 'sure' && !t.best.own && t.way !== 'edge' && (m => m < .1 || t.best.s < .57 && m < .13 || t.tries < 2 && m < .12)(t.best.s - t.best.s2) ? 1 : 0;
const known = new Map(); // what the namer knows about each comic in the picture
async function study(l) { // several comics at once. With only a few to do, each one is looked at in several ways straight away.
  const now = performance.now(), many = fast ? Math.max(1, Math.floor(6 / l.length)) : 1, plan = [];
  for (const m of l) {
    const t = m.know = known.get(m.id) || { tries: 0, sums: {}, best: null, st: '' }; known.delete(m.id); known.set(m.id, t); if (known.size > 80) known.delete(known.keys().next().value); m.p = lie(m.img);
    const w = m.wide ? SIDE : WAYS; for (let k = 0; k < (t.st === 'sure' ? 1 : many); k++) plan.push([m, t.st === 'sure' ? w.find(w => w[0] === (t.way === 'both' ? 'up' : t.way)) || w[0] : w[(t.tries + k) % w.length]]);
  }
  const vs = await prints(plan.map(([m, [, cut, q, how]]) => [m.img, m.p, CUTS[cut], q, how])), ask = [], use = [];
  plan.forEach(([m, [way]], n) => {
    const t = m.know, v = vs[n]; if (t.st) { use.push([m, 'again', way]); ask.push(v); }
    if (m.edge) { use.push([m, 'edge', way]); ask.push(v); return; } const g = t.sums[way] ||= { n: 0, v: new Float32Array(DIM) }; g.n++; for (let d = 0; d < DIM; d++) g.v[d] += v[d]; t.tries++; const old = use.findIndex(u => u[0] === m && u[1] === 'sum' && u[2] === way), avg = g.v.map(x => x / g.n); if (old >= 0) { ask[old] = avg; use[old][3] = g.n; } else { use.push([m, 'sum', way, g.n]); ask.push(avg); }
    // Straight and as it lies, all looks together: one more opinion
    if ((way === 'up' || way === 'flat') && t.sums.up && t.sums.flat) { const all = t.sums.up.v.map((x, i) => (x + t.sums.flat.v[i]) / (t.sums.up.n + t.sums.flat.n)), k = use.findIndex(u => u[0] === m && u[2] === 'both'); if (k >= 0) ask[k] = all; else { use.push([m, 'sum', 'both', t.sums.up.n + t.sums.flat.n]); ask.push(all); } }
  });
  const rs = await nearest(ask), rank = x => +(x === 'sure');
  use.forEach(([m, kind, way, n], i) => {
    const t = m.know, r = rs[i]; if (m.fresh && kind === 'sum') return;
    // A look that clearly shows another comic starts this one over
    if (kind === 'again') { if (t.best && judge(r, 1, m.edge) === 'sure' && (r.own || ids.c[r.i]) !== (t.best.own || ids.c[t.best.i]) && !r.twins.some(i => ids.c[i] === ids.c[t.best.i])) { t.sums = {}; t.votes = {}; t.best = null; t.st = ''; t.tries = 0; m.fresh = 1; } return; }
    if (kind === 'edge') { if (!t.st && judge(r, 1, 1)) { t.best = r; t.st = 'sure'; t.way = 'edge'; t.n = 1; } return; }
    (t.votes ||= {})[way] = r.own || ids.c[r.i]; // what each way of looking says
    const st = judge(r, n, 0, way === 'down'); if (t.way === way || !t.best || rank(st) > rank(t.st) || rank(st) === rank(t.st) && r.s - r.s2 > t.best.s - t.best.s2) { t.best = r; t.st = st; t.way = way; t.n = n; }
  });
  const ms = Math.round((performance.now() - now) / l.length);
  for (const m of l) { const t = m.know, W = m.img.width, H = m.img.height, [w, h] = m.p.side ? size(H, W, m.p.t).reverse() : size(W, H, m.p.t); m.img.close(); const o = { id: m.id, ms, tilt: m.edge ? 0 : m.p.t, fw: m.edge ? 1 : w / W, fh: m.edge ? 1 : h / H, tries: t.tries, n: t.n || 0, s: t.best?.s || 0, s2: t.best?.s2 || 0, ...votes(t), weak: weakly(t), state: t.st || (t.tries > 6 ? 'unknown' : 'looking'), ...(t.best ? who(t.best) : {}) }; post('name', o); other.postMessage({ k: 'named', ...o }); }
}
const unit = v => { let m = 0; for (const x of v) m += x; m /= v.length; let n = 0; const o = v.map(x => { const d = x - m; n += d * d; return d; }); n = Math.sqrt(n) || 1; return o.map(x => x / n); }, dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
// A cover as 8 by 12 coloured dots: enough to tell the comics on one table apart. part: cut off by the edge of the picture.
const dots = new OffscreenCanvas(8, 12 * 64), dx2 = dots.getContext('2d', { willReadFrequently: true });
function faces(img, boxes, W, H) {
  dx2.imageSmoothingQuality = 'high'; const l = boxes.slice(0, 64); l.forEach((b, n) => { const w = b[2] - b[0], h = b[3] - b[1]; dx2.drawImage(img, b[0] + w * .1, b[1] + h * .1, w * .8, h * .8, 0, n * 12, 8, 12); });
  const d = l.length ? dx2.getImageData(0, 0, 8, l.length * 12).data : []; return boxes.map((b, n) => { const f = []; if (n < 64) for (let i = n * 96; i < n * 96 + 96; i++) f.push(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); return { f: unit(f), part: n > 63 || b[0] < W * .012 || b[1] < H * .012 || b[2] > W * .988 || b[3] > H * .988 }; });
}
// Half a comic at the edge of the picture: work out where the rest of it is, from the usual shape of a comic, so its tag does not sit on the wrong spot
function whole(b, W, H) {
  let [x0, y0, x1, y1] = b; const w = x1 - x0, h = y1 - y0, L = x0 < W * .012, R = x1 > W * .988, T = y0 < H * .012, B = y1 > H * .988, A = .67;
  if ((L || R) && !(L && R) && !(T || B) && w < h * A) { if (L) x0 = x1 - h * A; else x1 = x0 + h * A; } else if ((T || B) && !(T && B) && !(L || R) && h < w / A) { if (T) y0 = y1 - w / A; else y1 = y0 + w / A; }
  return [x0, y0, x1, y1];
}
async function look(img, W, H, mv, still, jump) {
  const dx = mv[2] + (mv[0] - 1) * W / 2 - mv[1] * H / 2, dy = mv[3] + (mv[0] - 1) * H / 2 + mv[1] * W / 2, shift = b => { const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, z = Math.hypot(mv[0], mv[1]), w = (b[2] - b[0]) * z / 2, h = (b[3] - b[1]) * z / 2, X = mv[0] * x - mv[1] * y + mv[2], Y = mv[1] * x + mv[0] * y + mv[3]; return [X - w, Y - h, X + w, Y + h]; };
  const t0 = performance.now(); moved += Math.hypot(dx, dy) + Math.abs(Math.hypot(mv[0], mv[1]) - 1) * W; const skip = looks++ && tracks.length && (still ? since > 0 : since > 0 && since < 3 && moved < W * .025 && !jump && !tracks.some(t => t.hit && t.hits < 2 && !(t.sc > .62))) && was === still; was = still; since = skip ? since + 1 : 1; if (!skip) moved = 0;
  const boxes = skip ? [] : await find(img, W, H), t1 = performance.now(); if (skip) for (const t of tracks) if (t.hit) t.raw = shift(t.raw);
  for (const t of tracks) { t.b = shift(t.b); if (!skip) t.hit = 0; }
  if (!skip) {
    // Which box is which comic? The place says one half, the colours of the cover the other half. So a name never slides to the comic next door.
    const seen = faces(img, boxes, W, H), full = boxes.map(b => whole(b, W, H)), pairs = [], nowAt = performance.now();
    boxes.forEach((b, n) => { for (const t of tracks) { const p = jump ? 0 : Math.max(iou(t.b, b), iou(t.b, full[n])), like = seen[n].part || !t.face ? .65 : dot(t.face, seen[n].f); if (p > .2 && like > .58) pairs.push([p + like, t, n]); } }); pairs.sort((a, b) => b[0] - a[0]);
    const taken = new Set(), put = (t, n) => { const b = full[n], s = seen[n]; taken.add(n); t.b = still || jump || !t.hits || s.part || t.part ? b : t.b.map((x, i) => x * .3 + b[i] * .7); t.part = s.part; t.raw = boxes[n]; t.sc = boxes[n][4]; t.hit = 1; t.lost = 0; t.hits = (t.hits || 0) + 1; if (!s.part) t.face = t.face ? unit(t.face.map((x, i) => x * .5 + s.f[i] * .5)) : s.f; };
    for (const [, t, n] of pairs) if (!t.hit && !taken.has(n)) put(t, n);
    // Not where it should be, but it looks just like a comic that was here a moment ago: that one is back
    boxes.forEach((b, n) => {
      if (taken.has(n)) return; if (!seen[n].part) { const l = [...tracks.filter(t => !t.hit), ...gone].filter(t => t.face).map(t => [dot(t.face, seen[n].f), t]).sort((a, b) => b[0] - a[0]); if (l[0]?.[0] > .86 && l[0][0] - (l[1]?.[0] || 0) > .06) { const t = l[0][1]; if (gone.includes(t)) { gone = gone.filter(x => x !== t); t.wait = 0; tracks.push(t); } t.hits = 0; return put(t, n); } }
      const t = { id: next++, sent: 0, at: 0, wait: 0, res: null }; tracks.push(t); put(t, n);
    });
    for (const t of tracks) if (!t.hit) { t.lost++; t.left = nowAt; }
    // One comic, one tag: an old box that sits on a fresh one goes away
    const mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], on = (a, b) => { const [x, y] = mid(a); return x > b[0] + (b[2] - b[0]) * .15 && x < b[2] - (b[2] - b[0]) * .15 && y > b[1] + (b[3] - b[1]) * .15 && y < b[3] - (b[3] - b[1]) * .15; };
    const bye = tracks.filter(t => !t.hit && (jump || t.lost > 2 || tracks.some(k => k.hit && (iou(k.b, t.b) > .3 || on(k.b, t.b) && on(t.b, k.b)))));
    tracks = tracks.filter(t => !bye.includes(t)); gone = [...gone, ...bye.filter(t => t.face && t.res)].filter(t => nowAt - t.left < 9e4).slice(-60);
  }
  pic?.img.close?.(); pic = { img, W, H, still }; feed();
  post('seen', { still, ms: [Math.round(t1 - t0), named], W, H, list: tracks.filter(t => t.lost < (still ? 1 : 2) && (still || t.hits > 1 || t.sc > .62 || t.res?.state === 'sure')).map(t => ({ s: 0, s2: 0, ...t.res, state: t.res?.state || 'looking', id: t.id, b: t.b })) });
}
// Keep the namer busy: comics that are not known yet come first, the ones looked at least before the others, then the biggest. Known ones are checked again now and then.
let pic = null, out = 0, named = 0, room = 4; // room: how many comics may wait at the namer
function feed() {
  if (!pic) return; const now = performance.now(), size = t => (t.b[2] - t.b[0]) * (t.b[3] - t.b[1]), ok = t => t.res?.state === 'sure' && !(t.res.weak && t.sent < 8), { img, W, H, still } = pic;
  const todo = tracks.filter(t => t.hit && !t.wait && (ok(t) ? t.res.n < 2 || !still && now - t.at > Math.min(20000, 2500 * 2 ** (t.calm || 0)) : t.sent < 14 || !still && now - t.at > Math.min(20000, 4000 * 2 ** (t.calm || 0)))).sort((a, b) => ok(a) - ok(b) || a.sent + (a.part ? 3 : 0) - b.sent - (b.part ? 3 : 0) || size(b) - size(a));
  for (const t of todo) { if (out >= room) break; const [x0, y0, x1, y1] = [Math.max(0, t.raw[0]), Math.max(0, t.raw[1]), Math.min(W, t.raw[2]), Math.min(H, t.raw[3])]; if (x1 - x0 < 24 || y1 - y0 < 24) continue; const c = new OffscreenCanvas(Math.round(x1 - x0), Math.round(y1 - y0)); c.getContext('2d').drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
    const cut = c.transferToImageBitmap(); out++; t.wait = 1; if (t.sent > (ok(t) ? 1 : 13)) t.calm = (t.calm || 0) + 1; t.sent++; t.at = now; other.postMessage({ k: 'look', id: t.id, img: cut, wide: x1 - x0 > (y1 - y0) * 1.12, edge: t.raw[0] < W * .012 || t.raw[1] < H * .012 || t.raw[2] > W * .988 || t.raw[3] > H * .988 }, [cut]); }
}
// The namer does one thing at a time, and takes a breath in between so that new questions can come in. What the camera sees comes first.
// The user's own photos are learned when there is nothing else to do, or one after every few rounds.
const jobs = [], spare = [], breath = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); let going = false;
async function pump() {
  if (going) return; going = true;
  for (let n = 1; jobs.length || spare.length; n++) {
    if (spare.length && (!jobs.length || n % 3 === 0)) await spare.shift()().catch(() => {});
    else { const l = jobs.splice(0, fast ? 6 : 1); await study(l).catch(x => { for (const m of l) other.postMessage({ k: 'named', id: m.id, lost: 1 }); post('fail', { what: 'name', why: String(x?.message || x).slice(0, 200) }); }); }
    await breath();
  } going = false;
}
function heard(m) {
  if (m.k === 'core') gotCore(m.w); else if (m.k === 'clear') known.clear();
  else if (m.k === 'look') { jobs.push(m); pump(); } else if (m.k === 'fast') room = 12; else if (m.k === 'slow') room = 4;
  else if (m.k === 'named') { out = Math.max(0, out - 1); named = m.ms || named; const t = tracks.find(t => t.id === m.id); if (t) { t.wait = 0; if (!m.lost) { if (m.fresh || t.res?.cid !== m.cid) t.calm = 0; t.res = m; } } feed(); }
}
let busy = Promise.resolve();
onmessage = e => { const m = e.data; busy = busy.then(async () => {
  try {
    if (m.t === 'load') await load(m); else if (m.t === 'frame') { await look(m.img, m.W, m.H, m.m || [1, 0, 0, 0], m.still, m.jump); } else if (m.t === 'clear') { tracks = []; gone = []; looks = 0; out = 0; other.postMessage({ k: 'clear' }); }
    // The user's own photos teach the camera covers that no library has, such as rare variants
    else if (m.t === 'own') { own = own.filter(o => o.id !== m.id); if (m.v) own.push(m); else { spare.push(async () => { try { const v = Array.from((await prints([[m.img, { t: 0 }, CUTS[2], 0, 0]]))[0]); own.push({ id: m.id, cid: m.cid, v }); post('print', { id: m.id, sig: m.sig, v }); m.img.close(); } catch { /* a picture that can't be read */ } }); pump(); } }
  } catch (x) { post('fail', { what: m.t, why: String(x?.message || x).slice(0, 200) }); }
}); };
