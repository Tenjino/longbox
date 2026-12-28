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
// Cover lettering is hard to read, but the printed label on a graded comic is not, so that is tried first, zoomed in.
const BANDS = [[.2, .55], [.18, .34], [0, .3], [.22, .31], [0, .14]];
const band = (c, [y0, y1]) => { const h = c.height * (y1 - y0), k = 1800 / c.width, d = document.createElement('canvas'); d.width = 1800; d.height = h * k; d.getContext('2d').drawImage(c, 0, c.height * y0, c.width, h, 0, 0, d.width, d.height); return d; };
export function readLabel(text) {
  let m = null; for (const l of text.split(/\n+/)) { const x = /([A-Z][A-Za-z0-9:'&.,\- ]{2,60}?)\s*#\s?(\d{1,4})\b/.exec(l); if (x) { m = x; break; } }
  if (!m) return null; const d = /omics,?\s*(1[0-2]|[1-9])\s?\/?\s?(\d{2})\b/.exec(text) || /\b(1[0-2]|[1-9])\/(\d{2})\b(?!\/)/.exec(text), y = d ? +d[2] : -1;
  const g = /(?:^|\s)(10\.0|9\.[024689]|[1-8]\.[058])(?=\s|$)/.exec(text);
  return { name: m[1].replace(/\s+/g, ' ').trim(), num: String(+m[2]), year: y < 0 ? 0 : y > 34 ? 1900 + y : 2000 + y, grade: g ? g[1] : '', slab: /CGC|signature|universal|grade|pages/i.test(text) || !!g };
}
export async function readCover(canvas, onStep) {
  if (!ocr) ocr = (async () => { await script('https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js'); return Tesseract.createWorker('eng', 1); })().catch(e => { ocr = null; throw e; });
  const w = await ocr, go = async (c, mode) => { await w.setParameters({ tessedit_pageseg_mode: mode }); return (await w.recognize(c)).data.text || ''; };
  let all = '', step = 0, l = null;
  for (const [n, b] of BANDS.entries()) {
    const c = band(canvas, b); if (n < 2) onStep?.(++step);
    for (const mode of ['3', '11']) { all += '\n' + await go(c, mode); l = readLabel(all); if (l?.slab && l.year && l.grade) return { text: all, label: l }; }
    if (n > 0 && !/CGC|CBCS|universal|signature|comics, ?\d/i.test(all)) break; // no sign of a grading label
  }
  if (l?.slab) return { text: all, label: l };
  onStep?.(++step); return { text: all + '\n' + await go(canvas, '11'), label: null };
}
export const near = (a, b) => { if (a === b) return 1; if (Math.abs(a.length - b.length) > 2 || a.length < 4) return 0; const p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let q = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, q + (a[i - 1] !== b[j - 1])); q = t; } } return p[b.length] <= (b.length > 6 ? 2 : 1) ? .8 : 0; };
export const numberFrom = text => (/(?:#|no\.?\s?)\s?(\d{1,3})\b/i.exec(text) || [])[1] || '';
