#!/usr/bin/env python3
"""Fingerprints of covers for the live camera. Runs on GitHub, free. Only numbers are kept, never the pictures.

usage: prints.py plan <folders.json> <parts>        which covers have no fingerprint yet -> todo.json
       prints.py part <k> <parts>                   makes the fingerprints of one part -> out/partK.npz
       prints.py join                               adds them to the store and packs everything for the phone
Folders: main (this repo), covers, store (branch eyes-vec), models (branch eyes-models), pack (branch eyes-pack)
"""
import json, glob, gzip, hashlib, io, os, random, re, sys, time, urllib.request, concurrent.futures as cf
import numpy as np
BASE = 'https://comicvine.gamespot.com/a/uploads/'
MOST = int(os.environ.get('MOST', 170000))  # in one run
unit = lambda x: x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-9)

BOOK = re.compile(r'^(hc|sc|gn|ogn|volume|vol\.?|book|collected)\b|\b(tpb|trade paperback|hardcover|softcover|omnibus|graphic novel|collected edition)\b', re.I)
BOOKS = re.compile(r'\b(omnibus|epic collection|masterworks|compendium|tpb|deluxe edition|the complete|complete collection|modern era|treasury|digest|trade paperback|collected)\b', re.I)

def wanted():
    """Every cover: key -> [issue id, series slug, number, year, picture, variant number, is it a collected book]"""
    w = {}
    slug = {}
    for f in sorted(glob.glob('main/data/series/*.json')):
        d = json.load(open(f)); s = os.path.basename(f)[:-5]
        for x in d['issues']:
            book = int(bool(BOOK.search(x[2] or '') or BOOKS.search(d.get('name') or '')))
            if x[4]: w.setdefault(f'm{x[0]}', [x[0], s, x[1], int((x[3] or '0')[:4] or 0), x[4].split('/', 1)[1], 0, book])
            slug.setdefault(x[0], [s, x[1], int((x[3] or '0')[:4] or 0), book])
    for f in glob.glob('covers/more/*.json'):
        for vol, d in json.load(open(f)).items():
            for x in d['i']:
                y = int((x[3] or '0')[:4] or 0) or d['y']
                book = int(bool(BOOK.search(x[2] or '') or BOOKS.search(d['n'])))
                if x[4]: w.setdefault(f'm{x[0]}', [x[0], 'v' + vol, x[1], y, x[4], 0, book])
                slug.setdefault(x[0], ['v' + vol, x[1], y, book])
    for f in glob.glob('covers/var/*.json'):
        for i, l in json.load(open(f)).items():
            s = slug.get(int(i))
            if s: 
                for n, u in enumerate(l): w[u] = [int(i), *s[:3], u, n + 1, s[3]]
    return w

def store():
    K, V = [], []
    for f in sorted(glob.glob('store/keys-*.json.gz')): K += json.load(gzip.open(f)); V.append(np.load(f.replace('keys-', 'vec-').replace('.json.gz', '.npy')))
    return K, np.concatenate(V) if V else np.zeros((0, 128), np.int8)

if sys.argv[1] == 'plan':
    w = wanted(); have = set(store()[0]); bad = set(json.load(open('store/bad.json'))) if os.path.exists('store/bad.json') else set()
    todo = [[k, v[4]] for k, v in w.items() if k not in have and k not in bad]; print(len(w), 'covers wanted,', len(have), 'have a fingerprint,', len(todo), 'to do')
    random.Random(1).shuffle(todo); json.dump(todo[:MOST], open('todo.json', 'w')); open(os.environ.get('GITHUB_OUTPUT', '/dev/null'), 'a').write(f'n={len(todo[:MOST])}\nleft={max(0, len(todo) - MOST)}\n')

if sys.argv[1] == 'part':
    import onnxruntime as o
    from PIL import Image
    k, n = int(sys.argv[2]), int(sys.argv[3]); rows = json.load(open('todo.json'))[k::n]; z = np.load('store/proj.npz'); W, mu = z['W'], z['mu']
    so = o.SessionOptions(); so.intra_op_num_threads = 4; s = o.InferenceSession('models/dino.onnx', so)
    M = np.array([.485, .456, .406], np.float32)[:, None, None]; D = np.array([.229, .224, .225], np.float32)[:, None, None]
    def get(r):
        for a in range(3):
            try:
                b = urllib.request.urlopen(urllib.request.Request(BASE + ('scale_avatar/' if r[0][0] == 'm' else 'scale_medium/') +  # gallery pictures have no small size
                     urllib.request.quote(urllib.request.unquote(r[1])), headers={'User-Agent': 'Longbox personal comic app (github.com/Tenjino/longbox)'}), timeout=30).read()
                im = Image.open(io.BytesIO(b)).convert('RGB'); q = im.width / im.height
                if im.width < 40 or not .5 < q < (.85 if r[0][0] != 'm' else 3): return 0  # a spread, a page or an icon, not a cover
                if im.height > 200: im = im.resize((max(40, round(160 * q)), 160), Image.LANCZOS)  # all as small as the main covers
                return (np.asarray(im.resize((224, 224), Image.BICUBIC), np.float32).transpose(2, 0, 1) / 255 - M) / D
            except Exception as e:
                if '404' in str(e) or '403' in str(e): return 0
                time.sleep(2 * (a + 1))
        return None
    K, V, bad, t = [], [], [], time.time()
    with cf.ThreadPoolExecutor(5) as x:
        for i in range(0, len(rows), 32):
            if time.time() - t > 5.2 * 3600: print('time is up at', i); break
            part = rows[i:i + 32]; im = list(x.map(get, part)); bad += [r[0] for r, v in zip(part, im) if isinstance(v, int)]; ok = [j for j, v in enumerate(im) if isinstance(v, np.ndarray)]
            if not ok: continue
            h = s.run(None, {'pixel_values': np.stack([im[j] for j in ok])})[0]; f = np.concatenate([unit(h[:, 0]), unit(h[:, 1:].mean(1))], 1)
            V.append(np.clip(np.round(unit((f - mu) @ W) * 200), -127, 127).astype(np.int8)); K += [part[j][0] for j in ok]
            if i % 3200 == 0: print(i, len(K), 'done,', len(bad), 'not a cover,', round(time.time() - t), 's', flush=True)
    os.makedirs('out', exist_ok=True); np.save(f'out/part{k}.npy', np.concatenate(V) if V else np.zeros((0, 128), np.int8)); json.dump([K, bad], open(f'out/part{k}.json', 'w')); print('done', len(K), len(bad))

if sys.argv[1] == 'join':
    K, V = store(); bad = json.load(open('store/bad.json')) if os.path.exists('store/bad.json') else []; have = set(K); add = [V]
    for f in sorted(glob.glob('out/part*.json')):
        k, b = json.load(open(f)); v = np.load(f[:-5] + '.npy'); keep = [i for i, x in enumerate(k) if x not in have]; have.update(k); K += [k[i] for i in keep]; add.append(v[keep]); bad += b
    V = np.concatenate(add); w = wanted(); keep = [i for i, k in enumerate(K) if k in w]; print(len(K), 'fingerprints,', len(keep), 'of them in use,', sum(1 for i in keep if w[K[i]][5]), 'variants')
    for f in glob.glob('store/keys-*') + glob.glob('store/vec-*'): os.remove(f)
    for n in range(0, len(K), 300000): gzip.open(f'store/keys-{n // 300000}.json.gz', 'wt').write(json.dumps(K[n:n + 300000])); np.save(f'store/vec-{n // 300000}.npy', V[n:n + 300000])
    json.dump(sorted(set(bad)), open('store/bad.json', 'w'))
    # for the phone
    z = np.load('store/proj.npz'); W, mu, sh = [z[k].astype(np.float32) for k in ('W', 'mu', 'sh')]; I = [w[K[i]] for i in keep]; Q = V[keep]
    sl = sorted({i[1] for i in I}); sx = {s: n for n, s in enumerate(sl)}
    ids = json.dumps({'c': [i[0] for i in I], 's': [sx[i[1]] for i in I], 'n': [i[2] for i in I], 'y': [i[3] for i in I], 'v': [i[5] for i in I], 'b': [i[6] for i in I], 'slugs': sl}, separators=(',', ':')).encode()
    head = (mu + sh).tobytes() + W.T.astype(np.float32).tobytes(); step = 90_000_000 // 128; files = []
    for f in glob.glob('pack/vec-*') + glob.glob('pack/ids-*'): os.remove(f)
    def put(a, b, x): nm = f'{a}-{hashlib.sha256(x).hexdigest()[:8]}.{b}'; open('pack/' + nm, 'wb').write(x); files.append(nm); return nm
    if len(Q) > step - 10000: print('::warning::The list no longer fits in one file, the newest covers are left out'); Q = Q[:step - 10000]
    vec, idf = put('vec', 'bin', head + Q.tobytes()), put('ids', 'json', ids); gpu = [os.path.basename(f) for f in glob.glob('pack/gpu-*.bin')][:1]  # the same model for the graphics chip (js/turbo.js)
    size = {f: os.path.getsize('pack/' + f) for f in ['ort-wasm-simd-threaded.wasm', 'det.onnx', 'emb.onnx', vec, idf, *gpu]}
    json.dump({'det': 'det.onnx', 'emb': 'emb.onnx', **({'gpu': gpu[0]} if gpu else {}), 'vec': vec, 'ids': idf, 'dim': W.shape[1], 'scale': 200, 'n': len(Q), 'pv': hashlib.sha256(W.tobytes()).hexdigest()[:8], 'size': size}, open('pack/eyes.json', 'w')); print(size)
