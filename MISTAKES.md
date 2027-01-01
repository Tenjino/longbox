# Mistakes

## Promised a free Google service without checking new keys
- Date: 2027-01-01
- What happened: price check said "free searches are used up, try tomorrow", but for a new free key search never works.
- Cause: the price list says free search exists on the 2.5 models; new keys do not get those models (404), and the app showed only the last model's answer (429).
- Rule: for an outside service, check what a brand new free account gets, show its real answer, and always have a second way that does not need it.
- Times seen: 1
