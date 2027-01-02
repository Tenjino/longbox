// Copyright (c) 2026-2027 Matan Adler. All rights reserved.
// Reads the barcode of a comic in the live camera picture. It works beside the screen, so the picture never stutters.
// A barcode names the exact cover, also of variants that no cover library has.
let z = null;
// Where to look, how big, how strong the contrast and how far to turn. The barcode sits at the bottom, left or right, and sometimes stands on its side.
const TRY = [[0, .5, 1, 1, 1, 1, 0], [0, .48, .55, 1, 1.7, 0, 0], [.45, .48, 1, 1, 1.7, 0, 0], [0, 0, 1, 1, 1, 0, 0], [0, .48, .55, 1, 1.4, 1, 3], [.45, .48, 1, 1, 1.4, 1, -3], [0, .5, 1, 1, 1.3, 1, 2], [0, .48, .55, 1, 2.2, 1, -2]];
const start = base => z ||= (async () => { importScripts(base + 'zxing-reader.js'); await ZXingWASM.prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? base + 'zxing_reader.wasm' : pre + p }, fireImmediately: true }); return ZXingWASM; })();
async function read(img, n, tilt) {
  const [x0, y0, x1, y1, k0, strong, deg] = TRY[n % TRY.length], w = img.width * (x1 - x0), h = img.height * (y1 - y0), k = Math.min(k0, 1700 / Math.max(w, h)), c = new OffscreenCanvas(Math.round(w * k), Math.round(h * k)), x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.translate(c.width / 2, c.height / 2); x.rotate(deg * Math.PI / 180 - (n % 2 ? tilt : 0)); x.drawImage(img, img.width * x0, img.height * y0, w, h, -c.width / 2, -c.height / 2, c.width, c.height);
  const im = x.getImageData(0, 0, c.width, c.height), p = im.data; if (strong) for (let i = 0; i < p.length; i += 4) { const v = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11 - 128) * 1.6 + 128; p[i] = p[i + 1] = p[i + 2] = v; }
  for (const eanAddOnSymbol of ['Require', 'Ignore']) { const r = (await z.readBarcodes(im, { formats: eanAddOnSymbol === 'Ignore' ? ['EAN13'] : ['UPCA', 'EAN13'], tryHarder: true, eanAddOnSymbol, maxNumberOfSymbols: 1 })).find(r => r.isValid !== false && r.text); if (r && (eanAddOnSymbol === 'Require' || /^97[89]/.test(r.text))) return r.text; }
  return '';
}
onmessage = async e => {
  const m = e.data; let text = ''; try { z = await start(m.base); text = await read(m.img, m.n, m.tilt || 0); } catch { /* no barcode this time */ } m.img?.close?.(); postMessage({ k: m.k, text });
};
