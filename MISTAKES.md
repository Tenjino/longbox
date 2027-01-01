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
