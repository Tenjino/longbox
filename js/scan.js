// Barcode reading and cover text, both done on the phone.
const VENDOR = new URL('../vendor/', import.meta.url).href;
let zx, ocr;
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('load')); document.head.append(s); });
async function reader() {
  if (!zx) zx = (async () => { await script(VENDOR + 'zxing-reader.js'); await ZXingWASM.prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? VENDOR + 'zxing_reader.wasm' : pre + p }, fireImmediately: true }); return ZXingWASM; })().catch(e => { zx = null; throw e; });
  return zx;
}
// The 5 small digits beside a comic barcode: issue (3), cover (1), printing (1).
export function decodeUPC(text) {
  let d = text.replace(/\D/g, ''); if (d.length === 13 || d.length === 18) d = d.replace(/^0/, '');
  const main = d.slice(0, 12), add = d.slice(12);
  if (main.length !== 12) return null;
  const pub = /^7596060|^0714860|^714860/.test(main) ? 'Marvel' : /^7619413|^0709893|^709893/.test(main) ? 'DC' : '';
  const r = { upc: main, pub };
  if (add.length === 5) Object.assign(r, { num: String(+add.slice(0, 3)), cover: +add[3], printing: +add[4] });
  else if (add.length === 2) r.month = +add;
  return r;
}
// The 5 small digits name the issue, but they only read at some sizes and angles, so several are tried.
// Older comics have no small digits, so a plain read is the fallback.
const POSES = [[1, 0], [.75, 0], [.62, 0], [1, 3], [.75, -3], [.85, 0], [.7, 4], [1.4, 1]];
const pose = (c, [k, deg]) => { const d = document.createElement('canvas'); d.width = c.width * k; d.height = c.height * k; const x = d.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, d.width, d.height); x.translate(d.width / 2, d.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(c, -d.width / 2, -d.height / 2, d.width, d.height); return x.getImageData(0, 0, d.width, d.height); };
const once = async (z, img, eanAddOnSymbol) => { const r = (await z.readBarcodes(img, { formats: ['UPCA', 'EAN13'], tryHarder: true, eanAddOnSymbol, maxNumberOfSymbols: 1 })).find(r => r.isValid !== false && r.text); return r ? decodeUPC(r.text) : null; };
export async function readBarcode(canvas) {
  const z = await reader(); for (const p of POSES) { const d = await once(z, pose(canvas, p), 'Require'); if (d) return d; }
  return once(z, pose(canvas, POSES[0]), 'Read');
}
// One quick look per camera frame. Gives up on the small digits after a few seconds on the same barcode.
export function liveReader() {
  let n = 0, plain = 0;
  return async canvas => { const z = await reader(), img = pose(canvas, POSES[n++ % POSES.length]), d = await once(z, img, 'Require'); if (d) return d; const p = await once(z, img, 'Read'); return p && ++plain > 9 ? p : null; };
}
export async function readText(canvas, onStep) {
  if (!ocr) ocr = (async () => { await script('https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js'); return Tesseract.createWorker('eng', 1, { logger: m => onStep?.(m) }); })().catch(e => { ocr = null; throw e; });
  const w = await ocr; const { data } = await w.recognize(canvas); return data.text || '';
}
const norm = t => t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const near = (a, b) => { if (a === b) return 1; if (Math.abs(a.length - b.length) > 2 || a.length < 4) return 0; const p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let q = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, q + (a[i - 1] !== b[j - 1])); q = t; } } return p[b.length] <= (b.length > 6 ? 2 : 1) ? .8 : 0; };
export function matchSeries(text, list) {
  const words = norm(text).split(' ').filter(w => w.length > 1); if (!words.length) return [];
  return list.map(s => { const n = norm(s.name).split(' ').filter(w => !['the', 'of', 'and', 'on', 'in'].includes(w)); const hit = n.reduce((t, w) => t + Math.max(0, ...words.map(x => near(x, w))), 0); return { s, score: hit / n.length + hit * .05 }; }).filter(x => x.score >= .5).sort((a, b) => b.score - a.score).slice(0, 8).map(x => x.s);
}
export const numberFrom = text => (/(?:#|no\.?\s?)\s?(\d{1,3})\b/i.exec(text) || [])[1] || '';
