#!/usr/bin/env python3
"""Turns two Grand Comics Database extracts into small files the phone can read.

usage: gcd.py <series-and-issues.sqlite> <barcodes.db> <data folder>
Data: Grand Comics Database, https://www.comics.org, CC BY-SA 4.0. The files written here keep that licence.
"""
import collections, json, os, re, shutil, sqlite3, sys

src, codes, out = sys.argv[1:4]
SHARDS = 1024
out = os.path.join(out, 'gcd')
shutil.rmtree(out, ignore_errors=True)
for d in ('i', 'b', 'c'): os.makedirs(os.path.join(out, d))
dump = lambda f, j: open(os.path.join(out, f), 'w', encoding='utf-8').write(json.dumps(j, ensure_ascii=False, separators=(',', ':')))

# "39 (840)" means issue 39, or 840 counting from the very first series. Comic Vine and the cover barcode say 39.
clean = lambda n: '' if (n or '') in ('[nn]', '') else re.sub(r'^(\S+) \(\d+\)$', r'\1', n)

c = sqlite3.connect(src)
issues = collections.defaultdict(list)
for sid, num, key, sale in c.execute("select i.series_id, i.number, i.key_date, i.on_sale_date from issue i join series s on s.id = i.series_id where s.language in ('en', 'he') order by i.series_id, i.id"):
    date = (key or sale or '')[:7]
    issues[sid].append([clean(num), date.replace('-00', '') if date[:4].isdigit() and date[:4] != '0000' else ''])

# The barcode list is refreshed far more often than the big one, so it also brings the newest issues and series.
b = sqlite3.connect(codes)
langs, last, late = dict(c.execute('select id, language from series')), c.execute('select max(id) from series').fetchone()[0], {}
known = {k: {x[0] for x in v} for k, v in issues.items()}
for sid, name, num, pub in b.execute('select series_id, series_name, number, publisher from barcodes order by issue_id'):
    if sid <= last and langs.get(sid) not in ('en', 'he') or not (name or '').isascii(): continue
    num = clean(num)
    if num in known.setdefault(sid, set()): continue
    known[sid].add(num); issues[sid].append([num, ''])
    if sid > last: late[sid] = (sid, name, 0, 0, pub)

pubs, rows, shards = [], [], collections.defaultdict(dict)
for sid, name, y0, y1, pub in c.execute("select id, name, year_began, year_ended, publisher from series where language in ('en', 'he') order by id").fetchall() + list(late.values()):
    l = issues.get(sid)
    if not l: continue
    p = pub or ''
    if p not in pubs: pubs.append(p)
    n = [int(m[0]) for m in (re.match(r'\d+', x[0]) for x in l) if m]
    rows.append([sid, name, y0 or 0, len(l), pubs.index(p), min(n) if n else 0, max(n) if n else 0])
    shards[sid % SHARDS][sid] = l
dump('series.json', {'pubs': pubs, 'rows': rows})
for k, v in shards.items(): dump(f'i/{k}.json', v)

# Barcodes. Placeholder codes shared by many series would point at the wrong comic, so they are left out.
bad = {x[0] for x in b.execute("select base from barcodes group by base having count(distinct series_id) > 8")}
years = dict(c.execute('select id, year_began from series'))
shards, n = collections.defaultdict(lambda: {'s': {}, 'c': {}}), 0
for base, add, sid, name, num, pub in b.execute('select base, addon, series_id, series_name, number, publisher from barcodes'):
    if base in bad or not base.isdigit() or len(base) < 11: continue
    base = base.lstrip('0')
    if len(base) < 9: continue
    s = shards[int(base[:-1]) % SHARDS]; s['s'][sid] = [name, years.get(sid) or 0, pub or '']
    e = [add, sid, clean(num)]; l = s['c'].setdefault(base, [])
    if e not in l: l.append(e); n += 1
for k, v in shards.items(): dump(f'b/{k}.json', v)

# Every cover one issue was sold with. The last two small digits of the barcode are the cover and the printing: "91" is cover 9, first printing.
# The number behind it is the page of that cover at comics.org.
covers = collections.defaultdict(lambda: collections.defaultdict(dict))
for add, iid, sid, num in b.execute('select addon, issue_id, series_id, number from barcodes where length(addon) = 5 order by issue_id'):
    num = clean(num)
    if add.isdigit() and num.isdigit() and int(add[:3]) == int(num) and add[3] != '0' and add[4] != '0': covers[sid][num].setdefault(add[3:], iid)
shards, many = collections.defaultdict(dict), 0
for sid, l in covers.items():
    l = {num: ' '.join(f'{k}:{v[k]}' for k in sorted(v)) for num, v in l.items() if len(v) > 1}
    if l: shards[sid % SHARDS][sid] = l; many += len(l)
for k, v in shards.items(): dump(f'c/{k}.json', v)
print(many, 'issues with more than one cover')
print(len(rows), 'series,', sum(r[3] for r in rows), 'issues,', n, 'barcodes')
