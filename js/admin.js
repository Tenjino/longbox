// Copyright (c) 2026-2027 Matan Adler. All rights reserved.
// The administrator: gets every new version first, tries it on the own phone, and releases it to everybody with one button.
import * as A from './cloud.js';
export function admin(x) {
  const { kv, ask, toast, render, user, check } = x, now = { me: 0, live: 0, test: 0, out: 0 }; let asked = 0;
  const is = () => !!user() && kv.get('admin', '') === user().id, first = () => is() && kv.get('first', 1) === 1;
  async function look() { const u = user(); if (!u || Date.now() - asked < 6e5) return; asked = Date.now(); try { const yes = await A.isAdmin(), was = is(); kv.set('admin', yes ? u.id : ''); if (yes !== was) { render(true); check(); } } catch { asked = 0; } }
  const released = async () => { look(); return A.released().catch(() => 0); };
  const setting = () => { look(); if (!is()) return ''; const t = now.test, mine = now.me, open = t && now.out < t;
    return `<section class="adm"><h2>Administrator <span>Only you see this</span></h2><div class="set"><span>You have</span><b>Version ${mine || '...'}</b></div><div class="set"><span>Everybody else has</span><b>Version ${now.live || '...'}</b></div>
    <label class="set" style="cursor:pointer"><span>New versions come to me first<small class="soft" style="display:block">You try them, the others wait until you release.</small></span><input type="checkbox" data-adm ${first() ? 'checked' : ''} style="width:26px;height:26px"></label>
    ${open && mine === t ? `<button class="btn wide" style="margin-top:14px" data-act="release">Release version ${t} to everybody</button><button class="btn alt wide" style="margin-top:10px" data-act="stepback">Go back to version ${now.live}</button><p class="soft small" style="margin-top:10px">You are trying version ${t}. Your comics are the same in both versions.</p>` : open ? `<p class="soft small" style="margin-top:10px">Version ${t} is waiting to be tried.</p><button class="btn wide" style="margin-top:10px" data-act="trynow">Try version ${t}</button>` : '<p class="soft small" style="margin-top:10px">Nothing is waiting. Everybody has the newest version.</p>'}<button class="btn alt wide" style="margin-top:10px" data-act="gatedemo">See the page new users must accept</button></section>`; };
  const to = v => { try { if (v) localStorage.setItem('lb.run', v); else localStorage.removeItem('lb.run'); localStorage.removeItem('lb.runtry'); } catch { return; } location.reload(); };
  document.addEventListener('change', e => { if (e.target.matches?.('[data-adm]')) { kv.set('first', e.target.checked ? 1 : 0); check(); } });
  // true, false, or null while nobody has asked the database yet
  const known = () => { look(); const k = kv.get('admin', null); return !user() ? false : k === user().id ? true : k === '' ? false : null; };
  return { now, first, known, released, setting, act: {
    release: () => ask(`Release version ${now.test}?`, 'Everybody who uses the app gets this version. They see "New Update Available" the next time they open it.', 'Release', async () => { try { await A.release(now.test); now.out = now.live = now.test; render(true); toast(`Version ${now.test} is released`); check(); } catch (e) { toast(e.code === 'offline' ? 'No internet. Try again later.' : 'This did not work. Nothing was changed.'); } }),
    stepback: () => ask(`Go back to version ${now.live}?`, 'You get the version that everybody has. Your comics stay exactly as they are.', 'Go back', () => { kv.set('first', 0); to(''); }),
    trynow: () => { kv.set('first', 1); to('v' + now.test); } } };
}
