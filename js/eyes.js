// The live camera's eyes. Two copies of this file run beside the app, so the camera stays smooth and both cores of the phone work:
// the finder looks for comics in the picture and follows them, the namer turns each one into a fingerprint and compares it with every cover in the library.
// Detector: D-FINE small (Apache 2.0). Fingerprints: DINOv2 small (Apache 2.0). Everything happens on the phone.
let ort, det, emb, SC = 200, base = '', N = 0, DIM = 0, vec, mean, proj, ids, slugs, own = [], role = '', other, gotCore; const core = new Promise(r => { gotCore = r; });
const RAW = 768, BOX = 480, BOOK = 73, post = (t, o = {}) => postMessage({ t, ...o });
const STORE = 'longbox-eyes-1';
async function file(name, total, tell) {
  const url = base + name, c = await caches.open(STORE).catch(() => null), hit = await c?.match(url); if (hit) { const b = await hit.arrayBuffer(); tell(total, total); return b; }
  const r = await fetch(url); if (!r.ok) throw Error('load ' + name); const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tell(n, total); }
  const blob = new Blob(parts); await c?.put(url, new Response(blob, { headers: { 'content-type': 'application/octet-stream' } })).catch(() => {}); return blob.arrayBuffer();
}
async function load(o) {
  base = o.base; role = o.role; other = o.port; other.onmessage = e => heard(e.data); const info = await (await fetch(base + 'eyes.json', { cache: 'no-cache' })).json(), rt = 'ort-wasm-simd-threaded.wasm', find = role === 'find', want = find ? [rt, info.det] : [info.emb, info.vec, info.ids], every = [rt, info.det, info.emb, info.vec, info.ids], got = {};
  const tell = n => (a, b) => { got[n] = Math.min(a, b); post('load', { role, got: Object.values(got).reduce((t, x) => t + x, 0), all: every.reduce((t, n) => t + (info.size[n] || 1), 0) }); };
  const files = Promise.all(want.map(n => file(n, info.size[n] || 1, tell(n)))); files.catch(() => {}); let f, w;
  if (find) { f = await files; w = f.shift(); other.postMessage({ k: 'core', w }); caches.open(STORE).then(async c => { for (const k of await c.keys()) if (!every.some(n => k.url.endsWith('/' + n))) c.delete(k); }).catch(() => {}); } else { w = await core; f = await files; }
  ort = await import(new URL('ort.wasm.min.mjs', base).href); ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = w; ort.env.wasm.wasmPaths = base; ort.env.logLevel = 'error';
  const net = await ort.InferenceSession.create(new Uint8Array(f[0]), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  if (find) det = net; else { emb = net; const v = f[1]; DIM = info.dim; N = info.n; SC = info.scale; mean = new Float32Array(v, 0, RAW); proj = new Float32Array(v, RAW * 4, RAW * DIM); vec = new Int8Array(v, (RAW + RAW * DIM) * 4, N * DIM); ids = JSON.parse(new TextDecoder().decode(f[2])); slugs = ids.slugs; }
  post('ready', { role, n: N, pv: info.pv });
}
const cv = new OffscreenCanvas(BOX, BOX), cx = cv.getContext('2d', { willReadFrequently: true }), ev = new OffscreenCanvas(224, 224), ex = ev.getContext('2d', { willReadFrequently: true });
function tensor(ctx, s, norm) { const p = ctx.getImageData(0, 0, s, s).data, a = new Float32Array(3 * s * s), M = norm ? [.485, .456, .406] : [0, 0, 0], D = norm ? [.229, .224, .225] : [1, 1, 1]; for (let i = 0, n = s * s; i < n; i++) for (let k = 0; k < 3; k++) a[k * n + i] = (p[i * 4 + k] / 255 - M[k]) / D[k]; return new ort.Tensor('float32', a, [1, 3, s, s]); }
const iou = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w <= 0 || h <= 0) return 0; const i = w * h; return i / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i); };
const inside = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w <= 0 || h <= 0 ? 0 : w * h / ((a[2] - a[0]) * (a[3] - a[1])); };
async function find(img, W, H) {
  cx.drawImage(img, 0, 0, BOX, BOX); const r = await det.run({ pixel_values: tensor(cx, BOX) }), l = r.logits.data, b = r.pred_boxes.data, C = 80, out = [];
  for (let q = 0; q < 300; q++) { const s = 1 / (1 + Math.exp(-l[q * C + BOOK])); if (s < .3) continue; const w = b[q * 4 + 2] * W, h = b[q * 4 + 3] * H, x = b[q * 4] * W - w / 2, y = b[q * 4 + 1] * H - h / 2, k = w / h; if (w * h < W * H * .002 || k > 1.9 || k < .4) continue; out.push([x, y, x + w, y + h, s]); }
  out.sort((a, c) => c[4] - a[4]); const keep = []; for (const o of out) if (!keep.some(k => iou(k, o) > .5 || inside(o, k) > .8)) keep.push(o); return keep.slice(0, 40);
}
// Different ways to cut out the same comic. A graded case has a label on top, so that part is skipped in some of them. A comic that lies at an angle is turned straight.
const m = x => [x, x, 1 - x, 1 - x], CUTS = [m(.06), m(.1), m(.02), [.12, .2, .88, .94], [.09, .17, .91, .96]], TILT = 6 * Math.PI / 180;
async function print(img, b, cut, turn) {
  const [x0, y0, x1, y1] = b, w = x1 - x0, h = y1 - y0, sx = x0 + w * cut[0], sy = y0 + h * cut[1], sw = w * (cut[2] - cut[0]), sh = h * (cut[3] - cut[1]);
  // turn: quarter turns, plus a small lean in between
  const q = Math.round(turn), lean = turn - q; ex.save(); ex.imageSmoothingQuality = 'high'; ex.fillStyle = '#000'; ex.fillRect(0, 0, 224, 224); ex.translate(112, 112); ex.rotate(q * Math.PI / 2);
  if (lean) { ex.scale(224 / sw, 224 / sh); ex.rotate(Math.sign(lean) * TILT); ex.drawImage(img, x0, y0, w, h, x0 - sx - sw / 2, y0 - sy - sh / 2, w, h); } else ex.drawImage(img, sx, sy, sw, sh, -112, -112, 224, 224); ex.restore();
  // First half: what the model says about the whole cover. Second half: the average of what it says about its 256 little squares.
  const f = (await emb.run({ pixel_values: tensor(ex, 224, true) })).last_hidden_state.data, H = 384, raw = new Float32Array(RAW), P = f.length / H - 1; for (let i = 0; i < H; i++) raw[i] = f[i]; for (let p = 1; p <= P; p++) for (let i = 0; i < H; i++) raw[H + i] += f[p * H + i];
  for (const o of [0, H]) { let n = 0; for (let i = 0; i < H; i++) n += raw[o + i] ** 2; n = Math.sqrt(n); for (let i = 0; i < H; i++) raw[o + i] /= n; }
  const v = new Float32Array(DIM); let z = 0; for (let d = 0; d < DIM; d++) { let s = 0; for (let i = 0; i < RAW; i++) s += (raw[i] - mean[i]) * proj[d * RAW + i]; v[d] = s; z += s * s; } z = Math.sqrt(z); for (let d = 0; d < DIM; d++) v[d] /= z; return v;
}
// The best covers for a fingerprint. s2 is the best one that is really a different cover: reprints with the same drawing do not count as rivals.
const like = (i, j) => { let s = 0; for (let d = 0; d < DIM; d++) s += vec[i * DIM + d] * vec[j * DIM + d]; return s / SC / SC; };
function nearest(v) {
  const top = []; let low = -9; for (let i = 0, o = 0; i < N; i++, o += DIM) { let s = 0; for (let d = 0; d < DIM; d += 4) s += v[d] * vec[o + d] + v[d + 1] * vec[o + d + 1] + v[d + 2] * vec[o + d + 2] + v[d + 3] * vec[o + d + 3]; if (s > low) { top.push([s, i]); if (top.length > 90) { top.sort((a, b) => b[0] - a[0]); top.length = 45; low = top[44][0]; } } }
  top.sort((a, b) => b[0] - a[0]);
  // Collected books often borrow the drawing of a single issue. The single issue wins, unless the book fits much better.
  const isBook = t => ids.b?.[t[1]], one = isBook(top[0]) ? top.find(t => !isBook(t)) : null; if (one && one[0] > top[0][0] - .12 * SC) { const keep = top.filter(t => !isBook(t)); top.length = 0; top.push(...keep); }
  const w = top[0][1], rest = top.slice(1).filter(t => ids.c[t[1]] !== ids.c[w]), twin = rest.filter(t => like(t[1], w) > .8), other = rest.find(t => !twin.includes(t) && (isBook(top[0]) || !isBook(t)));
  let r = { book: isBook(top[0]) ? 1 : 0, s: top[0][0] / SC, s2: (other?.[0] || 0) / SC, i: w, twins: twin.map(t => t[1]) }; for (const o of own) { let s = 0; for (let d = 0; d < DIM; d++) s += v[d] * o.v[d]; if (s > r.s) r = { s, s2: r.own ? r.s : ids.c[r.i] === o.cid ? r.s2 : r.s, own: o.id, twins: [] }; else if (s > r.s2 && !(r.own ? r.own === o.id : ids.c[r.i] === o.cid)) r.s2 = s; } return r;
}
const who = r => r.own ? { own: r.own } : { cid: ids.c[r.i], slug: slugs[ids.s[r.i]], num: ids.n[r.i], year: ids.y[r.i], v: ids.v?.[r.i] || 0, book: r.book, twins: r.twins.map(i => ({ cid: ids.c[i], slug: slugs[ids.s[i]], num: ids.n[i], year: ids.y[i] })) };
let tracks = [], gone = [], next = 1, looks = 0, since = 0, moved = 0, was = false;
// Every look at a comic counts. The looks are averaged per way of cutting it out, which is far more reliable than one look (tested on 3,000 practice photos).
const judge = (r, n, cutOff, down) => { const m = r.s - r.s2; return (r.own ? r.s >= .58 && m >= .14 : cutOff || down ? r.s >= .56 && m >= .14 : r.s >= .45 && m >= (n > 1 ? .075 : .085) || n > 1 && r.s >= .48 && m >= .065) ? 'sure' : ''; };
const WAYS = [['up', 0, 0], ['up', 1, 0], ['left', 0, -.1], ['right', 0, .1], ['slab', 3, 0], ['up', 2, 0], ['left', 1, -.1], ['right', 1, .1], ['slab', 4, 0], ['down', 0, 2]], SIDE = [['l', 0, 3], ['r', 0, 1], ['l', 1, 3], ['r', 1, 1], ['l', 2, 3], ['r', 2, 1]];
const known = new Map(); // what the namer knows about each comic in the picture
async function study(m) {
  const t = known.get(m.id) || { tries: 0, sums: {}, best: null, st: '' }, now = performance.now(), img = m.img, all = [0, 0, img.width, img.height]; known.delete(m.id); known.set(m.id, t); if (known.size > 80) known.delete(known.keys().next().value);
  const l = m.wide ? SIDE : WAYS, [way, cut, turn] = t.st === 'sure' ? l.find(w => w[0] === t.way) || l[0] : l[t.tries % l.length], v = await print(img, all, CUTS[cut], turn), one = t.st ? nearest(v) : null;
  // A look that clearly shows another comic starts this one over
  if (one && judge(one, 1, m.edge) === 'sure' && (one.own || ids.c[one.i]) !== (t.best.own || ids.c[t.best.i]) && !one.twins.some(i => ids.c[i] === ids.c[t.best.i])) { t.sums = {}; t.best = null; t.st = ''; t.tries = 0; }
  const edge = m.edge, tell = () => { img.close(); other.postMessage({ k: 'named', id: m.id, ms: Math.round(performance.now() - now), tries: t.tries, n: t.n || 0, s: t.best?.s || 0, s2: t.best?.s2 || 0, state: t.st || (t.tries > 9 ? 'unknown' : 'looking'), ...(t.best ? who(t.best) : {}) }); };
  if (edge) { const r = nearest(v); if (!t.st && judge(r, 1, 1)) { t.best = r; t.st = 'sure'; t.way = 'edge'; t.n = 1; } return tell(); }
  const g = t.sums[way] ||= { n: 0, v: new Float32Array(DIM) };
  g.n++; for (let d = 0; d < DIM; d++) g.v[d] += v[d]; const r = nearest(g.v.map(x => x / g.n)); t.tries++; const st = judge(r, g.n, 0, way === 'down'), rank = x => +(x === 'sure'); if (t.way === way || !t.best || rank(st) > rank(t.st) || rank(st) === rank(t.st) && r.s - r.s2 > t.best.s - t.best.s2) { t.best = r; t.st = st; t.way = way; t.n = g.n; }
  tell();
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
  const t0 = performance.now(); moved += Math.hypot(dx, dy) + Math.abs(Math.hypot(mv[0], mv[1]) - 1) * W; const skip = looks++ && tracks.length && (still ? since > 0 : since > 0 && since < 3 && moved < W * .025 && !jump) && was === still; was = still; since = skip ? since + 1 : 1; if (!skip) moved = 0;
  const boxes = skip ? [] : await find(img, W, H), t1 = performance.now(); if (skip) for (const t of tracks) if (t.hit) t.raw = shift(t.raw);
  for (const t of tracks) { t.b = shift(t.b); if (!skip) t.hit = 0; }
  if (!skip) {
    // Which box is which comic? The place says one half, the colours of the cover the other half. So a name never slides to the comic next door.
    const seen = faces(img, boxes, W, H), full = boxes.map(b => whole(b, W, H)), pairs = [], nowAt = performance.now();
    boxes.forEach((b, n) => { for (const t of tracks) { const p = jump ? 0 : Math.max(iou(t.b, b), iou(t.b, full[n])), like = seen[n].part || !t.face ? .65 : dot(t.face, seen[n].f); if (p > .2 && like > .58) pairs.push([p + like, t, n]); } }); pairs.sort((a, b) => b[0] - a[0]);
    const taken = new Set(), put = (t, n) => { const b = full[n], s = seen[n]; taken.add(n); t.b = still || jump || !t.hits || s.part || t.part ? b : t.b.map((x, i) => x * .3 + b[i] * .7); t.part = s.part; t.raw = boxes[n]; t.hit = 1; t.lost = 0; t.hits = (t.hits || 0) + 1; if (!s.part) t.face = t.face ? unit(t.face.map((x, i) => x * .5 + s.f[i] * .5)) : s.f; };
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
  post('seen', { still, ms: [Math.round(t1 - t0), named], W, H, list: tracks.filter(t => t.lost < (still ? 1 : 2)).map(t => ({ s: 0, s2: 0, ...t.res, state: t.res?.state || 'looking', id: t.id, b: t.b })) });
}
// Keep the namer busy: comics that are not known yet come first, the ones looked at least before the others, then the biggest. Known ones are checked again now and then.
let pic = null, out = 0, named = 0;
function feed() {
  if (!pic) return; const now = performance.now(), size = t => (t.b[2] - t.b[0]) * (t.b[3] - t.b[1]), ok = t => t.res?.state === 'sure', { img, W, H, still } = pic;
  const todo = tracks.filter(t => t.hit && !t.wait && (ok(t) ? t.res.n < 2 || !still && now - t.at > 2500 : t.sent < 14 || !still && now - t.at > 4000)).sort((a, b) => ok(a) - ok(b) || a.sent - b.sent || size(b) - size(a));
  for (const t of todo) { if (out >= 2) break; const [x0, y0, x1, y1] = [Math.max(0, t.raw[0]), Math.max(0, t.raw[1]), Math.min(W, t.raw[2]), Math.min(H, t.raw[3])]; if (x1 - x0 < 24 || y1 - y0 < 24) continue; const c = new OffscreenCanvas(Math.round(x1 - x0), Math.round(y1 - y0)); c.getContext('2d').drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
    const cut = c.transferToImageBitmap(); out++; t.wait = 1; t.sent++; t.at = now; other.postMessage({ k: 'look', id: t.id, img: cut, wide: x1 - x0 > (y1 - y0) * 1.12, edge: t.raw[0] < W * .012 || t.raw[1] < H * .012 || t.raw[2] > W * .988 || t.raw[3] > H * .988 }, [cut]); }
}
// The namer does one thing at a time. The user's own photos are learned only while it has nothing else to do.
const jobs = [], spare = []; let going = false;
async function pump() { if (going) return; going = true; while (jobs.length || spare.length) await (jobs.shift() || spare.shift())(); going = false; }
function heard(m) {
  if (m.k === 'core') gotCore(m.w); else if (m.k === 'clear') known.clear();
  else if (m.k === 'look') { jobs.push(() => study(m).catch(x => { other.postMessage({ k: 'named', id: m.id, lost: 1 }); post('fail', { what: 'name', why: String(x?.message || x).slice(0, 200) }); })); pump(); }
  else if (m.k === 'named') { out = Math.max(0, out - 1); named = m.ms || named; const t = tracks.find(t => t.id === m.id); if (t) { t.wait = 0; if (!m.lost) { t.res = m; post('name', m); } } feed(); }
}
let busy = Promise.resolve();
onmessage = e => { const m = e.data; busy = busy.then(async () => {
  try {
    if (m.t === 'load') await load(m); else if (m.t === 'frame') { await look(m.img, m.W, m.H, m.m || [1, 0, 0, 0], m.still, m.jump); } else if (m.t === 'clear') { tracks = []; gone = []; looks = 0; out = 0; other.postMessage({ k: 'clear' }); }
    // The user's own photos teach the camera covers that no library has, such as rare variants
    else if (m.t === 'own') { own = own.filter(o => o.id !== m.id); if (m.v) own.push(m); else { spare.push(async () => { try { const v = Array.from(await print(m.img, [0, 0, m.img.width, m.img.height], CUTS[2], 0)); own.push({ id: m.id, cid: m.cid, v }); post('print', { id: m.id, sig: m.sig, v }); m.img.close(); } catch { /* a picture that can't be read */ } }); pump(); } }
  } catch (x) { post('fail', { what: m.t, why: String(x?.message || x).slice(0, 200) }); }
}); };
