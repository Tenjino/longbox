# Mistakes

## Promised a free Google service without checking new keys
- Date: 2027-01-01
- What happened: price check said "free searches are used up, try tomorrow", but for a new free key search never works.
- Cause: the price list says free search exists on the 2.5 models; new keys do not get those models (404), and the app showed only the last model's answer (429).
- Rule: for an outside service, check what a brand new free account gets, show its real answer, and always have a second way that does not need it.
- Times seen: 1

## How versions work since v38 (read this before every push)
- A push with a higher version number goes only to the administrator. Everybody else keeps the released version until the administrator taps Release in Settings.
- So a fix that everybody needs also waits for that tap. Say so to the user.
- index.html, icons, vendor and data are shared by all versions. Do not change index.html in a way that the released version cannot handle.

## A new user could start in the old version without the agreement (2 January 2027)
- What happened: right after "Release", somebody who opened the app for the first time still got the old version until GitHub published again. That old version had no agreement page.
- Cause: the release button reached people who already had the app, but new people get the files that GitHub published last. The test used only phones that already had the new version.
- Rule: since v41 a new phone moves to the newest released version by itself. Test every release also as a brand-new visitor of the old version, and run "Update and publish" right after a release.
- Times seen: 1

## A small change in the agreement asked nobody again
- Date: 2 January 2027
- What happened: the contact address changed and users were not asked to agree again, although the owner had asked for that after every change.
- Cause: "small changes don't ask" was my own rule in part 14.2. It was never agreed with the owner.
- Rule: any change to the text of the agreement gets a new number in V and a line in CHANGED. Only spelling and layout do not.
- Times seen: 1

## The live camera put a new comic in an old series (2 January 2027)
- What happened: a variant of Batman #3 (2025) was shown as Batman #3 (2016).
- Cause: no library has that cover, so Google was asked. It gave only name and number, and the app took the series with the most issues. The barcode, which was in the picture, was never read by the live camera.
- Rule: the barcode comes before Google. A name with more than one series is checked against the real date of the issue and the price on the cover, and what is still open gets a question mark (find.js place()). Test: livecode.py, lcclose.py, place.py.
- Times seen: 1

## How covers of one comic work since v46
- Which covers exist: data/gcd/c (made by scripts/gcd.py from the barcodes: cover digit, printing digit, page at comics.org). Pictures: data/var. The two lists cannot be joined, because no source says which picture has which digit.
- A cover is kept in `variant` ("Brian Stelfreeze, Cover 9, Printing 2") and, if it was chosen by picture, in `vn`. Every cover keeps its own price in `byCover`.
- PriceCharting has one page per special cover, named after the artist's last name. Without a name the app only finds the normal price, and it says so. Test: cov.py.
