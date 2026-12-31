// Fingerprints on the phone's graphics chip. A small engine written for exactly one model (DINOv2 small, Apache 2.0), because the
// general ones run out of memory in Safari on iPhones. It checks itself against a known answer before the app trusts it.
const T = 257, D = 384, IN = 588, H = 1536, LAYERS = 12;
const LIN = `
override IN: u32; override OUT: u32;
struct U { n: u32, a: u32, b: u32, c: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> x: array<vec4f>;
@group(0) @binding(2) var<storage, read> w: array<u32>;
@group(0) @binding(3) var<storage, read> sb: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> y: array<vec4f>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) g: vec3u) {
  let t = g.x * 4u; let o = g.y * 4u; if (t >= u.n || o >= OUT) { return; }
  let I = IN / 4u; var r0 = vec4f(); var r1 = vec4f(); var r2 = vec4f(); var r3 = vec4f();
  let x0 = t * I; let x1 = x0 + I; let x2 = x1 + I; let x3 = x2 + I; let w0 = o * I; let w1 = w0 + I; let w2 = w1 + I; let w3 = w2 + I;
  for (var i = 0u; i < I; i++) {
    let a = x[x0 + i]; let b = x[x1 + i]; let c = x[x2 + i]; let d = x[x3 + i];
    let m = mat4x4f(unpack4x8snorm(w[w0 + i]), unpack4x8snorm(w[w1 + i]), unpack4x8snorm(w[w2 + i]), unpack4x8snorm(w[w3 + i]));
    r0 += a * m; r1 += b * m; r2 += c * m; r3 += d * m;
  }
  let s = sb[g.y]; let b = sb[OUT / 4u + g.y]; let O = OUT / 4u; let p = t * O + g.y;
  y[p] = r0 * s + b; y[p + O] = r1 * s + b; y[p + 2u * O] = r2 * s + b; y[p + 3u * O] = r3 * s + b;
}`;
const NORM = `
struct U { n: u32, a: u32, b: u32, c: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> x: array<vec4f>;
@group(0) @binding(2) var<storage, read> f: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> y: array<vec4f>;
override AT: u32;
@compute @workgroup_size(32)
fn main(@builtin(global_invocation_id) g: vec3u) {
  let t = g.x * 96u; if (g.x >= u.n) { return; } var s = vec4f(); for (var i = 0u; i < 96u; i++) { s += x[t + i]; } let m = dot(s, vec4f(1.)) / 384.;
  var v = 0.; for (var i = 0u; i < 96u; i++) { let d = x[t + i] - m; v += dot(d, d); } let k = inverseSqrt(v / 384. + 1e-6);
  for (var i = 0u; i < 96u; i++) { y[t + i] = (x[t + i] - m) * k * f[AT + i] + f[AT + 96u + i]; }
}`;
const ATT = `
@group(0) @binding(0) var<storage, read> q: array<vec4f>;
@group(0) @binding(1) var<storage, read> k: array<vec4f>;
@group(0) @binding(2) var<storage, read> v: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> y: array<vec4f>;
var<workgroup> s: array<vec4f, 257>;
var<workgroup> tot: vec4f;
@compute @workgroup_size(64)
fn main(@builtin(workgroup_id) g: vec3u, @builtin(local_invocation_index) l: u32) {
  let base = g.z * 257u * 96u; let h = g.y * 16u; let row = g.x * 4u; // four rows of one head of one picture
  for (var j = l; j < 257u; j += 64u) {
    var r = vec4f(); for (var e = 0u; e < 4u; e++) { let i = min(row + e, 256u); var a = 0.; for (var c = 0u; c < 16u; c++) { a += dot(q[base + i * 96u + h + c], k[base + j * 96u + h + c]); } r[e] = a * .125; } s[j] = r;
  }
  workgroupBarrier();
  if (l == 0u) { var m = s[0]; for (var j = 1u; j < 257u; j++) { m = max(m, s[j]); } var z = vec4f(); for (var j = 0u; j < 257u; j++) { let x = exp(s[j] - m); s[j] = x; z += x; } tot = z; }
  workgroupBarrier();
  let e = l / 16u; let c = l % 16u; if (row + e < 257u) { var a = vec4f(); for (var j = 0u; j < 257u; j++) { a += s[j][e] * v[base + j * 96u + h + c]; } y[base + (row + e) * 96u + h + c] = a / tot[e]; }
}`;
const GELU = `
struct U { n: u32, a: u32, b: u32, c: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read_write> y: array<vec4f>;
fn erf(x: vec4f) -> vec4f { let a = abs(x); let t = 1. / (1. + .3275911 * a); return sign(x) * (1. - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - .284496736) * t + .254829592) * t * exp(-min(a * a, vec4f(80.)))); }
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) g: vec3u) { if (g.y >= u.n) { return; } for (var i = 0u; i < 4u; i++) { let p = g.y * 384u + g.x * 4u + i; let x = y[p]; y[p] = x * .5 * (1. + erf(x * .70710678)); } }`;
const ADD = `
override AT: u32;
struct U { n: u32, a: u32, b: u32, c: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> a: array<vec4f>;
@group(0) @binding(2) var<storage, read> f: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> x: array<vec4f>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) g: vec3u) { if (g.y >= u.n) { return; } for (var i = 0u; i < 4u; i++) { let c = g.x * 4u + i; let p = g.y * 96u + c; if (c < 96u) { x[p] += a[p] * f[AT + c]; } } }`;
// The patches become tokens, the place of each one is added, and in front comes the token that sums up the whole picture
const POS = `
@group(0) @binding(0) var<storage, read> p: array<vec4f>;
@group(0) @binding(1) var<storage, read> e: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> x: array<vec4f>;
@compute @workgroup_size(32)
fn main(@builtin(global_invocation_id) g: vec3u, @builtin(num_workgroups) n: vec3u) { let b = g.y; let t = g.x; if (t >= 257u) { return; } let o = (b * 257u + t) * 96u; for (var i = 0u; i < 96u; i++) { var v = e[t * 96u + i]; if (t > 0u) { v += p[(b * 256u + t - 1u) * 96u + i]; } x[o + i] = v; } }`;
const OUTS = `
@group(0) @binding(0) var<storage, read> x: array<vec4f>;
@group(0) @binding(1) var<storage, read_write> y: array<vec4f>;
@compute @workgroup_size(32)
fn main(@builtin(global_invocation_id) g: vec3u) { let i = g.x; if (i >= 96u) { return; } let b = g.y * 257u * 96u; var s = vec4f(); for (var t = 1u; t < 257u; t++) { s += x[b + t * 96u + i]; } y[g.y * 192u + i] = x[b + i]; y[g.y * 192u + 96u + i] = s / 256.; }`;

// Compares fingerprints with every cover in the list at once
const SEEK = `
override N: u32;
struct U { n: u32, a: u32, b: u32, c: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> v: array<vec4u>;
@group(0) @binding(2) var<storage, read> q: array<mat4x4f>;
@group(0) @binding(3) var<storage, read_write> y: array<f32>;
@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x + g.y * 32768u; if (i >= N) { return; } var w: array<vec4u, 8>; for (var j = 0u; j < 8u; j++) { w[j] = v[i * 8u + j]; }
  for (var b = 0u; b < u.n; b++) { var s = 0.; for (var j = 0u; j < 8u; j++) { let m = q[b * 8u + j]; let c = w[j]; s += dot(m[0], unpack4x8snorm(c.x)) + dot(m[1], unpack4x8snorm(c.y)) + dot(m[2], unpack4x8snorm(c.z)) + dot(m[3], unpack4x8snorm(c.w)); } y[b * N + i] = s * 127.; }
}`;

export async function turbo(file, MAX = 4) {
  const ad = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!ad) return null; const dev = await ad.requestDevice(), S = GPUBufferUsage, buf = (size, usage) => dev.createBuffer({ size, usage }), mem = n => buf(n * 4, S.STORAGE);
  dev.pushErrorScope('out-of-memory'); dev.pushErrorScope('validation');
  let at = 0; const put = bytes => { const b = dev.createBuffer({ size: bytes, usage: S.STORAGE, mappedAtCreation: true }); new Uint8Array(b.getMappedRange()).set(new Uint8Array(file, at, bytes)); b.unmap(); at += bytes; return b; }, lin = (i, o) => ({ i, o, w: put(i * o), sb: put(o * 8) });
  const patch = lin(IN, D), emb = put(T * D * 4), L = []; for (let i = 0; i < LAYERS; i++) L.push({ q: lin(D, D), k: lin(D, D), v: lin(D, D), o: lin(D, D), a: lin(D, H), b: lin(H, D), f: put(6 * D * 4) }); const last = put(2 * D * 4), want = new Float32Array(file.slice(at, at + 2 * D * 4));
  const N = Math.ceil(T * MAX / 4) * 4, pin = buf(MAX * 256 * IN * 4, S.STORAGE | S.COPY_DST), pe = mem(MAX * 256 * D), x = mem(N * D), n = mem(N * D), q = mem(N * D), k = mem(N * D), v = mem(N * D), y = mem(N * D), h = mem(N * H), out = buf(MAX * 2 * D * 4, S.STORAGE | S.COPY_SRC), back = buf(MAX * 2 * D * 4, S.MAP_READ | S.COPY_DST), uP = buf(16, S.UNIFORM | S.COPY_DST), uT = buf(16, S.UNIFORM | S.COPY_DST);
  const made = {}, pipe = (code, constants = {}) => made[code.length + JSON.stringify(constants)] ||= dev.createComputePipeline({ layout: 'auto', compute: { module: dev.createShaderModule({ code }), entryPoint: 'main', constants } });
  const step = (p, bufs, size) => ({ p, size, g: dev.createBindGroup({ layout: p.getBindGroupLayout(0), entries: bufs.map((buffer, binding) => ({ binding, resource: { buffer } })) }) }), tok = B => Math.ceil(B * T / 4), up = (a, b) => Math.ceil(a / b);
  const mul = (l, a, b, u = uT, cnt = tok) => step(pipe(LIN, { IN: l.i, OUT: l.o }), [u, a, l.w, l.sb, b], B => [up(cnt(B), 8), up(l.o / 4, 8), 1]), norm = (f, AT, a, b) => step(pipe(NORM, { AT }), [uT, a, f, b], B => [up(B * T, 32), 1, 1]), add = (f, AT, a) => step(pipe(ADD, { AT }), [uT, a, f, x], B => [3, up(B * T, 8), 1]);
  const plan = [mul(patch, pin, pe, uP, B => B * 64), step(pipe(POS), [pe, emb, x], B => [9, B, 1])];
  for (const l of L) plan.push(norm(l.f, 0, x, n), mul(l.q, n, q), mul(l.k, n, k), mul(l.v, n, v), step(pipe(ATT), [q, k, v, y], B => [65, 6, B]), mul(l.o, y, n), add(l.f, 192, n), norm(l.f, 288, x, n), mul(l.a, n, h), step(pipe(GELU), [uT, h], B => [12, up(B * T, 8), 1]), mul(l.b, h, n), add(l.f, 480, n));
  plan.push(norm(last, 0, x, n), step(pipe(OUTS), [n, out], B => [3, B, 1]));
  const e1 = await dev.popErrorScope(), e2 = await dev.popErrorScope(); if (e1 || e2) throw Error((e1 || e2).message.slice(0, 200)); let gone = ''; dev.lost.then(i => { gone = i.message || 'lost'; });
  // pictures: numbers of B pictures, 3 colours of 224 by 224 each. Answers 768 numbers for every picture.
  const cut = new Float32Array(MAX * 256 * IN);
  async function run(pics, B) {
    if (gone) throw Error('gpu ' + gone); for (let b = 0; b < B; b++) for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) { let o = (b * 256 + py * 16 + px) * IN; for (let c = 0; c < 3; c++) for (let j = 0; j < 14; j++) { const s = b * 150528 + c * 50176 + (py * 14 + j) * 224 + px * 14; for (let i = 0; i < 14; i++) cut[o++] = pics[s + i]; } }
    dev.queue.writeBuffer(pin, 0, cut, 0, B * 256 * IN); dev.queue.writeBuffer(uP, 0, new Uint32Array([B * 256, 0, 0, 0])); dev.queue.writeBuffer(uT, 0, new Uint32Array([B * T, 0, 0, 0]));
    const c = dev.createCommandEncoder(), p = c.beginComputePass(); for (const s of plan) { p.setPipeline(s.p); p.setBindGroup(0, s.g); p.dispatchWorkgroups(...s.size(B)); } p.end(); c.copyBufferToBuffer(out, 0, back, 0, B * 2 * D * 4); dev.queue.submit([c.finish()]);
    await back.mapAsync(GPUMapMode.READ, 0, B * 2 * D * 4); const r = new Float32Array(back.getMappedRange(0, B * 2 * D * 4).slice(0)); back.unmap(); return r;
  }
  // The test picture is made of waves. The right answer came with the file.
  const t = new Float32Array(150528 * 2); for (let b = 0; b < 2; b++) for (let yy = 0; yy < 224; yy++) for (let xx = 0; xx < 224; xx++) { const i = b * 150528 + yy * 224 + xx; t[i] = Math.sin(xx / 9) + Math.cos(yy / 17); t[i + 50176] = Math.sin((xx + yy) / 23); t[i + 100352] = Math.cos(xx * yy / 3000); }
  await run(t, 2); const t0 = performance.now(), got = await run(t, 2), ms = (performance.now() - t0) / 2; let same = 1; for (let b = 0; b < 2; b++) { let ab = 0, aa = 0, bb = 0; for (let i = 0; i < 768; i++) { const g = got[b * 768 + i]; ab += g * want[i]; aa += g * g; bb += want[i] ** 2; } same = Math.min(same, ab / Math.sqrt(aa * bb)); }
  if (!(same > .995)) { dev.destroy(); throw Error('gpu answer is off: ' + same); } // The list of covers: vec holds N rows of 128 small numbers
  let list = null; async function library(vec, N) {
    const size = Math.ceil(vec.byteLength / 16) * 16; if (size > dev.limits.maxStorageBufferBindingSize || size > dev.limits.maxBufferSize || N * 16 > dev.limits.maxStorageBufferBindingSize) return false; dev.pushErrorScope('out-of-memory');
    const b = dev.createBuffer({ size, usage: S.STORAGE, mappedAtCreation: true }); new Int8Array(b.getMappedRange()).set(vec); b.unmap(); const qb = buf(4 * 512, S.STORAGE | S.COPY_DST), yb = buf(N * 16, S.STORAGE | S.COPY_SRC), rb = buf(N * 16, S.MAP_READ | S.COPY_DST), ub = buf(16, S.UNIFORM | S.COPY_DST); if (await dev.popErrorScope()) return false;
    list = { N, qb, rb, yb, ub, s: step(pipe(SEEK, { N }), [ub, b, qb, yb], () => [Math.min(256, up(N, 128)), up(N, 32768), 1]) }; return true;
  }
  async function seek(vs) { // up to 4 fingerprints; answers how much every cover looks like each of them
    const B = vs.length, q = new Float32Array(B * 128); vs.forEach((v, i) => q.set(v, i * 128)); dev.queue.writeBuffer(list.qb, 0, q); dev.queue.writeBuffer(list.ub, 0, new Uint32Array([B, 0, 0, 0])); const c = dev.createCommandEncoder(), p = c.beginComputePass(); p.setPipeline(list.s.p); p.setBindGroup(0, list.s.g); p.dispatchWorkgroups(...list.s.size()); p.end(); c.copyBufferToBuffer(list.yb, 0, list.rb, 0, B * list.N * 4); dev.queue.submit([c.finish()]);
    await list.rb.mapAsync(GPUMapMode.READ, 0, B * list.N * 4); const a = new Float32Array(list.rb.getMappedRange(0, B * list.N * 4).slice(0)); list.rb.unmap(); return vs.map((_, i) => a.subarray(i * list.N, (i + 1) * list.N));
  }
  return { run, library, seek, ms, same, MAX, info: ad.info?.vendor || '' };
}
