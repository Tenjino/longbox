// Copyright (c) 2026-2027 Matan Adler. All rights reserved.
// "Which cover is yours?" One issue is often sold with several covers, and each has its own price. The user picks by picture, by the small digits of the barcode or by the artist.
// Which covers exist comes from the barcodes in the Grand Comics Database, the pictures from Comic Vine or from the user's own camera.
import { build, bySlug, otherCovers } from './find.js';
import { local } from './api.js';
import { readBarcode } from './scan.js';
import { finderOn, identify } from './finder.js';
const nth = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
// "Jim Lee, Cover 2, Printing 3" and back
export const readCoverName = t => { const s = String(t || ''), n = /\bcover (\d)\b/i.exec(s), p = /\bprinting (\d)\b/i.exec(s); return { n: n ? +n[1] : 0, p: p ? +p[1] : 0, name: s.replace(/\b(cover|printing) \d\b/gi, '').split(',').map(w => w.trim()).filter(w => w && !/^(variant cover|standard|variant)$/i.test(w)).join(', ') }; };
export const coverName = ({ n, p, name, pic }) => [name || (pic && !(n > 1) && !(p > 1) ? 'Variant cover' : ''), n > 1 ? `Cover ${n}` : '', p > 1 ? `Printing ${p}` : ''].filter(Boolean).join(', ');
export function covers(x) {
  const { S, $, esc, sheet, stack, toast, I, photos, db } = x;
  // All covers with a barcode: [cover, printing, page at comics.org]
  async function codes(it) {
    if (!/^\d+$/.test(it.num || '') || it.book) return []; await build(S.catalog.series).catch(() => {}); const gid = bySlug(it.ss)?.gid || +(/^g(\d+)$/.exec(it.ss || '')?.[1] || 0); if (!gid) return [];
    const t = (await local(`gcd/c/${gid % 1024}.json`, null))?.[gid]?.[String(+it.num)]; return t ? t.split(' ').map(e => { const [k, id] = e.split(':'); return [+k[0], +k[1], +id]; }) : [];
  }
  // The pictures, the normal cover first
  async function pics(it) { const l = it.cid ? await otherCovers(it.cid).catch(() => []) : []; return l.length ? [...new Set([l.includes(it.img) ? it.main : it.img, ...l].filter(Boolean))] : []; }
  const sample = (num, n, p) => `<svg class="bcs" viewBox="0 0 250 92" role="img" aria-label="Example of a barcode with five small digits beside it"><rect width="250" height="92" fill="#fff"/>${Array.from({ length: 34 }, (_, i) => `<rect x="${12 + i * 4}" y="10" width="${[1.4, 2.6, 1.4, 3][(i * 7 + 3) % 4]}" height="58" fill="#16130f"/>`).join('')}<text x="80" y="84" text-anchor="middle">761941 391632</text>${Array.from({ length: 15 }, (_, i) => `<rect x="${172 + i * 4}" y="34" width="${[1.4, 2.6, 1.4][(i * 5) % 3]}" height="34" fill="#16130f"/>`).join('')}<rect x="206" y="8" width="17" height="23" fill="#ffd21f"/><rect x="224" y="8" width="17" height="23" fill="#7fd6f7"/><text class="b" x="171" y="26">${esc(String(num).padStart(3, '0').slice(-3))}</text><text class="b" x="209" y="26">${n}</text><text class="b" x="227" y="26">${p}</text></svg>`;
  function open(it, save) {
    const mine = S.items.some(i => i.id && i.id === it.id), was = readCoverName(it.variant), one = { ...was, img: '', shot: null }; let list = null, seen = [], busy = '', moved = 0;
    const m = sheet(() => {
      const ns = [...new Set((list || []).map(c => c[0]))], ps = [...new Set((list || []).filter(c => !one.n || c[0] === one.n).map(c => c[1]))], hit = (list || []).find(c => c[0] === (one.n || 1) && c[1] === (one.p || 1)), total = Math.max(seen.length, ns.length);
      if (one.n > 1 && !ns.includes(one.n)) ns.push(one.n); if (one.p > 1 && !ps.includes(one.p)) ps.push(one.p); ns.sort(); ps.sort();
      return `<p class="soft">${esc(it.series)}${it.num ? ' #' + esc(it.num) : ''}${total > 1 ? `. I know ${total} covers of it.` : ''} Another cover can have another price.</p>
      ${seen.length > 1 ? `<h3 class="gh">Tap the one you have</h3><div class="cpick">${seen.map((u, k) => `<button data-act="cpic" data-v="${k}" aria-pressed="${one.img === u}" aria-label="${k ? `Cover picture ${k + 1}` : 'The normal cover'}"><img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer"><small>${k ? 'Variant' : 'Normal'}</small></button>`).join('')}</div>` : ''}
      ${list === null ? '<p class="soft" role="status" style="padding:16px 0">Looking up the covers</p>' : `<h3 class="gh">${seen.length > 1 ? 'Not in the pictures? ' : ''}Use the barcode</h3>
      <div class="bcx">${sample(it.num || 3, one.n || 1, one.p || 1)}<p class="small">Small digits stand beside the barcode. The <mark class="m1">first color</mark> is the cover, the <mark class="m2">second</mark> is the printing.</p></div>
      <label class="btn alt wide">${I('cam')}${busy === 'code' ? 'Reading the barcode' : 'Read the barcode for me'}<input type="file" accept="image/*" capture="environment" data-ccode hidden></label>
      ${ns.length > 1 ? `<p class="clab">Or choose the cover</p><div class="chips wrap">${ns.map(n => `<button class="chip" data-act="cn" data-v="${n}" aria-pressed="${(one.n || (one.img && one.img !== seen[0] ? -1 : 1)) === n}">${n === 1 ? '1, normal' : n}</button>`).join('')}</div>` : ''}
      ${ps.length > 1 ? `<p class="clab">Printing</p><div class="chips wrap">${ps.map(n => `<button class="chip" data-act="cp" data-v="${n}" aria-pressed="${(one.p || 1) === n}">${nth(n)}</button>`).join('')}</div>` : ''}
      ${hit && ns.length > 1 ? `<p class="small" style="margin-top:12px"><a href="https://www.comics.org/issue/${hit[2]}/" target="_blank" rel="noopener">Look at cover ${hit[0]}${hit[1] > 1 ? `, ${nth(hit[1])} printing` : ''} at the Grand Comics Database</a></p>` : ''}`}
      <h3 class="gh">Who drew this cover?</h3><p class="small">Only for a special cover. Price guides list them by the artist, so this finds the right price.</p>${x.field('c-who', 'Artist or name of the cover', `<input id="c-who" value="${esc(one.name)}" placeholder="For example: Jim Lee" autocomplete="off">`)}
      ${mine ? `<label class="btn alt wide" style="margin-top:10px">${I('cam')}${busy === 'photo' ? 'Looking at your photo' : one.shot ? 'Take another photo' : 'Take a photo of my cover'}<input type="file" accept="image/*" data-cphoto hidden></label><p class="soft small" style="margin-top:6px">${finderOn() ? 'The photo becomes its picture, and the app tries to name the artist.' : 'The photo becomes its picture in your collection.'}</p>${one.shot ? `<img class="cshot" src="${one.shot}" alt="Your photo">` : ''}` : ''}
      <div class="cend"><p><b>${esc(coverName({ ...one, pic: one.img && one.img !== seen[0] }) || 'Normal cover')}</b></p><button class="btn" data-act="csave">Save</button></div>`;
    }, { full: true, title: 'Which cover is yours?' });
    const draw = () => { if (stack.includes(m)) { const w = $('#c-who', m.el); if (w) one.name = w.value.trim(); m.draw(); } };
    m.el.addEventListener('input', e => { if (e.target.id === 'c-who') { one.name = e.target.value.trim(); $('.cend b', m.el).textContent = coverName({ ...one, pic: one.img && one.img !== seen[0] }) || 'Normal cover'; } });
    const picture = async (f, max) => { const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), c = document.createElement('canvas'), q = Math.min(1, max / Math.max(b.width, b.height)); c.width = b.width * q; c.height = b.height * q; c.getContext('2d', { willReadFrequently: true }).drawImage(b, 0, 0, c.width, c.height); return c; };
    m.el.addEventListener('change', async e => {
      const f = e.target.files?.[0]; if (!f || busy) return; const code = e.target.matches('[data-ccode]'); if (!code && !e.target.matches('[data-cphoto]')) return; busy = code ? 'code' : 'photo'; draw();
      try {
        if (code) {
          const b = await readBarcode(await picture(f, 2400), await picture(f, 1100)).catch(() => null);
          if (!b) toast('I could not read it. Go closer, so the barcode fills the picture.'); else if (!b.num) toast('The small digits beside it did not read. Go closer, or choose below.');
          else if (String(b.num) !== String(it.num).replace(/^0+(?=\d)/, '')) toast(`This is the barcode of #${b.num}, not of #${it.num}`); else { one.n = b.cover || 1; one.p = b.printing || 1; if (one.n > 1) one.img = ''; toast(`Cover ${one.n}${one.p > 1 ? `, ${nth(one.p)} printing` : ''}`); }
        } else {
          one.shot = await x.shrink(f); draw(); if (finderOn()) { const a = await identify(one.shot).catch(() => null); if (a?.num && a.num !== String(it.num)) toast(`This looks like ${a.name} #${a.num}. Is it the right comic?`, 6000); else if (a?.variant) { const w = $('#c-who', m.el), t = readCoverName(a.variant).name.replace(/\b(variant|cover|by)\b/gi, ' ').replace(/\s+/g, ' ').trim(); if (w && t && !w.value.trim()) { w.value = one.name = t; toast(`Looks like the cover by ${t}. Change it if that is wrong.`, 6000); } } }
        }
      } catch { toast('That picture could not be opened'); } busy = ''; draw();
    });
    m.act = {
      cpic: k => { const u = seen[+k]; one.img = u; one.n = +k ? 0 : 1; one.p = one.p || 1; if (!+k) { one.name = ''; const w = $('#c-who', m.el); if (w) w.value = ''; } moved = 1; draw(); },
      cn: v => { one.n = +v; one.img = +v === 1 ? seen[0] || '' : ''; if (list && !list.some(c => c[0] === one.n && c[1] === (one.p || 1))) one.p = list.find(c => c[0] === one.n)?.[1] || 1; moved = 1; draw(); },
      cp: v => { one.p = +v; moved = 1; draw(); },
      csave: async () => {
        const w = $('#c-who', m.el); if (w) one.name = w.value.trim(); const pic = one.img && one.img !== seen[0], l = pic ? await otherCovers(it.cid).catch(() => []) : [];
        const to = { variant: coverName({ ...one, pic }), vn: pic ? l.indexOf(one.img) + 1 || undefined : undefined, ...(one.img ? { img: one.img } : one.n > 1 && seen[0] ? { img: seen[0] } : {}), ...(seen[0] ? { main: seen[0] } : {}) };
        x.pop(); save(to, one.shot);
      },
    };
    (async () => { const [c, p] = await Promise.all([codes(it).catch(() => []), pics(it).catch(() => [])]); list = c; seen = p; if (!moved && p.length) { const at = it.img && p.includes(it.img) ? it.img : ''; one.img = one.n > 1 ? '' : at; } draw(); })();
    return m;
  }
  return { open, codes };
}
