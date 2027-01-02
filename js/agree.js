// Copyright (c) 2026-2027 Matan Adler. All rights reserved.
// The agreement (Terms of Use and Copyright), and the page where a new user accepts it before using the app.
// Changed ANYTHING in the text (the owner wants this for every change, a mail address too)? Give it a new number in V and say in CHANGED what is different: everybody who accepted an older one is asked again, once.
import { hash } from './cloud.js';
import { APP } from './data.js';
export const V = '1.1', OWNER = 'Matan Adler', LINE = `Copyright \u00a9 2026\u20132027 ${OWNER}. All rights reserved.`;
const CHANGED = ['Our contact address is now @MAIL@.', 'Part 14: from now on we ask you to agree again after every change, not only after an important one.'];
// Only corrected spelling or layout does not ask again. Part 14.2 promises to show it in Settings with its date, for example '5 March 2027: a spelling mistake in part 3'
const SMALL = '';
const MAIL = ['boxdive.app', 'gmail.com'].join('@');   // put together here, so address-collecting robots do not find it in the code
const TEXT = `<p><b>Version 1.1, 2 January 2027</b></p>
<p>Copyright © 2026–2027 <b>Matan Adler</b>. All rights reserved.</p>
<h3>The short version</h3>
<p>This summary helps you read. The numbered sections below are the agreement.</p>
<ul><li>Boxdive is free, for your own private comic collection.</li><li>Your comics, photos and notes stay yours.</li><li>The app itself belongs to its owner. You may use it, but you may not copy it, republish it or sell it.</li><li>Prices are a guide, not an appraisal.</li><li>We save your collection so you don’t lose it, and we don’t sell your data.</li></ul>
<h3 id="t1">1. Who this agreement is between</h3>
<p>1.1. “<b>We</b>”, “<b>us</b>” and “<b>the owner</b>” mean <b>Matan Adler</b>, Israel. Contact: <b>@MAIL@</b>.</p>
<p>1.2. “<b>You</b>” means the person who creates a Boxdive account or uses the app.</p>
<p>1.3. “<b>Boxdive</b>” or “<b>the app</b>” means the Boxdive web app, its code, screens, drawings, videos, texts, name, logo and icon, its online account service, and every newer or test version of them.</p>
<h3 id="t2">2. You have to accept before you use the app</h3>
<p>2.1. You accept this agreement by ticking the empty box next to “By ticking this box and tapping Agree and continue, I agree to the Terms of Use and Copyright” and then tapping <b>Agree and continue</b>.</p>
<p>2.2. If you don’t agree, tap <b>I don’t agree</b>. Then you can’t create an account or use the app, and we don’t save anything about you.</p>
<p>2.3. We keep a record of your acceptance: the version of this text, and the date and time. It is kept on your phone, and in your account when you have one. You can read, save and print this text at any time in Settings.</p>
<p>2.4. You have to be 18 or older. If you are younger, a parent or legal guardian has to read this agreement and accept it for you.</p>
<h3 id="t3">3. Copyright and ownership</h3>
<p>3.1. <b>What is ours.</b> As far as the law protects them, the owner holds all rights in Boxdive. This includes:</p>
<ul><li>the computer code, as a literary work;</li><li>the texts, explanations and messages;</li><li>the drawings, icons, logo and animated videos, including the invented comics in them;</li><li>the design of the screens, and the way the parts were chosen, arranged and combined;</li><li>lists we made ourselves, in the way we selected and arranged them. The series library in 3.5 is not one of them.</li></ul>
<p>3.2. <b>The law behind it.</b> These rights are protected by the Israeli Copyright Act, 2007, by the Berne Convention in its other member countries, and by other laws that apply, such as the laws on trade marks and unjust enrichment.</p>
<p>3.3. <b>What is not ours.</b> Comic titles, covers, characters, logos and stories belong to their publishers and creators. Prices and comic data belong to the sources shown next to them. Boxdive is not connected to, sponsored by or approved by any comic publisher, price guide or grading company. We show their names only to say which comic or service is meant.</p>
<p>3.4. <b>What nobody owns.</b> Ideas, methods, facts and plain data are free for everyone. This agreement doesn’t claim them. You may make your own comic app from your own ideas and your own work. You may not make it by copying ours.</p>
<p>3.5. <b>Parts made by others.</b> Some parts have their own licences. The library of comic series, issue numbers and barcodes is adapted from the <a href="https://www.comics.org" target="_blank" rel="noopener">Grand Comics Database</a> under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>, and everyone may reuse that library under that licence. The fonts Bowlby One and Barlow use the SIL Open Font License, and the barcode reader zxing-wasm uses the MIT licence. Nothing in this agreement limits the rights those licences give you.</p>
<p>3.6. <b>Code you can see is not free code.</b> The app’s code can be read in a browser and in a public code library. That does not make it open source, and it gives you no permission to use it beyond section 4, the rules of the website that hosts it, and the law.</p>
<h3 id="t4">4. What you may do</h3>
<p>4.1. While this agreement is in force, we give you a personal, free licence to use Boxdive on your own devices for your own collection. It is not exclusive, you can’t pass it on, and it ends when this agreement ends.</p>
<p>4.2. You may share pictures of your own collection, including screens the app makes for sharing.</p>
<p>4.3. You may tell others about Boxdive and send them its official address.</p>
<h3 id="t5">5. What you may not do</h3>
<p>Unless we agree in writing first, or the law allows it no matter what an agreement says, you may not:</p>
<ol><li>copy, publish, sell, rent or give away the app, its code, drawings, texts or videos, or a substantial part of them;</li><li>put the app online at another address, or publish it under another name;</li><li>change, translate or build on our code, texts or drawings to make another app or service;</li><li>copy our screens, drawings and texts so closely that people could think the copy is Boxdive or comes from us;</li><li>take the app’s code apart, except where the law allows it, for example to make other software work together with it;</li><li>collect data from Boxdive with robots, scripts or other automatic tools, except data you may reuse under a licence named in 3.5;</li><li>use Boxdive, its code or its texts to train an artificial intelligence system;</li><li>remove or hide a copyright notice, our name or the name of a source;</li><li>use the name Boxdive, its logo or its icon for another product, or in a way that suggests we stand behind it;</li><li>try to get into another person’s account, get around a limit or a lock, or disturb the service;</li><li>use Boxdive for something illegal, or to upload pictures you have no right to use;</li><li>publish a test version, or give others access to it.</li></ol>
<p>To ask for permission, write to <b>@MAIL@</b>. A permission is valid only in writing and only for what it names.</p>
<h3 id="t6">6. Your account</h3>
<p>6.1. Use your own email address and a password that you use nowhere else. Don’t share your password.</p>
<p>6.2. Tell us if you think somebody else is in your account.</p>
<p>6.3. You can delete your account at any time in Settings. This deletes what we saved online for you. The comics on your phone stay there until you delete them.</p>
<h3 id="t7">7. Your comics, photos and notes</h3>
<p>7.1. Everything you add stays yours.</p>
<p>7.2. You allow us to store, copy and send your content only as far as needed to run Boxdive for you: to save it, to show it on your devices and to bring it back. This permission ends when you delete the content or your account.</p>
<p>7.3. We don’t use your content for advertising, we don’t sell it, and we don’t use it to train artificial intelligence.</p>
<h3 id="t8">8. Prices are a guide</h3>
<p>8.1. Prices and grades in Boxdive come from other sources or are estimates. They can be wrong, old or for another version of the comic. A price with ~ is a rough guess.</p>
<p>8.2. Boxdive does not give an appraisal, financial advice or a promise that you can sell for that price. Check an important price yourself before you buy, sell, insure or grade a comic.</p>
<h3 id="t9">9. Services from other companies</h3>
<p>9.1. Some functions need a service from another company, for example Google’s AI with your own key. That company’s terms apply between you and that company. Google asks that users of its key are 18 or older.</p>
<p>9.2. Your key belongs to you. Keep it secret. If you add a payment method at that company, its costs are yours.</p>
<p>9.3. Other companies can change or stop their services. Then a part of Boxdive can stop working.</p>
<h3 id="t10">10. Privacy: what we save and why</h3>
<p>10.1. You don’t have to give us any data. No law requires it. But without an email address you can’t have an account, and your comics can’t be saved online.</p>
<p>10.2. We are responsible for this data. Our name and contact are in section 1.</p>
<dl><div><dt>Email address and password</dt><dd><b>Why:</b> To let you in, and to send a new password</dd><dd><b>Who else handles it:</b> Supabase, our online storage, in Ireland. It keeps the password only in scrambled form. The mail service that sends our account mails sees only the address</dd></div><div><dt>Your comics, prices, notes, settings and photos</dt><dd><b>Why:</b> To save them and bring them back on a new phone</dd><dd><b>Who else handles it:</b> Supabase</dd></div><div><dt>Your Google or Comic Vine key</dt><dd><b>Why:</b> So you don’t have to enter it again</dd><dd><b>Who else handles it:</b> Supabase. The key is locked with your password first, so neither we nor Supabase can read it</dd></div><div><dt>The version of this agreement you accepted, with date and time</dt><dd><b>Why:</b> To prove what was agreed</dd><dd><b>Who else handles it:</b> Supabase</dd></div><div><dt>Technical data, such as your internet address</dt><dd><b>Why:</b> To deliver the app and keep it safe</dd><dd><b>Who else handles it:</b> GitHub and Supabase</dd></div></dl>
<p>10.3. <b>Photos and questions you send to Google.</b> If you turn on your own Google key, the app sends comic photos and questions straight from your phone to Google. On Google’s free plan, Google may use them to improve its products. So photograph only the comic.</p>
<p>10.4. <b>Other websites the app contacts.</b> To show covers, news and exchange rates, your phone loads them from other websites. Those websites can see your internet address, as with any website you visit.</p>
<p>10.5. We show no advertising, we don’t follow you on other websites, and we don’t sell or rent your data. We give it to others only as described here, or when the law requires it.</p>
<p>10.6. The owner can technically reach the saved collections, because someone has to run the storage. We look at them only to fix a problem you report, to keep the service safe, or when the law requires it.</p>
<p>10.7. You have the right to see your data and to have wrong data corrected, under sections 13 and 14 of the Israeli Protection of Privacy Law, 1981. You can do most of this in the app. For the rest, write to <b>@MAIL@</b>. If you live in another country, you may have more rights there, and we respect them.</p>
<p>10.8. We keep your data as long as you have an account. When you delete your account, we delete it. Safety copies at our storage company can exist for a short time after that.</p>
<h3 id="t11">11. If somebody breaks this agreement</h3>
<p>11.1. If you break section 5, we can ask you to stop, close your account, and ask a website or app store to remove a copy.</p>
<p>11.2. Unless the breach is serious or urgent, we first write to you and give you 7 days to fix it. Before we close an account, you get the chance to save your own collection, unless the law or the safety of others prevents it.</p>
<p>11.3. We can also go to court and ask for everything the law allows. This includes an order to stop, the removal of copies, an account of the profits that were made, and damages. Under section 56 of the Israeli Copyright Act, a court can award up to 100,000 shekels for each infringement without proof of damage.</p>
<p>11.4. If we don’t act on one breach, we don’t give up our rights.</p>
<h3 id="t12">12. Copyright complaints</h3>
<p>If you think something in Boxdive uses your work without permission, write to <b>@MAIL@</b>. Name the work, say where it appears, and tell us how to reach you. We check every complaint and remove what should not be there.</p>
<h3 id="t13">13. What we promise, and what we don’t</h3>
<p>13.1. We take reasonable care to keep Boxdive working and your data safe. Boxdive is a small, free service, so we can’t promise that it always works, has no mistakes or stays available forever.</p>
<p>13.2. Keep a backup of an important collection. Settings has a button for it.</p>
<p>13.3. As far as the law allows, we are not responsible for indirect loss, such as a missed sale or a purchase based on a wrong price.</p>
<p>13.4. Nothing in this agreement limits our responsibility for injury to a person, for damage we cause on purpose, or for anything else that the law does not let us limit. Your rights as a consumer stay as they are.</p>
<h3 id="t14">14. Changes</h3>
<p>14.1. If we change this agreement, the app shows you the new text, says what changed, and asks you to agree again. It asks once for every change. If you don’t agree, you can save your collection and delete your account.</p>
<p>14.2. We don’t ask again when we only correct spelling or layout and the meaning stays the same. Such a correction is shown in Settings with its date.</p>
<p>14.3. We can change or stop parts of the app. If we stop the whole service, we tell you at least 30 days before, when that is possible, so you can save your collection.</p>
<h3 id="t15">15. Ending this agreement</h3>
<p>15.1. You can end it at any time by deleting your account.</p>
<p>15.2. After it ends, your permission to use the app ends too. Sections 3, 5, 11, 13 and 16 stay in force as far as they still matter.</p>
<h3 id="t16">16. Law and court</h3>
<p>16.1. Israeli law applies. If you are a consumer in another country, you keep the protection that the law of your country gives you and that an agreement can’t take away.</p>
<p>16.2. A dispute goes to the court that has authority under the law. This agreement does not take away your right to go to court.</p>
<p>16.3. If a court finds one sentence not valid, the rest stays valid.</p>
<p>16.4. If this text is translated, the English text decides, unless the law says otherwise.</p>
<hr>
<p>Copyright © 2026–2027 <b>Matan Adler</b>. All rights reserved. Boxdive is not connected to any comic publisher, price guide or grading company.</p>`.replaceAll('@MAIL@', `<a href="mailto:${MAIL}">${MAIL}</a>`), SHORT = `<ul><li>Boxdive is free, for your own private comic collection.</li><li>Your comics, photos and notes stay yours.</li><li>The app itself belongs to its owner. You may use it, but you may not copy it, republish it or sell it.</li><li>Prices are a guide, not an appraisal.</li><li>We save your collection so you don’t lose it, and we don’t sell your data.</li></ul>`;
const BOX = 'By ticking this box and tapping <b>Agree and continue</b>, I agree to the Terms of Use and Copyright.';
export function agree(x) {
  const { S, kv, $, esc, sheet, stack, closeAll, toast, user, signIn, admin, I } = x, mine = () => S.items.some(i => !i.sample);
  // A second phone that still runs an older version can send back an older acceptance. Who agreed to this text on this phone is not asked twice because of that
  const nr = v => String(v || '0').split('.').reduce((n, x) => n * 1000 + +x, 0), has = () => kv.get('terms', null), mineToo = () => { const a = kv.get('agreed', null); return !!a && a.u === user()?.id && nr(a.v) >= nr(V); };
  const ok = () => nr(has()?.v) >= nr(V) || mineToo(), accept = () => { const r = { v: V, at: new Date().toISOString(), h: hash(TEXT) }; kv.set('terms', r); if (user()) kv.set('agreed', { u: user().id, v: V }); return r; };
  const plain = () => { const d = document.createElement('div'); d.innerHTML = TEXT.replace(/<\/(p|h3|li|dt|dd|div|ul|ol)>/g, '$&\n').replace(/<h3/g, '\n<h3').replace(/<hr>/g, '\n'); return 'BOXDIVE: TERMS OF USE AND COPYRIGHT\n\n' + d.textContent.replace(/\n{3,}/g, '\n\n').trim() + '\n'; };
  async function save() { const f = new File([plain()], `${APP} Terms of Use ${V}.txt`, { type: 'text/plain' }); try { if (/android|iphone|ipad/i.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) return void await navigator.share({ files: [f] }); const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); } catch (e) { if (e?.name !== 'AbortError') toast('Saving did not work'); } }
  // The whole text, from Settings or from the sign-up page. "t10" opens it at part 10
  function read(at) { const m = sheet(() => `<div class="terms">${TEXT}</div><button class="btn alt wide" style="margin-top:18px" data-act="tsave">Save or print this text</button>`, { full: true, title: 'Terms and copyright' }); m.act = { tsave: save }; if (/^t\d+$/.test(at)) setTimeout(() => $('#' + at, m.el)?.scrollIntoView(), 60); }
  const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const setting = () => `<section><h2>Terms and copyright</h2><p class="soft" style="margin-top:4px">${LINE}${has() ? ` You agreed to version ${esc(has().v)} on ${day(has().at)}.` : ''}</p>${SMALL ? `<p class="soft small" style="margin-top:6px">Last correction, ${SMALL}.</p>` : ''}<button class="btn alt wide" style="margin-top:12px" data-act="terms">Read the agreement</button></section>`;
  // On the sign-up form: who saves what and why, and the box for somebody who did not accept yet
  const notice = () => `<div class="tnote"><p>You don't have to give us your email, but without it you can't have an account. <b>${OWNER}</b> is responsible for your data. It is used only to let you in and to save your collection, and it is stored at Supabase in Ireland. You can see it, correct it and delete it. <button type="button" class="tlink" data-act="terms" data-v="t10">More about privacy</button></p></div>${ok() ? '' : `<label class="tick"><input type="checkbox" id="ac-t"><span>I agree to the <button type="button" class="tlink" data-act="terms">Terms of Use and Copyright</button>.</span></label>`}`;

  /* ---------- the page for new users ---------- */
  let g = null, timer = 0; const rest = () => ['view', 'tabs'].map(i => document.getElementById(i));
  function shut() { clearInterval(timer); g?.remove(); g = null; rest().forEach(e => { if (e) e.inert = false; }); document.documentElement.classList.remove('gated'); }
  function gate(demo) {
    if (g) return; const again = !demo && !!has(), inside = !!user(); g = document.createElement('div'); g.id = 'gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.setAttribute('aria-label', 'Terms of Use and Copyright'); rest().forEach(e => { if (e) e.inert = true; }); document.documentElement.classList.add('gated');
    const first = () => `<div class="gin">${demo ? '<p class="gdemo">Only a preview. New users see this page before anything else.</p>' : ''}<header><img src="icons/icon-192.png" alt=""><h1>${again ? 'Our agreement has changed' : 'Welcome to ' + APP}</h1></header>
      <p class="glead">${again ? 'Please read it and agree again to go on. We ask this only once for every change.' : `Before you start, please read and accept the agreement. You can use ${APP} only if you agree.`}</p>${again && CHANGED.length ? `<h2>What changed</h2><ul>${CHANGED.map(c => `<li>${esc(c).replaceAll('@MAIL@', MAIL)}</li>`).join('')}</ul>` : ''}<h2>The short version</h2>${SHORT}<h2>The full agreement</h2><div class="gtext terms" tabindex="0" role="region" aria-label="The full agreement">${TEXT}</div><button class="tlink" data-g="save">Save or print this text</button>
      </div><footer><label class="tick"><input type="checkbox" id="gt"><span>${BOX}</span></label><button class="btn wide" data-g="yes" disabled>Agree and continue</button><div class="gtwo"><button data-g="no">I don't agree</button>${again || user() ? '' : '<button data-g="in">I already have an account</button>'}</div></footer>`;
    const no = () => `<div class="gin gno"><header><img src="icons/icon-192.png" alt=""><h1>You can't use ${APP} without agreeing</h1></header><p class="glead">That is fine. ${again ? `Your comics are still ${user() ? 'in your account' : 'on this phone'}. Write to us if you want help saving them: <a href="mailto:${MAIL}">${MAIL}</a>` : 'We saved nothing about you, and you can close this page.'}</p></div><footer><button class="btn wide" data-g="back">Read it again</button></footer>`;
    const show = h => { g.innerHTML = h; g.scrollTop = 0; }; show(first());
    g.addEventListener('change', e => { if (e.target.id === 'gt') $('[data-g=yes]', g).disabled = !e.target.checked; });
    g.addEventListener('click', e => { const a = e.target.closest('[data-g]')?.dataset.g; if (!a) return; e.stopPropagation();
      if (a === 'save') return save(); if (a === 'no') return show(no()); if (a === 'back') return show(first());
      if (a === 'yes') { if (!$('#gt', g)?.checked) return; if (!demo) accept(); shut(); toast(demo ? 'That was the preview' : 'Thank you. Have fun!'); return; }
      if (a === 'in') { if (demo) return toast('New users can sign in here'); g.hidden = true; signIn(); } });
    // Somebody who has an account signs in first. After that start() looks whether that account already accepted
    timer = setInterval(() => { if (!g || demo || again || inside) return; if (user() || ok()) { shut(); return void setTimeout(start, 6000); } g.hidden = stack.length > 0; }, 300);
    document.body.append(g); $('h1', g).tabIndex = -1; $('h1', g).focus({ preventScroll: true });
  }
  const fresh = () => !user() && !mine() && !has();
  // Everybody has to accept once, except the administrator. Somebody who is signed in may have accepted on another phone, so their account is asked first
  let wait = 0; function start() { clearTimeout(wait); const again = ms => { wait = setTimeout(start, ms); }; if (g || ok()) return; if (has() || !user()) return stack.length ? again(700) : gate(); const a = admin(); if (a === true) return; if (a === null || !kv.get('synced', 0) || Date.now() - began < 6000 || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return again(1500); closeAll(); gate(); }
  const began = Date.now();
  return { start, fresh, setting, notice, ok, accept, read, act: { terms: read, gatedemo: () => gate(true) } };
}
